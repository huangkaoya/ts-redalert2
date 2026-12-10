import { FactoryType, BuildCat, type TechnoRules } from '../rules/TechnoRules';
import { ArmorType } from '../type/ArmorType';
import type { Rules } from '../rules/Rules';
import { LandType } from '../type/LandType';
import { ZoneType } from '../gameobject/unit/ZoneType';
import { VeteranLevel } from '../gameobject/unit/VeteranLevel';
import { ObjectType } from '../../engine/type/ObjectType';
import { ActionType } from '../action/ActionType';
import { Coords } from '../Coords';
import { RangeHelper, type RangeGameObject, type RangeRules, type RangeTileOccupation, type RangeWeapon } from '../gameobject/unit/RangeHelper';
import { OrderType } from '../order/OrderType';
import { QueueType, QueueStatus } from '../player/production/ProductionQueue';
import { SuperWeaponType } from '../type/SuperWeaponType';
import {
  ActionsApi,
  type ActionsApiAction,
  type ActionsApiActionFactory,
  type ActionsApiGame,
  type ActionsApiObject,
  type ActionsApiPlayer,
  type ActionsApiTile,
} from './ActionsApi';
import { GameApi, type GameApiGame, type GameApiUnitData, type GameApiVisibleUnitRelation } from './GameApi';
import { ProductionApi, type ProductionContract, type ProductionRule } from './ProductionApi';

import type { PlayerConsoleRule, PlayerConsoleWeaponRule, PlayerConsoleOrder, PlayerConsoleLegacyOrderArgs, PlayerConsoleTileTarget, PlayerConsoleObjectTarget, PlayerConsoleUnitRelation, PlayerConsoleTile, PlayerConsoleWeapon, PlayerConsoleUnit, PlayerConsolePlayer, PlayerConsoleSelf, PlayerConsoleWeaponVs, PlayerConsoleTickContext, PlayerConsoleTickHandler, PlayerConsolePublicApi, PlayerConsoleCommandResult, PlayerConsoleMissionInfo, PlayerConsoleRejectReason } from './PlayerConsoleTypes';
import type { PlayerConsoleCameraState } from './PlayerConsoleTypes';
export type * from './PlayerConsoleTypes';

export interface PlayerConsoleLocalPlayer {
  credits?: number;
  defeated: boolean;
  isObserver: boolean;
  name: string;
  production?: ProductionContract;
}

export interface PlayerConsolePlayerUi {
  invalidateOrderSelectionSync?(): void;
}

type PlayerConsoleQueuedAction = Omit<ActionsApiAction, 'type'>;

export interface PlayerConsoleHost {
  actionFactory: ActionsApiActionFactory<PlayerConsoleQueuedAction>;
  actionQueue: { push(...actions: PlayerConsoleQueuedAction[]): void };
  game: GameApiGame & ActionsApiGame;
  localPlayer: PlayerConsoleLocalPlayer;
  playerUi?: PlayerConsolePlayerUi;
  camera?: PlayerConsoleCameraHost;
  missionBriefing?: string;
  strings?: { get(key: string): string };
}

export interface PlayerConsoleCameraHost {
  state(): PlayerConsoleCameraState;
  centerAt(x: number, y: number, knownElevation: number): void;
}

const ON_TICK_BUDGET_MS = 8;
const QUEUE_TYPES = [
  QueueType.Structures,
  QueueType.Armory,
  QueueType.Infantry,
  QueueType.Vehicles,
  QueueType.Aircrafts,
  QueueType.Ships,
] as const;

const HELP_TEXT = `window.werhd — 尤里的复仇·网页联机平台战场控制台
只读本地视野；指令走与鼠标相同的锁步队列。

查询:
  werhd.me()  werhd.players()  werhd.tick()  werhd.time()
  werhd.units('self'|'allied'|'hostile'|'enemy')  werhd.unit(id)  werhd.selected()
  werhd.map.size()  werhd.map.tile(x,y)  werhd.map.visible(x,y)  werhd.canPlace(name,x,y)
  werhd.elevation(id|{x,y})  werhd.weaponVs(a,b)  werhd.inRange(a,b)
  werhd.production.queues()  werhd.production.available(queueType?)
  werhd.rules(name, type)  werhd.camera.state()  werhd.missionInfo()
  werhd.lastCommand()  // 上一条指令在入队前的接受或拒绝原因

指令:
  werhd.move(ids,x,y)  werhd.attack(ids,targetId)  werhd.attackMove(ids,x,y)
  werhd.stop(ids)  werhd.gather(ids,x,y)  werhd.deploy(ids)
  werhd.order(ids, werhd.OrderType.Move, x, y)
  deploy 与 D 键相同（DeploySelected）。失败会 console.error，不会静默丢掉。
  werhd.produce(name, qty?)  werhd.cancel(name, qty?)  werhd.pause(q)  werhd.resume(q)
  werhd.place(name,x,y)  werhd.sell(id)  werhd.repair(id)
  werhd.superweapon(type,x,y)  werhd.ally(name,on)  werhd.ping(x,y)  werhd.resign()
  werhd.select(ids)
  werhd.camera.centerAt(x,y) // 仅本地镜头，地图坐标，不发单位命令

逻辑:
  werhd.onTick(({tick,time}) => { ... })  werhd.offTick()

枚举: werhd.OrderType  werhd.QueueType  werhd.ObjectType  werhd.SuperWeaponType`;

export class PlayerConsoleApi {
  private readonly actionsApi: ActionsApi<ActionsApiTile, ActionsApiObject, ActionsApiPlayer, PlayerConsoleQueuedAction>;
  private readonly actionFactory: PlayerConsoleHost['actionFactory'];
  private readonly actionQueue: PlayerConsoleHost['actionQueue'];
  private disposed = false;
  private readonly game: PlayerConsoleGame;
  private readonly gameApi: GameApi;
  private readonly localPlayer: PlayerConsoleLocalPlayer;
  private readonly playerUi: PlayerConsolePlayerUi | undefined;
  private readonly productionApi: InstanceType<typeof ProductionApi> | undefined;
  private publicApi: PlayerConsolePublicApi | undefined;
  private readonly rangeHelper: RangeHelper;
  private readonly camera: PlayerConsoleCameraHost | undefined;
  private target: (Window & { werhd?: PlayerConsolePublicApi }) | undefined;
  private tickHandler: PlayerConsoleTickHandler | undefined;
  private commandResult: PlayerConsoleCommandResult | undefined;
  private readonly missionBriefing: string | undefined;
  private readonly strings: { get(key: string): string } | undefined;

