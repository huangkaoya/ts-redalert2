import * as React from 'react';
import { CompositeDisposable } from '../../../util/disposable/CompositeDisposable';
import { SoundKey } from '../../../engine/sound/SoundKey';
import { ChannelType } from '../../../engine/sound/ChannelType';
import { KeyCommandType, type KeyCommandTypeValue } from './worldInteraction/keyboard/KeyCommandType';
import { MapPanningHelper, type MapPanningMap } from '../../../engine/util/MapPanningHelper';
import { SidebarCategory, SidebarModel, type SidebarReplayClock } from './component/hud/viewmodel/SidebarModel';
import { EventType } from '../../../game/event/EventType';
import {
  CombatantSidebarModel,
  type CombatantSidebarGame,
  type CombatantSidebarPlayer,
  type CombatantSidebarProduction,
} from './component/hud/viewmodel/CombatantSidebarModel';
import { CenterViewCmd } from './worldInteraction/keyboard/command/CenterViewCmd';
import { FollowUnitCmd, type FollowRenderableManager, type FollowWorldInteraction, type FollowWorldScene } from './worldInteraction/keyboard/command/FollowUnitCmd';
import { CommandBarButtonType } from './component/hud/commandBar/CommandBarButtonType';
import { ReportBug } from '../mainMenu/main/ReportBug';
import { EventDispatcher, type EventLike, type EventListener } from '../../../util/event';
import { SetCameraLocationCmd } from './worldInteraction/keyboard/command/SetCameraLocationCmd';
import { GoToCameraLocationCmd } from './worldInteraction/keyboard/command/GoToCameraLocationCmd';
import { CenterBaseCmd } from './worldInteraction/keyboard/command/CenterBaseCmd';
import { SelectPlayerCmd } from './worldInteraction/keyboard/command/SelectPlayerCmd';
import { BoxedVar } from '../../../util/BoxedVar';
import type { BuildingInfiltrationEventPayload } from '../../../game/event/BuildingInfiltrationEvent';
import type { ObjectOwnerChangeEventPayload } from '../../../game/event/ObjectOwnerChangeEvent';
import type { PowerChangeEventPayload } from '../../../game/event/PowerChangeEvent';
import type {
  CameraPanController,
  CameraPanValue,
  CenterBasePlayer,
  CenterBaseRules,
  SelectPlayerGame,
} from './worldInteraction/keyboard/command/CenterCameraTypes';
import type { InteractiveUnitSelectionHandler, UnitSelectionObject } from './worldInteraction/UnitSelectionTypes';

type ObserverArt = Parameters<CombatantSidebarModel['updateAvailableObjects']>[0];
type ObserverSidebarModel = SidebarModel | CombatantSidebarModel;
type ObserverPlayer = CombatantSidebarPlayer & CenterBasePlayer & {
  color: unknown;
  getOwnedObjects(): ObserverWorldObject[];
  isObserver: boolean;
  production: CombatantSidebarProduction;
  startLocation: number;
};

interface ObserverTechno {
  name: string;
  owner: ObserverPlayer | undefined;
  rules: {
    buildLimit: number;
  };
  transportTrait: unknown;
  isBuilding(): boolean;
  isVehicle(): boolean;
}

interface ObserverWorldObject {
  name: string;
  owner: ObserverPlayer | undefined;
  rules: { buildLimit: number };
  tile: {
    rx: number;
    ry: number;
  };
  isTechno(): this is ObserverTechno & ObserverWorldObject;
  isBuilding(): boolean;
}

interface ObserverWorld {
  onObjectSpawned: EventLike<ObserverWorldObject>;
  onObjectRemoved: EventLike<ObserverWorldObject>;
}

type ObserverPowerChangeEvent = PowerChangeEventPayload<ObserverPlayer>;
type ObserverGameEvent =
  | BuildingInfiltrationEventPayload<unknown, ObserverWorldObject>
  | ObjectOwnerChangeEventPayload<ObserverWorldObject, ObserverPlayer>
  | ObserverPowerChangeEvent;

