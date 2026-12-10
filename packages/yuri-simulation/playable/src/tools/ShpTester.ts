import { Renderer } from '../engine/gfx/Renderer';
import { UiScene } from '../gui/UiScene';
import { Hud } from '../gui/screen/game/component/Hud';
import { Engine } from '../engine/Engine';
import { SidebarCategory, SidebarItemStatus, SidebarItemTargetType } from '../gui/screen/game/component/hud/viewmodel/SidebarModel';
import { Rules } from '../game/rules/Rules';
import { Art } from '../game/art/Art';
import { Country } from '../game/Country';
import { Player } from '../game/Player';
import { World } from '../game/World';
import { ObjectFactory } from '../game/gameobject/ObjectFactory';
import { ObjectArt } from '../game/art/ObjectArt';
import { ObjectType } from '../engine/type/ObjectType';
import { UiAnimationLoop } from '../engine/UiAnimationLoop';
import { Game } from '../game/Game';
import { JsxRenderer } from '../gui/jsx/JsxRenderer';
import { CompositeDisposable } from '../util/disposable/CompositeDisposable';
import { Alliances } from '../game/Alliances';
import { PlayerList } from '../game/PlayerList';
import { Pointer } from '../gui/Pointer';
import { BoxedVar } from '../util/BoxedVar';
import { TileCollection } from '../game/map/TileCollection';
import { TileOccupation } from '../game/map/TileOccupation';
import { Bridges } from '../game/map/Bridges';
import { UnitSelection } from '../game/gameobject/selection/UnitSelection';
import { GameModeType } from '../game/ini/GameModeType';
import { clamp, getRandomInt } from '../util/math';
import { TheaterType } from '../engine/TheaterType';
import { GameMap } from '../game/GameMap';
import { RadarTrait } from '../game/player/trait/RadarTrait';
import { Minimap } from '../gui/screen/game/component/Minimap';
import { Production } from '../game/player/production/Production';
import { CombatantSidebarModel } from '../gui/screen/game/component/hud/viewmodel/CombatantSidebarModel';
import { MessageList } from '../gui/screen/game/component/hud/viewmodel/MessageList';
import { MapShroudTrait } from '../game/trait/MapShroudTrait';
import { SellTrait } from '../game/trait/SellTrait';
import { MapBounds } from '../game/map/MapBounds';
import { mixDatabase } from '../engine/mixDatabase';
import { CommandBarButtonType } from '../gui/screen/game/component/hud/commandBar/CommandBarButtonType';
import { CanvasMetrics } from '../gui/CanvasMetrics';
import { StalemateDetectTrait } from '../game/trait/StalemateDetectTrait';
import { CountdownTimer } from '../game/CountdownTimer';
import { IniSection } from '../data/IniSection';
import { ChatHistory } from '../gui/chat/ChatHistory';
import type { ProductionObject } from '../game/player/production/Production';
import { asTesterFacade } from './TesterBridge';

type ShpTesterMapFile = ConstructorParameters<typeof GameMap>[0];
type ShpTesterVfs = { addMixFile(name: string): Promise<unknown> };
type ShpTesterPlayer = InstanceType<typeof Player> & {
  country: InstanceType<typeof Country>;
  radarTrait: InstanceType<typeof RadarTrait>;
  production: InstanceType<typeof Production>;
};
type ShpTesterProductionObject = ProductionObject & { imageName: string };

export class ShpTester {
  static disposables = new CompositeDisposable();