  constructor(host: PlayerConsoleHost) {
    const game = host.game as PlayerConsoleHost['game'] & PlayerConsoleGame;
    this.game = game;
    this.localPlayer = host.localPlayer;
    this.actionQueue = host.actionQueue;
    this.actionFactory = host.actionFactory;
    this.playerUi = host.playerUi;
    this.camera = host.camera;
    this.gameApi = new GameApi(game, false);
    this.actionsApi = new ActionsApi(
      game,
      this.actionFactory,
      this.actionQueue,
      { name: this.localPlayer.name, getDebugMode: () => false },
    );
    this.productionApi = this.localPlayer.production
      ? new ProductionApi(this.localPlayer.production)
      : undefined;
    this.rangeHelper = new RangeHelper(this.game.map.tileOccupation);
    this.missionBriefing = host.missionBriefing;
    this.strings = host.strings;
  }

  static attach(target: Window & { werhd?: PlayerConsolePublicApi }, host: PlayerConsoleHost): PlayerConsoleApi {
    const api = new PlayerConsoleApi(host);
    api.attachTo(target);
    return api;
  }

  attachTo(target: Window & { werhd?: PlayerConsolePublicApi }): void {
    this.target = target;
    this.publicApi = this.createPublicApi();
    target.werhd = this.publicApi;
  }

  dispose(): void {
    this.disposed = true;
    this.tickHandler = undefined;
    if (this.target && this.target.werhd === this.publicApi) delete this.target.werhd;
    this.target = undefined;
    this.publicApi = undefined;
  }

  notifyTurn(): void {
    if (this.disposed || !this.tickHandler) return;
    const handler = this.tickHandler;
    const startedAt = performance.now();
    try {
      handler({ tick: this.tick(), time: this.time() });
    } catch (error) {
      this.tickHandler = undefined;
      console.warn('werhd.onTick error; handler disabled', error);
      return;
    }
    if (performance.now() - startedAt > ON_TICK_BUDGET_MS) {
      this.tickHandler = undefined;
      console.warn(`werhd.onTick exceeded ${ON_TICK_BUDGET_MS}ms and was disabled`);
    }
  }

  help(): string {
    this.ensureAlive();
    console.info(HELP_TEXT);
    return HELP_TEXT;
  }

  cameraState(): PlayerConsoleCameraState | undefined {
    this.ensureAlive();
    const state = this.camera?.state();
    return state ? { pan: { ...state.pan }, ...(state.limits ? { limits: { ...state.limits } } : {}) } : undefined;
  }