interface ObserverGameEvents {
  subscribe(
    type: EventType.BuildingInfiltration,
    listener: EventListener<BuildingInfiltrationEventPayload<unknown, ObserverWorldObject>, undefined>,
  ): () => void;
  subscribe(
    type: EventType.ObjectOwnerChange,
    listener: EventListener<ObjectOwnerChangeEventPayload<ObserverWorldObject, ObserverPlayer>, undefined>,
  ): () => void;
  subscribe(listener: EventListener<ObserverGameEvent, undefined>): () => void;
}

type ObserverRules = CombatantSidebarGame['rules'] & CenterBaseRules & {
  audioVisual: {
    creditTicks: readonly [string, string];
  };
};

interface ObserverGame extends Omit<CombatantSidebarGame, 'rules'>, Omit<SelectPlayerGame, 'rules'> {
  art: ObserverArt;
  events: ObserverGameEvents;
  map: MapPanningMap;
  mapShroudTrait: {
    getPlayerShroud(player: ObserverPlayer): unknown;
  };
  rules: ObserverRules;
  getWorld(): ObserverWorld;
}

interface ObserverRuntimeVars {
  fps: {
    value: boolean;
  };
  persistentHoverTags: {
    value: boolean;
  };
}

interface ObserverHud {
  onSidebarTabClick: EventLike<SidebarCategory>;
  onCreditsTick: EventLike<string>;
  onMessagesTick: EventLike<void>;
  onScrollButtonClick: EventLike<boolean>;
  onCommandBarButtonClick: EventLike<CommandBarButtonType>;
}

interface ObserverUnitSelectionHandler extends InteractiveUnitSelectionHandler<UnitSelectionObject> {
  selectByHealth(): void;
  selectByVeterancy(): void;
}

type ObserverKeyCommand = (() => void) | {
  execute(): void;
};

interface ObserverWorldInteraction extends FollowWorldInteraction {
  hasCanvasCommandHandlers(): boolean;
  isEnabled(): boolean;
  arrowScrollHandler: {
    pause(): void;
    unpause(): void;
  };
  chatTypingHandler: {
    endTyping(): void;
  } | undefined;
  keyboardHandler: {
    pause(): void;
    unpause(): void;
  };
  readonly unitSelectionHandler: ObserverUnitSelectionHandler;
  dispose(): void;
  init(): void;
  registerKeyCommand(type: KeyCommandTypeValue, command: ObserverKeyCommand): this;
  setEnabled(enabled: boolean): void;
  setShroud(shroud: unknown): void;
}

interface ObserverWorldInteractionFactory {
  create(): ObserverWorldInteraction;
}

interface ObserverWorldScene extends FollowWorldScene {
  cameraPan: CameraPanController & {
    getPan(): CameraPanValue;
  };
}

interface ObserverRenderer {
  onFrame: EventLike<number>;
}

interface ObserverSound {
  play(sound: SoundKey | string, channel: ChannelType): void;
}

interface ObserverGameMenu {
  open(): void;
  openDiplo(): void;
}

interface ObserverMessageBoxApi {
  show(content: React.ReactNode, confirmLabel: string): void;
}

interface ObserverPlayerChange {
  player: ObserverPlayer | undefined;
  sidebarModel: ObserverSidebarModel;
}

class S {
  readonly game: ObserverGame;
  player: ObserverPlayer | undefined;
  sidebarModel: ObserverSidebarModel;
  readonly replay: SidebarReplayClock | undefined;
  readonly renderer: ObserverRenderer;
  readonly worldScene: ObserverWorldScene;
  readonly sound: ObserverSound;
  readonly worldInteractionFactory: ObserverWorldInteractionFactory;
  readonly gameMenu: ObserverGameMenu;
  readonly runtimeVars: ObserverRuntimeVars;
  readonly strings: StringLookup;
  readonly renderableManager: FollowRenderableManager;
  readonly messageBoxApi: ObserverMessageBoxApi;
  readonly discordUrl: string | undefined;
  readonly disposables: CompositeDisposable;
  readonly _onPlayerChange: EventDispatcher<ObserverPlayerChange, S>;
  worldInteraction: ObserverWorldInteraction | undefined;
  readonly handleProductionQueueUpdate: EventListener<Parameters<CombatantSidebarModel['updateFromQueue']>[0]>;