  static async main(vfs: ShpTesterVfs, mapFile: ShpTesterMapFile, root: HTMLElement, strings: StringLookup): Promise<void> {
    const renderer = new Renderer(800, 600);
    renderer.init(root);
    renderer.initStats(document.body);
    this.disposables.add(renderer);

    const uiScene = UiScene.factory({ x: 0, y: 0, width: 800, height: 600 });
    this.disposables.add(uiScene);
    await vfs.addMixFile('sidec01.mix');
    const cameoFiles = mixDatabase.get('cameo.mix');
    if (!cameoFiles) throw new Error('Missing file list database for cameos');

    const rules = new Rules(Engine.getRules());
    const art = new Art(rules, Engine.getArt(), undefined, undefined);
    const theater = await Engine.loadTheater(TheaterType.Temperate);
    const gameMap = new GameMap(mapFile, theater.tileSets, rules, getRandomInt);
    const options = { superWeapons: false, gameSpeed: 5 };
    const country = Country.factory('Americans', rules);
    const player = new Player('Player', country) as ShpTesterPlayer;
    player.radarTrait = new RadarTrait();
    player.production = new Production(
      asTesterFacade(player),
      10,
      options,
      asTesterFacade(rules),
      asTesterFacade([...rules.buildingRules.values(), ...rules.infantryRules.values()]),
    );
    this.disposables.add(player);

    const world = new World();
    const playerList = new PlayerList();
    const alliances = new Alliances(playerList);
    const selection = new UnitSelection();
    const tiles = new TileCollection(
      [],
      asTesterFacade(null),
      rules.general,
      getRandomInt,
    );
    const tileOccupation = new TileOccupation(tiles);
    const mapBounds = new MapBounds();
    const bridges = new Bridges(
      asTesterFacade(theater.tileSets),
      asTesterFacade(tiles),
      asTesterFacade(tileOccupation),
      asTesterFacade(mapBounds),
      rules,
    );
    const randomSeed = new BoxedVar(1);
    const objectFactory = new ObjectFactory(tiles, tileOccupation, bridges, randomSeed);
    const game = new Game(world, gameMap, rules, art, null, '0', 0, options, GameModeType.Battle, playerList, selection, alliances, randomSeed, objectFactory, null);
    game.addPlayer(player);
    game.mapShroudTrait = new MapShroudTrait(gameMap, alliances);
    game.traits.add(game.mapShroudTrait);
    game.sellTrait = new SellTrait(game, game.rules.general);
    game.traits.add(game.sellTrait);

    for (const name of ['GACNST', 'GAPOWR', 'GAREFN', 'GAPILE', 'GAAIRC', 'GAWEAP', 'GATECH', 'NACNST', 'NAPOWR']) {
      player.addOwnedObject(
        asTesterFacade(
          objectFactory.create(
            ObjectType.Building,
            name,
            asTesterFacade(rules),
            asTesterFacade(art),
          ),
        ),
      );
    }

    const sidebar = new CombatantSidebarModel(
      asTesterFacade(player),
      game,
    );
    sidebar.powerDrained = 150;
    sidebar.powerGenerated = 300;
    player.radarTrait.setDisabled(false);
    const powerInterval = setInterval(() => {
      sidebar.powerDrained = getRandomInt(0, 300);
      sidebar.powerGenerated = getRandomInt(200, 1000);
      console.log(`Set power = ${sidebar.powerGenerated}, drain = ${sidebar.powerDrained}`);
    }, 5000);
    this.disposables.add(() => clearInterval(powerInterval));
    player.credits = 5000;
    const creditInterval = setInterval(() => {
      player.credits = clamp(player.credits + getRandomInt(-1000, 1000), 0, 1000000);
      console.log('Set credits', player.credits);
    }, 5000);
    this.disposables.add(() => clearInterval(creditInterval));

    for (const rulesObject of player.production.getAvailableObjects() as ShpTesterProductionObject[]) {
      const objectArt = ObjectArt.factory(
        rulesObject.type,
        asTesterFacade(rulesObject),
        Engine.getArt(),
        Engine.getArt().getSection(rulesObject.imageName) ?? new IniSection(rulesObject.imageName),
      );
      const tab = sidebar.getTabForQueueType(
        player.production.getQueueTypeForObject(rulesObject),
      );
      tab.items.push({
        target: {
          type: SidebarItemTargetType.Techno,
          rules: asTesterFacade(rulesObject),
        },
        cameo: objectArt.cameo,
        disabled: tab.id === SidebarCategory.Structures,
        progress: 0,
        quantity: 0,
        status: SidebarItemStatus.Idle,
      });
    }
    const activeItem = sidebar.activeTab.items[1];
    activeItem.disabled = false;
    activeItem.progress = 0.75;
    activeItem.quantity = 2;
    activeItem.status = SidebarItemStatus.OnHold;
    const infantryItem = sidebar.tabs[SidebarCategory.Infantry].items[0];
    infantryItem.quantity = 5;
    infantryItem.progress = 1;
    infantryItem.status = SidebarItemStatus.Ready;

    const metrics = new CanvasMetrics(renderer.getCanvas(), window, renderer);
    metrics.init();
    this.disposables.add(metrics);
    const pointer = Pointer.factory(
      Engine.getImages().get('mouse.shp')!,
      Engine.getPalettes().get('mousepal.pal')!,
      renderer,
      document,
      metrics,
      new BoxedVar(false),
    );
    pointer.init();
    pointer.lock();
    this.disposables.add(pointer);
    uiScene.add(pointer.getSprite());

    const jsxRenderer = new JsxRenderer(Engine.getImages(), Engine.getPalettes(), uiScene.camera, pointer.pointerEvents);
    const messages = new MessageList(game.rules.audioVisual.messageDuration as number, 6, player);
    const systemMessageKeys = ['txt_low_power', 'txt_space_cant_save', 'txt_receiving_scenario', 'txt_bad_chankey'];
    let messageTimeout: ReturnType<typeof setTimeout>;
    const addSystemMessage = (): void => {
      const message = strings.get(systemMessageKeys[getRandomInt(0, systemMessageKeys.length - 1)]);
      console.log('Add system message:', message);
      messages.addSystemMessage(message, `#${new THREE.Color(Math.random(), Math.random(), Math.random()).getHexString()}`);
      messageTimeout = setTimeout(addSystemMessage, 5000 * Math.random());
    };
    messageTimeout = setTimeout(addSystemMessage, 5000 * Math.random());
    this.disposables.add(() => clearTimeout(messageTimeout));

    const hud = new Hud(
      player.country.side,
      uiScene.viewport,
      Engine.getImages(),
      Engine.getPalettes(),
      cameoFiles,
      sidebar,
      messages,
      new ChatHistory(),
      new BoxedVar(''),
      new BoxedVar(false),
      undefined,
      [],
      new StalemateDetectTrait(),
      new CountdownTimer(),
      jsxRenderer,
      strings,
      Object.values(CommandBarButtonType).filter((value): value is number => typeof value === 'number'),
      undefined,
    );
    const minimap = new Minimap(game, player, hud.getTextColor(), rules.general.radar);
    minimap.setPointerEvents(pointer.pointerEvents);
    hud.setMinimap(minimap);
    this.disposables.add(minimap);
    uiScene.add(hud);
    hud.onSidebarSlotClick.subscribe((slot) => { console.log('clicked', slot); });
    hud.onOptButtonClick.subscribe(() => {
      pointer.unlock();
      hud.showSidebarMenu([
        { label: 'Button 1', onClick() { console.log('button 1 clicked'); } },
        { label: 'Button 2', disabled: true, onClick() { console.error('button 2 should not trigger onClick'); } },
        { label: 'Exit', isBottom: true, onClick() { pointer.lock(); hud.hideSidebarMenu(); } },
      ]);
    });
    hud.onRepairButtonClick.subscribe(() => { player.radarTrait.setDisabled(!player.radarTrait.isDisabled()); });
    hud.onCommandBarButtonClick.subscribe((button) => { console.log(`Clicked command bar -> ${CommandBarButtonType[button]}`); });

    const startedAt = new Date().getTime();
    renderer.addScene(uiScene);
    const loop = new UiAnimationLoop(renderer);
    this.disposables.add(loop);
    loop.start();
    console.log(`Rendering took ${new Date().getTime() - startedAt}ms`);
    root.appendChild(uiScene.getHtmlContainer().getElement());
    this.disposables.add(() => { root.removeChild(uiScene.getHtmlContainer().getElement()); });
  }

  static destroy(): void {
    this.disposables.dispose();
  }
}