  centerCameraAt(x: number, y: number): boolean {
    this.ensureAlive();
    if (!this.camera || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return false;
    const size = this.mapSize();
    if (x < 0 || y < 0 || x >= size.width || y >= size.height) return false;
    // Observers may move the view. Do not reveal hidden terrain height through camera pan readback.
    const visible = this.mapTile(x, y);
    this.camera.centerAt(x, y, visible?.z ?? 0);
    return true;
  }

  tick(): number {
    this.ensureAlive();
    return this.gameApi.getCurrentTick();
  }

  time(): number {
    this.ensureAlive();
    return this.gameApi.getCurrentTime();
  }

  me(): PlayerConsoleSelf {
    this.ensureAlive();
    const data = this.gameApi.getPlayerData(this.localPlayer.name);
    return {
      name: data.name,
      country: countryName(data.country),
      credits: data.credits,
      power: data.power,
      radarDisabled: data.radarDisabled,
      defeated: this.gameApi.isPlayerDefeated(this.localPlayer.name),
      isObserver: data.isObserver,
      combatant: data.isCombatant,
    };
  }

  players(): PlayerConsolePlayer[] {
    this.ensureAlive();
    return this.gameApi.getPlayers().map((name) => {
      const data = this.gameApi.getPlayerData(name);
      const allied = name === this.localPlayer.name || this.gameApi.areAlliedPlayers(this.localPlayer.name, name);
      const player: PlayerConsolePlayer = {
        name,
        country: countryName(data.country),
        isAi: data.isAi,
        isObserver: data.isObserver,
        combatant: data.isCombatant,
        defeated: this.gameApi.isPlayerDefeated(name),
        allied,
      };
      if (allied) {
        player.credits = data.credits;
        player.power = data.power;
        player.radarDisabled = data.radarDisabled;
      }
      return player;
    });
  }

  units(relation: PlayerConsoleUnitRelation = 'self'): PlayerConsoleUnit[] {
    this.ensureAlive();
    return this.gameApi.getVisibleUnitData(this.localPlayer.name, relation).map((unit) => this.projectUnit(unit));
  }

  unit(id: number): PlayerConsoleUnit | undefined {
    this.ensureAlive();
    if (!this.isVisibleUnitId(id)) return undefined;
    const snapshot = this.findVisibleUnitData(id);
    return snapshot ? this.projectUnit(snapshot) : undefined;
  }

  selected(): PlayerConsoleUnit[] {
    this.ensureAlive();
    return (this.game.getUnitSelection?.().getSelectedUnits() ?? [])
      .map((unit) => this.projectLiveUnit(unit))
      .filter((unit): unit is PlayerConsoleUnit => !!unit);
  }

  crates() {
    this.ensureAlive();
    return this.gameApi.getVisibleCrates(this.localPlayer.name).map((crate) => ({
      id: crate.id,
      name: crate.name,
      water: crate.water,
      tile: this.projectTile(crate.tile) ?? { rx: crate.tile.rx, ry: crate.tile.ry, z: 0, rampType: 0, landType: undefined },
    }));
  }

  canPlace(name: string, x: number, y: number): boolean {
    this.ensureAlive();
    const tile = this.gameApi.mapApi.getTile(x, y);
    const fullMap = this.hasFullMapCommands();
    if (!tile || (!fullMap && !this.gameApi.mapApi.isVisibleTile(tile, this.localPlayer.name))) return false;
    return this.gameApi.canPlaceBuilding(this.localPlayer.name, name, tile, fullMap ? { useCommandShroud: true } : undefined);
  }

  mapSize(): { height: number; width: number } {
    this.ensureAlive();
    const { width, height } = this.gameApi.mapApi.getRealMapSize();
    return { width, height };
  }

  mapTile(x: number, y: number): PlayerConsoleTile | undefined {
    this.ensureAlive();
    const tile = this.gameApi.mapApi.getTile(x, y);
    if (!tile || !this.gameApi.mapApi.isVisibleTile(tile, this.localPlayer.name)) return undefined;
    const result = this.projectTile(tile)!;
    const bridge = this.game.map.tileOccupation.getBridgeOnTile(tile);
    if (bridge) result.bridge = { id: bridge.id, elevation: bridge.tileElevation,
      isLow: bridge.isLowBridge(), hitPoints: bridge.healthTrait?.getHitPoints(),
      maxHitPoints: bridge.healthTrait?.maxHitPoints };
    return result;
  }

  mapVisible(x: number, y: number): boolean {
    this.ensureAlive();
    const tile = this.gameApi.mapApi.getTile(x, y);
    return !!tile && this.gameApi.mapApi.isVisibleTile(tile, this.localPlayer.name);
  }

  elevation(target: number | { x: number; y: number }): number | undefined {
    this.ensureAlive();
    if (typeof target === 'number') return this.unit(target)?.elevation;
    return this.mapTile(target.x, target.y)?.z;
  }

  weaponVs(attackerId: number, targetId: number, mode: 'primary' | 'current' = 'primary'): PlayerConsoleWeaponVs | undefined {
    this.ensureAlive();
    if (!this.isVisibleUnitId(attackerId) || !this.isVisibleUnitId(targetId)) return undefined;
    const attacker = this.findLiveObject(attackerId);
    const target = this.findLiveObject(targetId);
    if (!attacker || !target) return undefined;
    const weapon = mode === 'current' && attacker?.attackTrait
      ? attacker.attackTrait.selectWeaponVersus(attacker, target, this.game)
      : attacker?.primaryWeapon;
    if (!weapon) return undefined;
    const { minRange, range } = this.rangeHelper.computeWeaponRangeVsTarget(attacker, target, weapon, this.game.rules);
    const sourceElevation = liveElevation(attacker);
    const targetElevation = liveElevation(target);
    const subjectToElevation = projectileElevation(weapon.projectileRules);
    return {
      distance: this.rangeHelper.distance3(attacker, target) / Coords.LEPTONS_PER_TILE,
      minRange,
      maxRange: range,
      inRange: this.rangeHelper.isInWeaponRange(attacker, target, weapon, this.game.rules),
      hasHighGround: subjectToElevation && sourceElevation > targetElevation,
      elevationBonus: Math.max(0, range - (weapon.range ?? 0)),
    };
  }

  inRange(attackerId: number, targetId: number, mode: 'primary' | 'current' = 'primary'): boolean {
    return this.weaponVs(attackerId, targetId, mode)?.inRange === true;
  }

  rules(name: string, type: ObjectType): PlayerConsoleRule | undefined {
    this.ensureAlive();
    if (![ObjectType.Building, ObjectType.Infantry, ObjectType.Vehicle, ObjectType.Aircraft].includes(type)
      || !this.game.rules.hasObject(name, type)) return undefined;
    const rule = this.game.rules.getObject(name, type) as InstanceType<typeof TechnoRules>;
    return {
      name: rule.name, label: rule.ini.getString('Name') || rule.name, type: rule.type,
      cost: rule.cost, power: rule.power, factory: rule.factory, buildCat: rule.buildCat,
      armor: rule.armor, category: rule.ini.getString('Category'), movementZone: rule.ini.getString('MovementZone'),
      speed: rule.speed, techLevel: rule.techLevel, prerequisite: [...rule.prerequisite],
      deploysInto: rule.deploysInto || undefined, undeploysInto: rule.undeploysInto || undefined, tickTank: rule.tickTank, freeUnit: rule.freeUnit || undefined,
      ammo: rule.ammo, passengers: rule.passengers, size: rule.size, sizeLimit: rule.sizeLimit,
      numberOfDocks: rule.numberOfDocks, maxNumberOccupants: rule.maxNumberOccupants,
      // Match a new unit's ArmedTrait: numbered weapons start at slot 0.
      primary: this.projectWeaponRule(rule.weaponCount ? rule.getWeaponAtIndex(0) : rule.primary),
      secondary: this.projectWeaponRule(rule.weaponCount ? undefined : rule.secondary),
      refinery: rule.refinery,
      harvester: rule.harvester,
      constructionYard: rule.constructionYard,
      naval: rule.naval,
      engineer: rule.engineer,
      deployer: rule.deployer,
      occupier: rule.occupier,
      canBeOccupied: rule.canBeOccupied,
      bridgeRepairHut: rule.bridgeRepairHut,
      wall: rule.wall,
      isBaseDefense: rule.isBaseDefense,
      unsellable: rule.unsellable,
      repairable: rule.repairable,
      airportBound: rule.airportBound,
      gunner: rule.gunner,
      c4: rule.c4,
      capturable: !!rule.capturable,
      insignificant: !!rule.insignificant,
      techBuilding: !!rule.needsEngineer,
      displayName: this.displayName(rule),
    };
  }

  private displayName(rule: { name: string; uiName?: string; ini: { getString(key: string): string } }): string {
    const listed = rule.ini.getString('Name') || rule.name;
    if (!rule.uiName) return listed;
    const resolved = this.strings?.get(rule.uiName);
    return resolved && resolved !== rule.uiName ? resolved : rule.uiName;
  }

  missionInfo(): PlayerConsoleMissionInfo {
    this.ensureAlive();
    const opts = this.game.gameOpts;
    const missionId = typeof opts?.campaignId === 'string' && opts.campaignId ? opts.campaignId : undefined;
    return {
      mapName: typeof opts?.mapName === 'string' ? opts.mapName : '',
      ...(typeof opts?.gameMode === 'number' ? { gameMode: opts.gameMode } : {}),
      campaign: !!missionId,
      ...(missionId ? { missionId } : {}),
      ...(this.missionBriefing ? { briefing: this.missionBriefing } : {}),
    };
  }

  lastCommand(): PlayerConsoleCommandResult | undefined {
    this.ensureAlive();
    return this.commandResult ? { ...this.commandResult } : undefined;
  }

  private reject(reason: PlayerConsoleRejectReason): false {
    this.commandResult = { accepted: false, reason };
    return false;
  }

  private acceptCommand(): true {
    this.commandResult = { accepted: true };
    return true;
  }

  private projectWeaponRule(name: string | undefined): PlayerConsoleWeaponRule | undefined {
    if (!name) return undefined;
    const rule = this.game.rules.getWeapon(name);
    const projectile = this.game.rules.getProjectile(rule.projectile);
    const warhead = this.game.rules.getWarhead(rule.warhead);
    return { name, damage: rule.damage, range: rule.range, minRange: rule.minimumRange,
      rof: rule.rof, aa: !!projectile.isAntiAir, ag: !!projectile.isAntiGround,
      versus: Object.fromEntries(warhead.verses) };
  }

  productionQueues() {
    this.ensureAlive();
    if (!this.productionApi) return [];
    return QUEUE_TYPES.map((type) => {
      const queue = this.productionApi!.getQueueData(type);
      return {
        type: checkedEnum(QueueType, queue.type),
        status: checkedEnum(QueueStatus, queue.status),
        size: queue.size,
        maxSize: queue.maxSize,
        items: queue.items.map((item) => ({
          name: item.rules.name,
          quantity: item.quantity,
          progress: item.progress,
          creditsEach: item.creditsEach,
          creditsSpent: item.creditsSpent,
        })),
      };
    });
  }

  productionAvailable(queueType?: QueueType) {
    this.ensureAlive();
    if (!this.productionApi) return [];
    return this.productionApi.getAvailableObjects(queueType).map((rule) => ({
      name: rule.name,
      type: checkedEnum(ObjectType, (rule as ProductionRule & { type?: unknown }).type),
    }));
  }

  onTick(handler: PlayerConsoleTickHandler): void {
    this.ensureAlive();
    this.tickHandler = handler;
  }

  offTick(): void {
    this.tickHandler = undefined;
  }

  order(unitIds: number[], command: PlayerConsoleOrder): boolean;
  order(unitIds: number[], ...args: PlayerConsoleLegacyOrderArgs): boolean;
  order(unitIds: number[], command: PlayerConsoleOrder | OrderType, targetIdOrX?: number, y?: number): boolean {
    if (!this.canCommand()) return this.reject('observer-or-defeated');
    const type = typeof command === 'number' ? command : command.type;
    const target: PlayerConsoleTileTarget | PlayerConsoleObjectTarget | undefined = typeof command === 'number'
      ? (y !== undefined ? { x: targetIdOrX ?? NaN, y } : targetIdOrX !== undefined ? { objectId: targetIdOrX } : undefined)
      : command.target;
    const resolvedType = type === OrderType.Deploy && !target ? OrderType.DeploySelected : type;
    if (optionalEnum(OrderType, resolvedType) === undefined) return this.reject('invalid-order');
    const noTarget = [OrderType.Stop, OrderType.Scatter, OrderType.Cheer, OrderType.Guard, OrderType.DeploySelected];
    const objectOnly = [OrderType.Capture, OrderType.RepeatCapture, OrderType.Occupy, OrderType.Repair, OrderType.EnterTransport, OrderType.Dock];
    if (noTarget.includes(resolvedType) ? !!target : !target) return this.reject('invalid-order');
    const requested = [...new Set(unitIds)];
    if (!requested.length) return this.reject('no-units');
    let missing = false;
    let foreign = false;
    const ids = requested.filter((id) => {
      const object = this.findLiveObject(id);
      if (!object || object.isDestroyed) {
        missing = true;
        return false;
      }
      if (!this.isOwned(object)) {
        foreign = true;
        return false;
      }
      return true;
    });
    if (!ids.length) return this.reject(foreign && !missing ? 'not-owned' : 'unit-missing');
    let actionTarget: ReturnType<PlayerConsoleGame['createTarget']> | undefined;
    if (target) {
      if ('objectId' in target) {
        if (!Number.isSafeInteger(target.objectId)) return this.reject('target-missing');
        const object = this.findLiveObject(target.objectId);
        if (!object?.tile || object.isDestroyed) return this.reject('target-missing');
        if (!this.isVisibleUnitId(target.objectId) && !this.canTargetWithFullMap(object)) return this.reject('target-hidden');
        if (!objectOnly.includes(resolvedType) && ![OrderType.Attack, OrderType.ForceAttack, OrderType.PlaceBomb].includes(resolvedType)) return this.reject('invalid-order');
        actionTarget = this.game.createTarget(object, object.tile);
      } else {
        if (objectOnly.includes(resolvedType) || !Number.isSafeInteger(target.x) || !Number.isSafeInteger(target.y)) return this.reject('invalid-order');
        const tile = this.game.map.tiles.getByMapCoords(target.x, target.y);
        if (!tile) return this.reject('invalid-tile');
        // Ground movement may explore shroud. Deck orders require target visibility.
        const bridge = target.onBridge && (this.hasFullMapCommands() || this.mapVisible(target.x, target.y))
          ? this.game.map.tileOccupation.getBridgeOnTile(tile) : undefined;
        if (target.onBridge && !bridge) return this.reject('invalid-tile');
        actionTarget = this.game.createTarget(bridge, tile);
      }
    }
    // Isolate player command validation from the shared ActionsApi used by built-in bots.
    for (let start = 0; start < ids.length; start += 128) {
      const selection = this.actionFactory.create(ActionType.SelectUnits) as PlayerConsoleAction;
      selection.player = this.localPlayer;
      selection.unitIds = ids.slice(start, start + 128);
      const action = this.actionFactory.create(ActionType.OrderUnits) as PlayerConsoleAction;
      action.player = this.localPlayer;
      action.orderType = resolvedType;
      action.target = actionTarget;
      this.actionQueue.push(selection, action);
    }
    this.playerUi?.invalidateOrderSelectionSync?.();
    return this.acceptCommand();
  }

  move(unitIds: number[], x: number, y: number): void {
    this.order(unitIds, OrderType.Move, x, y);
  }

  attack(unitIds: number[], targetId: number): void {
    this.order(unitIds, OrderType.Attack, targetId);
  }

  attackMove(unitIds: number[], x: number, y: number): void {
    this.order(unitIds, OrderType.AttackMove, x, y);
  }

  stop(unitIds: number[]): void {
    this.order(unitIds, OrderType.Stop);
  }

  gather(unitIds: number[], x: number, y: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      console.warn('werhd.gather: 需要同时提供有效的 x、y 坐标');
      this.reject('invalid-tile');
      return;
    }
    this.order(unitIds, OrderType.Gather, x, y);
  }