  get onPlayerChange(): EventLike<ObserverPlayerChange, S> {
    return this._onPlayerChange.asEvent();
  }

  constructor(
    game: ObserverGame,
    player: ObserverPlayer | undefined,
    sidebarModel: ObserverSidebarModel,
    replay: SidebarReplayClock | undefined,
    renderer: ObserverRenderer,
    worldScene: ObserverWorldScene,
    sound: ObserverSound,
    worldInteractionFactory: ObserverWorldInteractionFactory,
    gameMenu: ObserverGameMenu,
    runtimeVars: ObserverRuntimeVars,
    strings: StringLookup,
    renderableManager: FollowRenderableManager,
    messageBoxApi: ObserverMessageBoxApi,
    discordUrl: string | undefined,
  ) {
    ((this.game = game),
      (this.player = player),
      (this.sidebarModel = sidebarModel),
      (this.replay = replay),
      (this.renderer = renderer),
      (this.worldScene = worldScene),
      (this.sound = sound),
      (this.worldInteractionFactory = worldInteractionFactory),
      (this.gameMenu = gameMenu),
      (this.runtimeVars = runtimeVars),
      (this.strings = strings),
      (this.renderableManager = renderableManager),
      (this.messageBoxApi = messageBoxApi),
      (this.discordUrl = discordUrl),
      (this.disposables = new CompositeDisposable()),
      (this._onPlayerChange = new EventDispatcher()),
      (this.handleProductionQueueUpdate = (queue) => {
        this.sidebarModel instanceof CombatantSidebarModel && this.sidebarModel.updateFromQueue(queue);
      }));
  }

  init(hud: ObserverHud): void {
    const worldInteraction = this.worldInteractionFactory.create();
    ((this.worldInteraction = worldInteraction),
      worldInteraction.init(),
      this.disposables.add(worldInteraction),
      this.initKeyboardCommands(worldInteraction),
      this.initGameEventListeners(),
      this.initHudEventListeners(hud));
  }

  handleHudChange(hud: ObserverHud): void {
    this.initHudEventListeners(hud);
  }

  dispose(): void {
    this.disposables.dispose();
  }

  initGameEventListeners(): void {
    const handleWorldObjectChange = (object: ObserverWorldObject) => {
        this.sidebarModel instanceof CombatantSidebarModel &&
          object.isTechno() &&
          object.owner === this.player &&
          (object.isBuilding() ||
            Number.isFinite(object.rules.buildLimit) ||
            (object.isVehicle() && object.transportTrait) ||
            this.game.rules.general.padAircraft.includes(object.name)) &&
          this.sidebarModel.updateAvailableObjects(this.game.art);
      },
      world = this.game.getWorld();
    (this.sidebarModel instanceof CombatantSidebarModel && this.sidebarModel.updateAvailableObjects(this.game.art),
      world.onObjectSpawned.subscribe(handleWorldObjectChange),
      world.onObjectRemoved.subscribe(handleWorldObjectChange),
      this.disposables.add(
        () => world.onObjectSpawned.unsubscribe(handleWorldObjectChange),
        () => world.onObjectRemoved.unsubscribe(handleWorldObjectChange),
      ),
      this.disposables.add(
        this.game.events.subscribe(EventType.BuildingInfiltration, (event) => {
          event.source.owner === this.player &&
            this.sidebarModel instanceof CombatantSidebarModel &&
            this.sidebarModel.updateAvailableObjects(this.game.art);
        }),
      ),
      this.disposables.add(
        this.game.events.subscribe(EventType.ObjectOwnerChange, (event) => {
          event.target.isBuilding() &&
            (event.prevOwner === this.player || event.target.owner === this.player) &&
            this.sidebarModel instanceof CombatantSidebarModel &&
            this.sidebarModel.updateAvailableObjects(this.game.art);
        }),
      ),
      this.player?.production.onQueueUpdate.subscribe(this.handleProductionQueueUpdate),
      this.disposables.add(() => this.player?.production.onQueueUpdate.unsubscribe(this.handleProductionQueueUpdate)));
    const updateSuperWeapons = () => {
      this.sidebarModel instanceof CombatantSidebarModel && this.sidebarModel.updateSuperWeapons();
    };
    (this.renderer.onFrame.subscribe(updateSuperWeapons),
      this.disposables.add(() => this.renderer.onFrame.unsubscribe(updateSuperWeapons)),
      this.disposables.add(
        this.game.events.subscribe((event) => {
          event.type === EventType.PowerChange &&
            event.target === this.player &&
            ((this.sidebarModel.powerGenerated = event.power), (this.sidebarModel.powerDrained = event.drain));
        }),
      ));
  }