  deploy(unitIds: number[]): boolean {
    if (!this.canCommand()) return this.reject('observer-or-defeated');
    if (!unitIds?.length) {
      console.error('werhd.deploy: 没有单位 id');
      return this.reject('no-units');
    }
    const ready: number[] = [];
    let reason: PlayerConsoleRejectReason = 'no-units';
    for (const id of unitIds) {
      const object = this.findLiveObject(id);
      if (!object) {
        console.error(`werhd.deploy: 找不到单位 ${id}`);
        reason = 'unit-missing';
        continue;
      }
      if (!this.isOwned(object)) {
        console.error(`werhd.deploy: 单位 ${id} (${object.name ?? '?'}) 不是己方单位`);
        reason = 'not-owned';
        continue;
      }
      if (!this.canDeployObject(object)) {
        console.error(`werhd.deploy: 单位 ${id} (${object.name ?? '?'}) 不能部署`);
        reason = 'invalid-order';
        continue;
      }
      if (object.rules?.deploysInto) {
        const tile = object.tile;
        if (!tile) {
          console.error(`werhd.deploy: 单位 ${id} (${object.name ?? '?'}) 没有格子`);
          reason = 'invalid-tile';
          continue;
        }
        const worker = this.game.getConstructionWorker?.(object.owner);
        if (
          worker &&
          !worker.canPlaceAt(object.rules.deploysInto, tile, {
            ignoreObjects: [object],
            ignoreAdjacent: true,
          })
        ) {
          console.error(`werhd.deploy: 单位 ${id} (${object.name ?? '?'}) 当前位置不能展开`);
          reason = 'cannot-place';
          continue;
        }
      }
      ready.push(id);
    }
    if (!ready.length) return this.reject(reason);
    return this.order(ready, OrderType.DeploySelected);
  }

  produce(name: string, quantity = 1): void {
    if (!this.canCommand() || !this.productionApi) return;
    const rule = this.findAvailableRule(name);
    if (!rule) {
      console.warn(`werhd.produce: ${name} is not available`);
      return;
    }
    this.actionsApi.queueForProduction(this.productionApi.getQueueTypeForObject(rule), name, rule.type, quantity);
  }

  cancel(name: string, quantity = 1): void {
    if (!this.canCommand() || !this.productionApi) return;
    const rule = this.findAvailableRule(name);
    if (!rule) {
      console.warn(`werhd.cancel: ${name} is not available`);
      return;
    }
    this.actionsApi.unqueueFromProduction(this.productionApi.getQueueTypeForObject(rule), name, rule.type, quantity);
  }

  pause(queueType: QueueType): void {
    if (!this.canCommand()) return;
    this.actionsApi.pauseProduction(queueType);
  }

  resume(queueType: QueueType): void {
    if (!this.canCommand()) return;
    this.actionsApi.resumeProduction(queueType);
  }

  place(name: string, x: number, y: number): void {
    if (!this.canCommand()) {
      this.reject('observer-or-defeated');
      return;
    }
    const tile = this.gameApi.mapApi.getTile(x, y);
    if (!tile) {
      this.reject('invalid-tile');
      return;
    }
    const fullMap = this.hasFullMapCommands();
    if (!fullMap && !this.gameApi.mapApi.isVisibleTile(tile, this.localPlayer.name)) {
      this.reject('target-hidden');
      return;
    }
    if (!this.gameApi.canPlaceBuilding(this.localPlayer.name, name, tile, fullMap ? { useCommandShroud: true } : undefined)) {
      this.reject('cannot-place');
      return;
    }
    this.actionsApi.placeBuilding(name, x, y);
    this.acceptCommand();
  }

  sell(objectId: number): void {
    if (!this.canCommand()) return;
    this.actionsApi.sellObject(objectId);
  }

  repair(buildingId: number): void {
    if (!this.canCommand()) return;
    this.actionsApi.toggleRepairWrench(buildingId);
  }

  superweapon(type: SuperWeaponType, x: number, y: number, x2?: number, y2?: number): void {
    if (!this.canCommand()) return;
    this.actionsApi.activateSuperWeapon(
      type,
      { rx: x, ry: y },
      x2 === undefined || y2 === undefined ? undefined : { rx: x2, ry: y2 },
    );
  }

  ally(name: string, on: boolean): void {
    if (!this.canCommand()) return;
    this.actionsApi.toggleAlliance(name, on);
  }

  ping(x: number, y: number): void {
    if (!this.canCommand()) return;
    const action = this.actionFactory.create(ActionType.PingLocation) as { tile?: { x: number; y: number } };
    action.tile = { x, y };
    this.actionQueue.push(action);
  }

  resign(): void {
    if (!this.canCommand()) return;
    this.actionsApi.quitGame();
  }