  changePlayer(player: ObserverPlayer | undefined): void {
    let previousSidebar: ObserverSidebarModel;
    player !== this.player &&
      (this.player?.production.onQueueUpdate.unsubscribe(this.handleProductionQueueUpdate),
      (this.player = player),
      this.player?.production.onQueueUpdate.subscribe(this.handleProductionQueueUpdate),
      (previousSidebar = this.sidebarModel),
      (this.sidebarModel = player ? new CombatantSidebarModel(player, this.game) : new SidebarModel(this.game, this.replay)),
      this.sidebarModel instanceof CombatantSidebarModel && this.sidebarModel.updateAvailableObjects(this.game.art),
      this.sidebarModel.selectTab(previousSidebar.activeTab.id),
      (this.sidebarModel.topTextLeftAlign = previousSidebar.topTextLeftAlign),
      this.worldInteraction?.setShroud(player ? this.game.mapShroudTrait.getPlayerShroud(player) : undefined),
      this._onPlayerChange.dispatch(this, {
        player,
        sidebarModel: this.sidebarModel,
      }));
  }

  initHudEventListeners(hud: ObserverHud): void {
    hud.onSidebarTabClick.subscribe(() => {
      this.sound.play(SoundKey.GUITabSound, ChannelType.Ui);
    });
    const creditTicks = this.game.rules.audioVisual.creditTicks;
    (hud.onCreditsTick.subscribe((direction) => {
      this.sound.play(direction === 'up' ? creditTicks[0] : creditTicks[1], ChannelType.CreditTicks);
    }),
      hud.onMessagesTick.subscribe(() => {
        this.sound.play(SoundKey.MessageCharTyped, ChannelType.Ui);
      }),
      hud.onScrollButtonClick.subscribe((success) => {
        this.sound.play(success ? SoundKey.GenericClick : SoundKey.ScoldSound, ChannelType.Ui);
      }),
      hud.onCommandBarButtonClick.subscribe((buttonType) => {
        switch (buttonType) {
          case CommandBarButtonType.BugReport:
            if (!this.discordUrl) break;
            (this.gameMenu.open(),
              this.messageBoxApi.show(
                React.createElement(ReportBug, {
                  discordUrl: this.discordUrl,
                  strings: this.strings,
                }),
                this.strings.get('GUI:OK'),
              ));
        }
      }));
  }