  select(unitIds: number[]): void {
    if (!this.canCommand()) return;
    const selection = this.game.getUnitSelection?.();
    selection?.deselectAll?.();
    const ownedIds: number[] = [];
    for (const id of unitIds) {
      const object = this.findLiveObject(id);
      if (!object || object.isDestroyed || !this.isOwned(object)) continue;
      selection?.addToSelection?.(object);
      ownedIds.push(id);
    }
    const action = this.actionFactory.create(ActionType.SelectUnits) as { unitIds?: number[] };
    action.unitIds = ownedIds;
    this.actionQueue.push(action);
    this.playerUi?.invalidateOrderSelectionSync?.();
  }

  private createPublicApi(): PlayerConsolePublicApi {
    return Object.freeze({
      help: () => this.help(),
      camera: Object.freeze({
        state: () => this.cameraState(),
        centerAt: (x: number, y: number) => this.centerCameraAt(x, y),
      }),
      rules: (name: string, type: ObjectType) => this.rules(name, type),
      tick: () => this.tick(),
      time: () => this.time(),
      me: () => this.me(),
      players: () => this.players(),
      units: (relation?: PlayerConsoleUnitRelation) => this.units(relation),
      unit: (id: number) => this.unit(id),
      selected: () => this.selected(),
      crates: () => this.crates(),
      canPlace: (name: string, x: number, y: number) => this.canPlace(name, x, y),
      map: Object.freeze({
        size: () => this.mapSize(),
        tile: (x: number, y: number) => this.mapTile(x, y),
        visible: (x: number, y: number) => this.mapVisible(x, y),
      }),
      elevation: (target: number | { x: number; y: number }) => this.elevation(target),
      weaponVs: (attackerId: number, targetId: number, mode?: 'primary' | 'current') => this.weaponVs(attackerId, targetId, mode),
      inRange: (attackerId: number, targetId: number, mode?: 'primary' | 'current') => this.inRange(attackerId, targetId, mode),
      production: Object.freeze({
        queues: () => this.productionQueues(),
        available: (queueType?: QueueType) => this.productionAvailable(queueType),
      }),
      onTick: (handler: PlayerConsoleTickHandler) => this.onTick(handler),
      offTick: () => this.offTick(),
      order: this.order.bind(this),
      move: (unitIds: number[], x: number, y: number) => this.move(unitIds, x, y),
      attack: (unitIds: number[], targetId: number) => this.attack(unitIds, targetId),
      attackMove: (unitIds: number[], x: number, y: number) => this.attackMove(unitIds, x, y),
      stop: (unitIds: number[]) => this.stop(unitIds),
      gather: (unitIds: number[], x: number, y: number) => this.gather(unitIds, x, y),
      deploy: (unitIds: number[]) => this.deploy(unitIds),
      produce: (name: string, quantity?: number) => this.produce(name, quantity),
      cancel: (name: string, quantity?: number) => this.cancel(name, quantity),
      pause: (queueType: QueueType) => this.pause(queueType),
      resume: (queueType: QueueType) => this.resume(queueType),
      place: (name: string, x: number, y: number) => this.place(name, x, y),
      sell: (objectId: number) => this.sell(objectId),
      repair: (buildingId: number) => this.repair(buildingId),
      superweapon: (type: SuperWeaponType, x: number, y: number, x2?: number, y2?: number) =>
        this.superweapon(type, x, y, x2, y2),
      ally: (name: string, on: boolean) => this.ally(name, on),
      ping: (x: number, y: number) => this.ping(x, y),
      resign: () => this.resign(),
      select: (unitIds: number[]) => this.select(unitIds),
      missionInfo: () => this.missionInfo(),
      lastCommand: () => this.lastCommand(),
      OrderType: Object.freeze({ ...OrderType }),
      QueueType: Object.freeze({ ...QueueType }),
      ObjectType: Object.freeze({ ...ObjectType }),
      FactoryType: Object.freeze({ ...FactoryType }),
      BuildCat: Object.freeze({ ...BuildCat }),
      ArmorType: Object.freeze({ ...ArmorType }),
      LandType: Object.freeze({ ...LandType }),
      ZoneType: Object.freeze({ ...ZoneType }),
      VeteranLevel: Object.freeze({ ...VeteranLevel }),
      QueueStatus: Object.freeze({ ...QueueStatus }),
      SuperWeaponType: Object.freeze({ ...SuperWeaponType }),
    });
  }

  private ensureAlive(): void {
    if (this.disposed) throw new Error('werhd is not available outside a running battle');
  }

  private canCommand(): boolean {
    this.ensureAlive();
    if (this.localPlayer.isObserver || this.localPlayer.defeated) {
      console.warn('werhd: observers and defeated players can only read the battlefield');
      return false;
    }
    return true;
  }

  private findAvailableRule(name: string): (ProductionRule & { type?: unknown }) | undefined {
    return this.productionApi
      ?.getAvailableObjects()
      .find((rule) => rule.name === name) as (ProductionRule & { type?: unknown }) | undefined;
  }

  private findLiveObject(id: number): PlayerConsoleLiveObject | undefined {
    // World.getObjectById throws after removal. Player snapshots may outlive their objects.
    if (!Number.isSafeInteger(id) || !this.game.getWorld().hasObjectId(id)) return undefined;
    return this.game.getObjectById(id);
  }

  private isVisibleUnitId(id: number): boolean {
    const object = this.findLiveObject(id);
    if (!object || object.isDestroyed) return false;
    if (this.isOwned(object) || this.isAllied(object)) return true;
    return this.visibleUnitIds().has(id);
  }

  private hasFullMapCommands(): boolean {
    return this.game.hasSkirmishTestCommandVision?.(this.localPlayer) ?? false;
  }

  private canTargetWithFullMap(object: PlayerConsoleLiveObject): boolean {
    if (!this.hasFullMapCommands() || !object.isSpawned) return false;
    const cloak = object.cloakableTrait;
    return !cloak?.isCloaked() || !!cloak.isDetectedBy(this.localPlayer);
  }

  private visibleUnitIds(): Set<number> {
    return new Set([
      ...this.gameApi.getVisibleUnits(this.localPlayer.name, 'self'),
      ...this.gameApi.getVisibleUnits(this.localPlayer.name, 'allied'),
      ...this.gameApi.getVisibleUnits(this.localPlayer.name, 'hostile'),
    ]);
  }

  private findVisibleUnitData(id: number): GameApiUnitData | undefined {
    for (const relation of ['self', 'allied', 'hostile', 'enemy'] as const) {
      const match = this.gameApi.getVisibleUnitData(this.localPlayer.name, relation).find((unit) => unit.id === id);
      if (match) return match;
    }
    return undefined;
  }

  private isOwned(object: PlayerConsoleLiveObject): boolean {
    const owner = object.owner;
    if (!owner) return false;
    if (typeof owner.isControlledBy === 'function' && owner.isControlledBy(this.localPlayer)) return true;
    return owner.name === this.localPlayer.name;
  }

  private canDeployObject(object: PlayerConsoleLiveObject): boolean {
    if (object.rules?.deploysInto) return true;
    if (object.deployerTrait || (object.rules?.firesPrimaryOnDeploy && object.primaryWeapon)) return true;
    if (object.transportTrait) return true;
    if (object.rules?.factory) return true;
    if ((object.garrisonTrait?.units?.length ?? 0) > 0) return true;
    return !!(object.rules?.tickTank && object.rules.undeploysInto);
  }

  private isAllied(object: PlayerConsoleLiveObject): boolean {
    const ownerName = object.owner?.name;
    return !!ownerName && ownerName !== this.localPlayer.name && this.gameApi.areAlliedPlayers(this.localPlayer.name, ownerName);
  }

  private projectCapabilities(unit: PlayerConsoleLiveObject | undefined): Partial<PlayerConsoleUnit> {
    if (!unit) return {};
    const owned = this.isOwned(unit);
    const garrison = unit.garrisonTrait;
    const transport = owned ? unit.transportTrait : undefined;
    return {
      ...(owned ? {
        canDeploy: this.canDeployObject(unit),
        isDeployed: unit.deployerTrait?.isDeployed?.(),
        ammo: unit.type === ObjectType.Aircraft ? unit.ammo : undefined,
        hasWrenchRepair: unit.autoRepairTrait ? !unit.autoRepairTrait.isDisabled() : undefined,
      } : {}),
      garrison: garrison ? { count: garrison.units?.length ?? 0,
        capacity: garrison.maxOccupants, canOccupy: garrison.canBeOccupied(),
        ...(owned ? { unitIds: garrison.units?.map((u) => u.id) ?? [] } : {}),
      } : undefined,
      transport: transport ? { occupied: transport.getOccupiedCapacity(),
        capacity: transport.getMaxCapacity(), unitIds: transport.units.map((u) => u.id) } : undefined,
    };
  }

  private projectUnit(unit: GameApiUnitData): PlayerConsoleUnit {
    const tile = this.projectTile(unit.tile) ?? { rx: unit.tile.rx, ry: unit.tile.ry, z: 0, rampType: 0, landType: undefined };
    return {
      id: unit.id,
      name: unit.name,
      type: checkedEnum(ObjectType, unit.type),
      owner: unit.owner,
      ...this.projectCapabilities(this.findLiveObject(unit.id)),
      hitPoints: unit.hitPoints,
      maxHitPoints: unit.maxHitPoints,
      tile,
      tileElevation: unit.tileElevation,
      elevation: tile.z + unit.tileElevation,
      worldPosition: xyz(unit.worldPosition),
      onBridge: unit.onBridge,
      zone: optionalEnum(ZoneType, unit.zone),
      direction: typeof unit.direction === 'number' ? unit.direction : undefined,
      velocity: xyz(unit.velocity),
      isIdle: unit.isIdle,
      sight: unit.sight,
      veteranLevel: optionalEnum(VeteranLevel, unit.veteranLevel),
      primaryWeapon: this.projectWeapon(unit.primaryWeapon),
      secondaryWeapon: this.projectWeapon(unit.secondaryWeapon),
    };
  }

  private projectLiveUnit(unit: PlayerConsoleLiveObject): PlayerConsoleUnit | undefined {
    const tile = this.projectTile(unit.tile);
    if (!tile) return undefined;
    const tileElevation = unit.tileElevation ?? unit.position?.tileElevation ?? 0;
    return {
      id: unit.id,
      name: unit.name ?? '',
      type: checkedEnum(ObjectType, unit.type),
      owner: unit.owner?.name,
      ...this.projectCapabilities(unit),
      hitPoints: unit.healthTrait?.getHitPoints(),
      maxHitPoints: unit.healthTrait?.maxHitPoints,
      tile,
      tileElevation,
      elevation: tile.z + tileElevation,
      worldPosition: xyz(unit.position?.worldPosition),
      onBridge: unit.onBridge,
      zone: optionalEnum(ZoneType, unit.zone),
      direction: typeof unit.direction === 'number' ? unit.direction : undefined,
      isIdle: unit.unitOrderTrait ? !unit.unitOrderTrait.hasTasks() : true,
      primaryWeapon: this.projectWeapon(unit.primaryWeapon),
      secondaryWeapon: this.projectWeapon(unit.secondaryWeapon),
    };
  }

  private projectTile(tile: PlayerConsoleRawTile | undefined): PlayerConsoleTile | undefined {
    if (!tile || typeof tile.rx !== 'number' || typeof tile.ry !== 'number') return undefined;
    return {
      rx: tile.rx,
      ry: tile.ry,
      z: typeof tile.z === 'number' ? tile.z : 0,
      rampType: typeof tile.rampType === 'number' ? tile.rampType : 0,
      landType: optionalEnum(LandType, tile.landType),
      onBridge: !!tile.onBridgeLandType,
    };
  }

  private projectWeapon(weapon: PlayerConsoleWeaponSource | undefined): PlayerConsoleWeapon | undefined {
    if (!weapon) return undefined;
    return {
      aa: projectileFlag(weapon.projectileRules, 'isAntiAir'),
      ag: projectileFlag(weapon.projectileRules, 'isAntiGround'),
      minRange: weapon.minRange,
      maxRange: weapon.range ?? weapon.maxRange ?? 0,
      subjectToElevation: projectileElevation(weapon.projectileRules),
      cooldownTicks: weapon.cooldownTicks ?? weapon.getCooldownTicks?.(),
    };
  }
}