  initKeyboardCommands(worldInteraction: ObserverWorldInteraction): void {
    const unitSelectionHandler = worldInteraction.unitSelectionHandler;
    worldInteraction
      .registerKeyCommand(KeyCommandType.Options, () => this.gameMenu.open())
      .registerKeyCommand(KeyCommandType.Scoreboard, () => this.gameMenu.openDiplo())
      .registerKeyCommand(KeyCommandType.VeterancyNav, () => unitSelectionHandler.selectByVeterancy())
      .registerKeyCommand(KeyCommandType.HealthNav, () => unitSelectionHandler.selectByHealth())
      .registerKeyCommand(KeyCommandType.ToggleFps, () => (this.runtimeVars.fps.value = !this.runtimeVars.fps.value))
      .registerKeyCommand(
        KeyCommandType.TogglePersistentTags,
        () => (this.runtimeVars.persistentHoverTags.value = !this.runtimeVars.persistentHoverTags.value),
      );
    const mapPanningHelper = new MapPanningHelper(this.game.map),
      selectedPlayer = new BoxedVar<ObserverPlayer | undefined>(this.player);
    ([
      KeyCommandType.TeamSelect_1,
      KeyCommandType.TeamSelect_2,
      KeyCommandType.TeamSelect_3,
      KeyCommandType.TeamSelect_4,
      KeyCommandType.TeamSelect_5,
      KeyCommandType.TeamSelect_6,
      KeyCommandType.TeamSelect_7,
      KeyCommandType.TeamSelect_8,
      KeyCommandType.TeamSelect_9,
      KeyCommandType.TeamSelect_10,
    ].forEach((keyCommand, playerNum) =>
      worldInteraction.registerKeyCommand(
        keyCommand,
        new SelectPlayerCmd(playerNum, selectedPlayer, mapPanningHelper, this.worldScene.cameraPan, this.game),
      ),
    ),
      selectedPlayer.onChange.subscribe((player) => this.changePlayer(player)),
      new Map<KeyCommandTypeValue, SidebarCategory>([
        [KeyCommandType.StructureTab, SidebarCategory.Structures],
        [KeyCommandType.DefenseTab, SidebarCategory.Armory],
        [KeyCommandType.InfantryTab, SidebarCategory.Infantry],
        [KeyCommandType.UnitTab, SidebarCategory.Vehicles],
      ]).forEach((sidebarCategory, keyCommand) => {
        worldInteraction.registerKeyCommand(keyCommand, () => {
          this.sidebarModel.selectTab(sidebarCategory);
        });
      }));
    const cameraLocations = new Map<number, CameraPanValue>();
    ([
      KeyCommandType.SetView1,
      KeyCommandType.SetView2,
      KeyCommandType.SetView3,
      KeyCommandType.SetView4,
    ].forEach((keyCommand, index) => {
      worldInteraction.registerKeyCommand(
        keyCommand,
        new SetCameraLocationCmd(this.worldScene.cameraPan, cameraLocations, index - 1),
      );
    }),
      [KeyCommandType.View1, KeyCommandType.View2, KeyCommandType.View3, KeyCommandType.View4].forEach(
        (keyCommand, index) => {
          worldInteraction.registerKeyCommand(
            keyCommand,
            new GoToCameraLocationCmd(this.worldScene.cameraPan, cameraLocations, index - 1),
          );
        },
      ),
      worldInteraction.registerKeyCommand(KeyCommandType.CenterBase, () => {
        if (this.player) {
          const command = new CenterBaseCmd(this.player, this.game.rules, mapPanningHelper, this.worldScene.cameraPan);
          command.execute();
        }
      }));
    const centerView = new CenterViewCmd(unitSelectionHandler, mapPanningHelper, this.worldScene.cameraPan);
    worldInteraction.registerKeyCommand(KeyCommandType.CenterView, centerView);
    const followUnit = new FollowUnitCmd(
      unitSelectionHandler,
      this.renderableManager,
      worldInteraction,
      mapPanningHelper,
      this.worldScene.cameraPan,
      this.worldScene,
    );
    (followUnit.init(), this.disposables.add(followUnit), worldInteraction.registerKeyCommand(KeyCommandType.Follow, followUnit));
  }
}

export { S as ObserverUi };