interface PlayerConsoleRawTile {
  landType?: unknown;
  onBridgeLandType?: unknown;
  rampType?: number;
  rx: number;
  ry: number;
  z?: number;
}

interface PlayerConsoleWeaponSource {
  cooldownTicks?: number;
  getCooldownTicks?(): number;
  maxRange?: number;
  minRange: number;
  projectileRules?: unknown;
  range?: number;
}

interface PlayerConsoleLiveObject extends RangeGameObject {
  attackTrait?: { selectWeaponVersus(attacker: PlayerConsoleLiveObject, target: PlayerConsoleLiveObject, game: PlayerConsoleGame): RangeWeapon | undefined };
  cloakableTrait?: { isCloaked(): boolean; isDetectedBy(player: unknown): boolean | undefined };
  deployerTrait?: { isDeployed?(): boolean };
  direction?: unknown;
  ammo?: number;
  autoRepairTrait?: { isDisabled(): boolean };
  garrisonTrait?: { units?: { id: number }[]; maxOccupants: number; canBeOccupied(): boolean };
  healthTrait?: { getHitPoints(): number; maxHitPoints: number };
  id: number;
  isDestroyed?: boolean;
  isSpawned?: boolean;
  name?: string;
  onBridge?: boolean;
  owner?: { isControlledBy?(player: unknown): boolean; name?: string };
  primaryWeapon?: RangeWeapon & PlayerConsoleWeaponSource;
  rules: RangeGameObject['rules'] & {
    deploysInto?: string;
    factory?: unknown;
    firesPrimaryOnDeploy?: boolean;
    harvester?: boolean;
    tickTank?: boolean;
    undeploysInto?: string;
  };
  secondaryWeapon?: PlayerConsoleWeaponSource;
  tile: RangeGameObject['tile'] & PlayerConsoleRawTile;
  tileElevation?: number;
  transportTrait?: { units: { id: number }[]; getOccupiedCapacity(): number; getMaxCapacity(): number };
  type?: unknown;
  unitOrderTrait?: { hasTasks(): boolean };
}

interface PlayerConsoleGame {
  alliances?: { areAllied(first: unknown, second: unknown): boolean };
  createTarget(object: unknown, tile: unknown): unknown;
  currentTick: number;
  currentTime: number;
  generateRandom(): number;
  generateRandomInt(min: number, max: number): number;
  getConstructionWorker?(owner: unknown): {
    canPlaceAt(name: string, tile: unknown, options?: { ignoreAdjacent?: boolean; ignoreObjects?: unknown[] }): boolean;
  };
  getObjectById(id: number): PlayerConsoleLiveObject | undefined;
  getPlayerByName(name: string): unknown;
  hasSkirmishTestCommandVision?(player: PlayerConsoleLocalPlayer): boolean;
  getUnitSelection?(): {
    addToSelection(unit: PlayerConsoleLiveObject): void;
    deselectAll(): void;
    getSelectedUnits(): PlayerConsoleLiveObject[];
  };
  getWorld(): { getAllObjects(): unknown[]; hasObjectId(id: number): boolean };
  gameOpts?: { mapName?: string; gameMode?: number; campaignId?: string };
  map: {
    tileOccupation: RangeTileOccupation & { getBridgeOnTile(tile: unknown): PlayerConsoleBridge | undefined };
    tiles: { getByMapCoords(x: number, y: number): PlayerConsoleRawTile | undefined };
  };
  rules: Pick<InstanceType<typeof Rules>, 'hasObject' | 'getObject' | 'getBuilding' | 'getWeapon' | 'getProjectile' | 'getWarhead'> & RangeRules;
}

function countryName(country: unknown): string | undefined {
  if (typeof country === 'string') return country;
  if (country && typeof country === 'object' && 'name' in country && typeof (country as { name: unknown }).name === 'string') {
    return (country as { name: string }).name;
  }
  return undefined;
}

function xyz(value: unknown): { x: number; y: number; z: number } | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const vector = value as { x?: unknown; y?: unknown; z?: unknown };
  if (typeof vector.x !== 'number' || typeof vector.y !== 'number' || typeof vector.z !== 'number') return undefined;
  return { x: vector.x, y: vector.y, z: vector.z };
}

function liveElevation(object: PlayerConsoleLiveObject): number {
  const tileElevation = object.position?.tileElevation ?? object.tileElevation ?? 0;
  return tileElevation + (object.tile?.z ?? 0);
}

export function attachPlayerConsole(
  target: Window & { werhd?: PlayerConsolePublicApi },
  host: PlayerConsoleHost,
): PlayerConsoleApi {
  return PlayerConsoleApi.attach(target, host);
}

function optionalEnum<T extends number>(enumeration: Record<string, string | T>, value: unknown): T | undefined {
  return typeof value === 'number' && Object.values(enumeration).includes(value as T) ? value as T : undefined;
}
function checkedEnum<T extends number>(enumeration: Record<string, string | T>, value: unknown): T {
  const result = optionalEnum(enumeration, value);
  if (result === undefined) throw new TypeError(`Unexpected player API enum value: ${String(value)}`);
  return result;
}

interface PlayerConsoleAction {
  player?: PlayerConsoleLocalPlayer;
  unitIds?: number[];
  orderType?: OrderType;
  target?: unknown;
}
interface PlayerConsoleBridge {
  id: number;
  tileElevation: number;
  isLowBridge(): boolean;
  healthTrait?: { getHitPoints(): number; maxHitPoints: number };
}

function projectileElevation(value: unknown): boolean {
  return !!value && typeof value === 'object' && 'subjectToElevation' in value && value.subjectToElevation === true;
}

function projectileFlag(value: unknown, flag: 'isAntiAir' | 'isAntiGround'): boolean {
  return !!value && typeof value === 'object' && flag in value && (value as Record<typeof flag, unknown>)[flag] === true;
}
