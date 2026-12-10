import { BuildStatus } from '../Building';
import { Infantry } from '../Infantry';
import { DeathType } from '../common/DeathType';
import { ExitFactoryTask } from '../task/move/ExitFactoryTask';
import type {
  ExitFactory,
  ExitFactoryGame,
  ExitFactoryUnit,
  ExitRallyPoint,
  ExitTile,
} from '../task/move/ExitFactoryTaskTypes';
import { MoveTask } from '../task/move/MoveTask';
import { CallbackTask } from '../task/system/CallbackTask';
import { TaskGroup } from '../task/system/TaskGroup';
import type { Task } from '../task/system/Task';
import { WaitMinutesTask } from '../task/system/WaitMinutesTask';
import { VeteranLevel } from '../unit/VeteranLevel';
import { ZoneType } from '../unit/ZoneType';
import type { IniFile } from '../../../data/IniFile';
import { ObjectType } from '../../../engine/type/ObjectType';
import { GameSpeed } from '../../GameSpeed';
import { Coords } from '../../Coords';
import { multiplyChopped, readNativeScalar } from '../../ai/NativeHouseDifficulty';
import { FactoryProduceUnitEvent, type FactoryProduceUnitEventPayload } from '../../event/FactoryProduceUnitEvent';
import { LayerType } from '../../map/TileOccupation';
import { hasWarFactoryApron } from '../../map/WarFactoryApron';
import { CardinalTileFinder } from '../../map/tileFinder/CardinalTileFinder';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import { findNearbyPassableCell, readNearbyCellBridge } from '../../map/tileFinder/NativeNearbyCell';
import { NATIVE_FACTORY_STAGES, QueueStatus, QueueType, type NativeFactoryProgress } from '../../player/production/ProductionQueue';
import type { NativeMobileObjectType } from '../../player/production/Production';
import { FactoryType } from '../../rules/TechnoRules';
import { NotifyProduceUnit } from '../../trait/interface/NotifyProduceUnit';
import { LandType } from '../../type/LandType';
import type { SpeedType } from '../../type/SpeedType';
import { Vector2 } from '../../math/Vector2';
import { TerrainType } from '../../../engine/type/TerrainType';
import type { DockManager, DockOffset, DockTile, DockableUnit as SharedDockableUnit } from './DockTypes';
import { DockTrait } from './DockTrait';
import { MoveState } from './MoveTrait';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyWarpChange } from './interface/NotifyWarpChange';

interface FactoryTile extends DockTile, ExitTile {
  z: number;
  landType: LandType;
  terrainType: TerrainType;
}

interface FactoryFoundation {
  width: number;
  height: number;
}

interface FactoryBridge {
  tileElevation?: number;
}

interface FactoryUnitRules {
  consideredAircraft: boolean;
  trainable: boolean;
}

interface FactoryUnit extends SharedDockableUnit, ExitFactoryUnit {
  isDestroyed: boolean;
  isSpawned: boolean;
  tile: FactoryTile;
  zone: ZoneType;
  direction: number;
  owner: FactoryPlayer;
  rules: FactoryUnitRules & ExitFactoryUnit['rules'] & { speedType: SpeedType };
  position: {
    tile: FactoryTile;
    tileElevation: number;
    subCell: number;
    setTileOffset(offset: Pick<ThreeVector2Like, 'x' | 'y'>): void;
    moveToLeptons(position: ThreeVector2Like): void;
    moveByLeptons3(offset: DockOffset): void;
  };
  veteranTrait?: {
    setVeteranLevel(level: VeteranLevel): void;
  };
  moveTrait: ExitFactoryUnit['moveTrait'] & {
    isDisabled(): boolean;
    reservedPathNodes: readonly { tile: FactoryTile; onBridge?: unknown }[];
  };
  unitOrderTrait: ExitFactoryUnit['unitOrderTrait'] & {
    controlRevision?: number;
    isIdle(): boolean;
    addTask(task: unknown): void;
    addTaskNext(task: unknown): void;
  };
  airportBoundTrait?: {
    preferredAirport: FactoryBuilding | undefined;
  };
  isInfantry(): boolean;
  isAircraft(): boolean;
  isUnit(): boolean;
}

interface FactoryQueueRules extends FactoryUnitRules {
  name: string;
  type: ObjectType;
  speedType?: SpeedType;
}

interface FactoryQueueItem {
  creditsSpent: number;
  deliveryBlocked?: boolean;
  nativeFactory?: NativeFactoryProgress;
  progress: number;
  rules: FactoryQueueRules;
}

interface FactoryQueue {
  status: number;
  currentSize: number;
  getFirst(): FactoryQueueItem | undefined;
  shift(rules: FactoryQueueRules, amount: number): void;
  notifyUpdated?(): void;
}

interface FactoryProduction {
  getQueueTypeForFactory(factoryType: number): number;
  getQueue(queueType: number): {
    notifyUpdated(): void;
  };
  getPrimaryFactory(factoryType: number): FactoryBuilding | undefined;
  getQueueForFactory(factoryType: number): FactoryQueue | undefined;
  getNativeFactoryJob?(factoryId: number): FactoryQueueItem | undefined;
  releaseNativeFactoryJob?(factoryId: number): FactoryQueueItem | undefined;
  clearNativeMobileChoice?(type: NativeMobileObjectType): void;
}

interface FactoryPlayer {
  buildings: Iterable<FactoryBuilding>;
  nativeHouseDifficulty?: unknown;
  production?: FactoryProduction;
  addUnitsBuilt(rules: FactoryQueueRules, amount: number): void;
  refundProductionCredits(amount: number): void;
  canProduceVeteran(rules: FactoryUnitRules): boolean;
}

interface FactoryRallyNode extends ExitRallyPoint {
  tile: FactoryTile;
  onBridge: FactoryBridge | undefined;
}

interface FactoryRallyTrait {
  changeRallyPoint(tile: FactoryTile | undefined, building: FactoryBuilding, game: FactoryGame): void;
  getRallyPoint(): FactoryTile | undefined;
  findRallyPointforUnit(unit: FactoryUnit, tile: FactoryTile, map: FactoryMap, requireClearBuilding: boolean, elevation?: number): FactoryTile;
  findRallyNodeForUnit(unit: FactoryUnit, map: FactoryMap): FactoryRallyNode | undefined;
}

interface FactoryBuilding extends ExitFactory {
  id?: number;
  name: string;
  owner: FactoryPlayer;
  rules: {
    cloning: boolean;
    deployTime: number;
    gdiBarracks: boolean;
    nodBarracks: boolean;
    weaponsFactory?: boolean;
    naval?: boolean;
    bib?: boolean;
    exitCoord?: { x: number; y: number; z: number };
  };
  art: {
    height: number;
  };
  tile: FactoryTile;
  centerTile: FactoryTile;
  deathType: DeathType;
  isSpawned: boolean;
  isDestroyed: boolean;
  buildStatus: number;
  warpedOutTrait: {
    isActive(): boolean;
  };
  factoryTrait?: {
    type: number;
    status: FactoryStatus;
    deliveringUnit?: FactoryUnit;
    produceGroundUnitAt(factory: FactoryBuilding, item: FactoryQueueItem, game: FactoryGame): boolean;
  };
  helipadTrait?: unknown;
  position: {
    getMapPosition(): ThreeVector2Like;
  };
  rallyTrait: FactoryRallyTrait;
  traits: {
    find(key: typeof DockTrait): DockManager<FactoryUnit, FactoryTile, DockOffset> | undefined;
  };
  getFoundation(): FactoryFoundation;
}

interface FactoryTileCollection {
  getByMapCoords(rx: number, ry: number): FactoryTile | undefined;
}

interface FactoryMap {
  tiles: FactoryTileCollection;
  mapBounds: {
    isWithinBounds(tile: FactoryTile): boolean;
    getFullSize(): FactoryFoundation;
  };
  terrain: ExitFactoryGame['map']['terrain'] & {
    getPassableSpeed(tile: FactoryTile, speed: SpeedType, infantry: boolean, onBridge: boolean, ignoredBlockers?: FactoryBuilding[]): number;
  };
  tileOccupation: ExitFactoryGame['map']['tileOccupation'] & {
    isTileOccupiedBy(tile: FactoryTile, building: FactoryBuilding): boolean;
    getObjectsOnTileByLayer(tile: FactoryTile, layer: LayerType): FactoryUnit[];
    getGroundObjectsOnTile(tile: FactoryTile): FactoryUnit[];
    calculateTilesForGameObject(tile: FactoryTile, factory: FactoryBuilding): FactoryTile[];
  };
  getObjectsOnTile(tile: FactoryTile): Array<{
    id: number;
    isBuilding(): boolean;
    isOverlay(): boolean;
    isBridge(): boolean;
    isHighBridge?(): boolean;
    isXBridge?(): boolean;
    isTechno(): boolean;
    isTerrain(): boolean;
    rules: { wall?: boolean };
    gateTrait?: { isPassable(): boolean; requestOpen(tick: number): void };
    owner?: FactoryPlayer;
    tile: FactoryTile;
    tileElevation: number;
    onBridge?: boolean;
    zone?: ZoneType;
  }>;
}

interface FactoryProductionListener {
  [NotifyProduceUnit.onProduce](unit: FactoryUnit, game: FactoryGame): void;
}

interface FactoryGame extends ExitFactoryGame {
  currentTick: number;
  scenarioTeamRuntime?: NonNullable<ExitFactoryGame['scenarioTeamRuntime']> & {
    queueInfantryFactoryPost(unit: object, producerHasFactory: boolean): void;
  };
  map: ExitFactoryGame['map'] & FactoryMap;
  rules: ExitFactoryGame['rules'] & {
    ini: Pick<IniFile, 'getSection'>;
    getLandRules(land: LandType): { getSpeedModifier(speed: SpeedType): number };
    general: {
      closeEnough: number;
    };
  };
  traits: {
    filter(notification: typeof NotifyProduceUnit): FactoryProductionListener[];
  };
  events: {
    dispatch(event: FactoryProduceUnitEventPayload<FactoryUnit>): void;
  };
  createUnitForPlayer(rules: FactoryQueueRules, player: FactoryPlayer): FactoryUnit;
  spawnObject(unit: FactoryUnit, tile: FactoryTile): void;
  changeObjectOwner(unit: FactoryUnit, owner: FactoryPlayer): void;
  destroyObject(unit: FactoryUnit, damageContext?: unknown, source?: unknown): void;
}

function getFactoryType(): typeof FactoryType {
  return FactoryType;
}

function getQueueType(): typeof QueueType {
  return QueueType;
}

function getQueueStatus(): typeof QueueStatus {
  return QueueStatus;
}

function getBuildStatus(): typeof BuildStatus {
  return BuildStatus;
}

function getMoveState(): typeof MoveState {
  return MoveState;
}

function createExitFactoryTask(
  game: FactoryGame,
  factory: FactoryBuilding,
  target: FactoryTile,
  rallyNode: FactoryRallyNode | undefined,
  lane?: readonly FactoryTile[],
): InstanceType<typeof ExitFactoryTask> {
  // FactoryGame/Building/Unit extend ExitFactory* — direct construct, no castBridge.
  return new ExitFactoryTask(game, factory, target, rallyNode, lane);
}

function createMoveTask(game: FactoryGame, target: FactoryTile): MoveTask {
  return new MoveTask(game, target, !1, {
    closeEnoughTiles: game.rules.general.closeEnough,
  });
}

function navalRallyStep(dx: number, dy: number): [number, number] {
  // The retail atan table (step 0x3CC7FE84) changes compass octant at
  // entries 17 and 99 in all four quadrants after DirStruct quantization.
  const atanTableStep = 0.024413354694843292;
  const scaledX = Math.abs(dx) * atanTableStep;
  const absY = Math.abs(dy);
  const x = Math.sign(dx);
  const y = Math.sign(dy);
  if (!dy || absY < 17 * scaledX) return [x || 1, 0];
  if (absY >= 99 * scaledX) return [0, y];
  return [x, y];
}

export enum FactoryStatus {
  Idle,
  Delivering,
}

enum NativeFactoryExit {
  Failed,
  TryLater,
  Placed,
}

let __export_FactoryTrait: typeof R;
class R {
  declare readonly type: number;
  declare readonly isCloningVats: boolean;
  declare status: FactoryStatus;
  declare deliveringUnit: FactoryUnit | undefined;
  declare buildingProductionTicks: number | undefined;
  declare deliveryRally: {
    rallyPoint: FactoryTile;
    rallyNode: FactoryRallyNode | undefined;
    controlRevision?: number;
    lane?: readonly FactoryTile[];
  } | undefined;
  declare exitRetryTicks: number;
  private nativePlacementRetryAt = 0;

  constructor(type: number, isCloningVats = !1) {
    ((this.type = type),
      (this.isCloningVats = isCloningVats),
      (this.status = FactoryStatus.Idle),
      (this.exitRetryTicks = 90));
  }
  [NotifySpawn.onSpawn](building: FactoryBuilding, game: FactoryGame): void {
    this.resetRallyPoint(building, game);
  }
  resetRallyPoint(building: FactoryBuilding, game: FactoryGame): void {
    const FactoryType = getFactoryType();
    [FactoryType.BuildingType, FactoryType.AircraftType].includes(this.type) ||
      building.rallyTrait?.changeRallyPoint(this.computeDefaultRallyPoint(building, this.type, game.map), building, game);
  }
  [NotifyWarpChange.onChange](building: FactoryBuilding): void {
    if (building.owner.production) {
      const QueueType = getQueueType();
      let queueTypes: number[] = [];
      queueTypes =
        this.type === getFactoryType().BuildingType
          ? [QueueType.Structures, QueueType.Armory]
          : [building.owner.production.getQueueTypeForFactory(this.type)];
      for (const queueType of queueTypes) building.owner.production.getQueue(queueType).notifyUpdated();
    }
  }
  [NotifyOwnerChange.onChange](building: FactoryBuilding, _previousOwner: FactoryPlayer, game: FactoryGame): void {
    this.status === FactoryStatus.Delivering &&
      building.rules.deployTime &&
      this.deliveringUnit &&
      !this.deliveringUnit.isDestroyed &&
      this.unitIsInsideFactory(this.deliveringUnit, building, game) &&
      game.changeObjectOwner(this.deliveringUnit, building.owner);
  }
  [NotifyDestroy.onDestroy](building: FactoryBuilding, game: FactoryGame, damageContext?: unknown, source?: unknown): void {
    this.status === FactoryStatus.Delivering &&
      building.rules.deployTime &&
      this.deliveringUnit &&
      !this.deliveringUnit.isDestroyed &&
      building.deathType !== DeathType.Temporal &&
      this.unitIsInsideFactory(this.deliveringUnit, building, game) &&
      game.destroyObject(this.deliveringUnit, damageContext, source);
  }
  [NotifyTick.onTick](building: FactoryBuilding, game: FactoryGame): void {
    const FactoryType = getFactoryType();
    const wasDelivering = this.status === FactoryStatus.Delivering;
    if (wasDelivering) this.updateDelivery(building, game);
    const production = building.owner.production;
    if (!production || building.warpedOutTrait.isActive()) return;
    if (building.owner.nativeHouseDifficulty && production.getNativeFactoryJob && building.id !== undefined) {
      this.updateNativeOutput(building, building.id, game, production);
      return;
    }
    if (!wasDelivering) {
      const primaryFactory = production.getPrimaryFactory(this.type);
      if (
        (primaryFactory?.warpedOutTrait.isActive() ||
          primaryFactory === building ||
          (primaryFactory?.factoryTrait?.deliveringUnit && primaryFactory.factoryTrait.type === FactoryType.UnitType)) &&
        this.type !== FactoryType.BuildingType
      ) {
        const queue = production.getQueueForFactory(this.type);
        if (queue && queue.status === getQueueStatus().Ready) {
          const item = queue.getFirst()!;
          const placed = this.exitOutput(building, item, game, true);
          if (!placed && this.type !== FactoryType.NavalUnitType) {
            if (this.usesWarFactoryLane(building, item.rules) && !item.deliveryBlocked) {
              item.deliveryBlocked = true;
              queue.notifyUpdated?.();
            }
            return;
          }
          item.deliveryBlocked = undefined;
          if (placed) building.owner.addUnitsBuilt(item.rules, 1);
          else if (item.creditsSpent) building.owner.refundProductionCredits(item.creditsSpent);
          item.creditsSpent = 0;
          item.progress = 0;
          queue.shift(item.rules, 1);
          if (queue.currentSize) queue.status = getQueueStatus().Active;
        }
      }
    }
  }

  getHash(): number {
    return this.nativePlacementRetryAt;
  }

  private updateDelivery(building: FactoryBuilding, game: FactoryGame): void {
    const unit = this.deliveringUnit;
    if (!unit || unit.isDestroyed) {
      this.buildingProductionTicks ??= 1;
      if (this.buildingProductionTicks-- > 0) return;
      this.buildingProductionTicks = undefined;
    } else if (!this.unitHasClearedFactory(unit, building, game)) {
      // A spawned product can lose its exit order at a blocked door.
      const lane = this.deliveryRally?.lane;
      const laneIndex = lane?.indexOf(unit.tile) ?? -1;
      if (lane && laneIndex !== -1) {
        this.prepareWarFactoryLane(building, game, lane, unit.rules.speedType, laneIndex + 1, unit);
      }
      const orders = unit.unitOrderTrait as FactoryUnit['unitOrderTrait'] & {
        hasTasks?(): boolean;
        getCurrentTask?(): unknown;
      };
      if (!orders.getCurrentTask?.() && !orders.hasTasks?.() && this.unitIsInsideFactory(unit, building, game) &&
        this.exitRetryTicks-- <= 0) {
        this.exitRetryTicks = 90;
        const rally = this.deliveryRally;
        if (rally) {
          const rallyNode = rally.controlRevision === orders.controlRevision ? rally.rallyNode : undefined;
          orders.addTask(createExitFactoryTask(game, building, rally.rallyPoint, rallyNode, rally.lane));
        }
      }
      return;
    }
    this.status = FactoryStatus.Idle;
    this.deliveringUnit = undefined;
    this.deliveryRally = undefined;
  }

  private updateNativeOutput(building: FactoryBuilding, factoryId: number, game: FactoryGame, production: FactoryProduction): void {
    if (this.type === FactoryType.BuildingType || game.currentTick < this.nativePlacementRetryAt) return;
    const item = production.getNativeFactoryJob?.(factoryId);
    if (item?.nativeFactory?.stage !== NATIVE_FACTORY_STAGES) return;
    const result = this.exitNativeOutput(building, item, game, production);
    if (result === NativeFactoryExit.TryLater) {
      // BuildingClass::Factory_AI 0x4501CB restarts the placement timer on
      // the producer. The fully paid FactoryClass holder stays attached.
      const delay = readNativeScalar(game.rules.ini.getSection('General'), 'PlacementDelay', 0.05);
      this.nativePlacementRetryAt = game.currentTick + Math.trunc(multiplyChopped(delay, 60 * GameSpeed.BASE_TICKS_PER_SECOND));
      return;
    }
    this.nativePlacementRetryAt = 0;
    if (result === NativeFactoryExit.Placed) building.owner.addUnitsBuilt(item.rules, 1);
    const released = production.releaseNativeFactoryJob?.(factoryId);
    if (result === NativeFactoryExit.Failed && released?.creditsSpent) building.owner.refundProductionCredits(released.creditsSpent);
  }

  private exitNativeOutput(building: FactoryBuilding, item: FactoryQueueItem, game: FactoryGame, production: FactoryProduction): NativeFactoryExit {
    const unloading = this.status === FactoryStatus.Delivering;
    if (unloading && this.type === FactoryType.InfantryType) return NativeFactoryExit.TryLater;

    const type = item.rules.type;
    if (type === ObjectType.Vehicle || type === ObjectType.Infantry || type === ObjectType.Aircraft) {
      production.clearNativeMobileChoice?.(type);
    }
    if (unloading && this.type === FactoryType.UnitType) {
      // Exit_Object 0x444492 lends the original holder to the first same
      // BuildingType in Guard with no holder of its own.
      for (const candidate of building.owner.buildings) {
        const receiver = candidate.factoryTrait;
        if (candidate === building || candidate.name !== building.name || !candidate.isSpawned || candidate.isDestroyed ||
          candidate.buildStatus !== BuildStatus.Ready || candidate.warpedOutTrait.isActive() ||
          receiver?.status !== FactoryStatus.Idle || candidate.id === undefined || production.getNativeFactoryJob?.(candidate.id)) continue;
        if (receiver.produceGroundUnitAt(candidate, item, game)) return NativeFactoryExit.Placed;
      }
      return NativeFactoryExit.TryLater;
    }
    if (this.exitOutput(building, item, game, false)) return NativeFactoryExit.Placed;
    return this.usesWarFactoryLane(building, item.rules) ? NativeFactoryExit.TryLater : NativeFactoryExit.Failed;
  }

  private exitOutput(building: FactoryBuilding, item: FactoryQueueItem, game: FactoryGame, useSharedDocks: boolean): boolean {
    const FactoryType = getFactoryType();
    if (this.type === FactoryType.AircraftType) {
      if (this.produceAircraftAt(building, item, game)) return true;
      return useSharedDocks && [...building.owner.buildings].some((candidate) =>
        candidate !== building && candidate.factoryTrait?.type === FactoryType.AircraftType && candidate.helipadTrait &&
        this.produceAircraftAt(candidate, item, game));
    }
    if (this.type === FactoryType.NavalUnitType) return this.produceNavalUnitAt(building, item, game);

    if (!this.produceGroundUnitAt(building, item, game)) return false;
    if (!this.isCloningVats && this.type === FactoryType.InfantryType) {
      for (const cloningVat of building.owner.buildings) {
        if (cloningVat.rules.cloning && cloningVat.factoryTrait?.status === FactoryStatus.Idle) {
          cloningVat.factoryTrait.produceGroundUnitAt(cloningVat, item, game);
        }
      }
    }
    return true;
  }

  private produceNavalUnitAt(factory: FactoryBuilding, item: FactoryQueueItem, game: FactoryGame): boolean {
    if (item.rules.speedType === undefined) return false;
    const dock = factory.traits.find(DockTrait);
    const requestUnload = !dock || dock.getAvailableDockCount() === dock.getAllDockTiles().length;
    // 0x444175 queues the yard's Unload before testing any ship exit cell.
    if (requestUnload) this.status = FactoryStatus.Delivering;
    const tile = this.findNavalExitCell(factory, item.rules.speedType, game);
    if (!tile) return false;
    const unit = game.createUnitForPlayer(item.rules, factory.owner);
    if (item.rules.trainable && factory.owner.canProduceVeteran(unit.rules)) {
      unit.veteranTrait?.setVeteranLevel(VeteranLevel.Veteran);
    }
    unit.direction = 270; // Naval Unit unlimbo receives facing 0x40.
    game.spawnObject(unit, tile);
    const rally = factory.rallyTrait.getRallyPoint();
    if (rally && rally !== tile) unit.unitOrderTrait.addTaskNext(createMoveTask(game, rally));
    if (requestUnload) this.deliveringUnit = unit;
    game.traits.filter(NotifyProduceUnit).forEach(trait => trait[NotifyProduceUnit.onProduce](unit, game));
    game.events.dispatch(new FactoryProduceUnitEvent(unit));
    return true;
  }

  private findNavalExitCell(factory: FactoryBuilding, speed: SpeedType, game: FactoryGame): FactoryTile | undefined {
    const { map } = game;
    const rally = factory.rallyTrait.getRallyPoint();
    if (rally) {
      const [dx, dy] = navalRallyStep(rally.rx - factory.tile.rx, rally.ry - factory.tile.ry);
      let tile: FactoryTile | undefined = factory.centerTile;
      while (tile) {
        const building = map.getObjectsOnTile(tile).find(object => object.isBuilding());
        if (!building || building.id !== factory.id) break;
        tile = map.tiles.getByMapCoords(tile.rx + dx, tile.ry + dy);
      }
      if (tile?.landType === LandType.Water && map.mapBounds.isWithinBounds(tile) &&
        !map.getObjectsOnTile(tile).some(object => object.isTechno() && !object.onBridge && object.zone !== ZoneType.Air)) {
        return map.terrain.getPassableSpeed(tile, speed, false, false) > 0 &&
          !this.hasNavalExitOccupation(tile, map, false) ? tile : undefined;
      }
    }

    const { width, height } = map.mapBounds.getFullSize();
    const cellAt = (rx: number, ry: number) => map.tiles.getByMapCoords(rx, ry);
    const bridgeFacts = new Map<FactoryTile, { height?: number; forward: boolean }>();
    const bridgeAt = (tile: FactoryTile) => {
      if (!bridgeFacts.has(tile)) bridgeFacts.set(tile, readNearbyCellBridge(tile, cellAt, candidate => map.getObjectsOnTile(candidate)));
      return bridgeFacts.get(tile)!;
    };
    // Exit_Object 0x4443DC requests single-cell, untargeted FNPC. Its
    // CellClass passability still includes the marked layer's occupation.
    const tile = findNearbyPassableCell(factory.centerTile, game.currentTick, {
      cellAt,
      radiusCap: (width + height) / 2,
      hasBridgeForwardSide: candidate => bridgeAt(candidate).forward,
      bridgeHeight: candidate => bridgeAt(candidate).height,
      admits: candidate => {
        if (!map.mapBounds.isWithinBounds(candidate) || candidate.landType === LandType.Wall) return false;
        const deck = bridgeAt(candidate).height !== undefined;
        return (deck || game.rules.getLandRules(candidate.landType).getSpeedModifier(speed) > 0) &&
          !this.hasNavalExitOccupation(candidate, map, deck);
      },
    });
    // UnitClass::Unlimbo admits the actual ground-layer Float cell underneath
    // any deck selected by the search. A rejected mark is a failed delivery.
    return tile && map.terrain.getPassableSpeed(tile, speed, false, false) > 0 &&
      !this.hasNavalExitOccupation(tile, map, false) ? tile : undefined;
  }

  private hasNavalExitOccupation(tile: FactoryTile, map: FactoryMap, deck: boolean): boolean {
    return map.getObjectsOnTile(tile).some(object => object.isTechno()
      ? object.zone !== ZoneType.Air && !!object.onBridge === deck
      : !deck && object.isTerrain());
  }

  unitIsInsideFactory(unit: FactoryUnit, factory: FactoryBuilding, game: FactoryGame): boolean {
    return game.map.tileOccupation.isTileOccupiedBy(unit.tile, factory) && unit.zone !== ZoneType.Air &&
      !this.isWarFactoryApronTile(factory, unit.tile);
  }
  unitHasClearedFactory(unit: FactoryUnit, factory: FactoryBuilding, game: FactoryGame): boolean {
    if (this.deliveryRally?.lane) {
      const task = unit.unitOrderTrait.getCurrentTask();
      if (task instanceof ExitFactoryTask && task.factory === factory && task.isInFactoryExitLane()) return false;
    }
    return (
      !game.map.tileOccupation.isTileOccupiedBy(unit.tile, factory) ||
      (!!this.deliveryRally?.lane && this.isWarFactoryApronTile(factory, unit.tile)) ||
      (unit.rules.consideredAircraft && unit.position.tileElevation >= factory.art.height)
    );
  }

  private isWarFactoryApronTile(factory: FactoryBuilding, tile: FactoryTile): boolean {
    return this.type === getFactoryType().UnitType && hasWarFactoryApron(factory.rules) &&
      tile.rx === factory.tile.rx + factory.getFoundation().width - 1;
  }
  private usesWarFactoryLane(factory: FactoryBuilding, rules: FactoryQueueRules): boolean {
    return this.type === getFactoryType().UnitType && !!factory.rules.weaponsFactory && !rules.consideredAircraft;
  }

  private computeWarFactoryLane(factory: FactoryBuilding, spawn: FactoryTile, map: FactoryMap): FactoryTile[] | undefined {
    const width = factory.getFoundation().width;
    if (!map.tileOccupation.isTileOccupiedBy(spawn, factory)) return [spawn];
    const lane = [spawn];
    const end = factory.tile.rx + width - Number(hasWarFactoryApron(factory.rules));
    for (let rx = spawn.rx + 1; rx <= end; rx++) {
      const tile = map.tiles.getByMapCoords(rx, spawn.ry);
      if (!tile || Math.abs(tile.z - lane[lane.length - 1].z) > 1) return;
      lane.push(tile);
    }
    return lane;
  }

  getWarFactoryDoorTile(factory: FactoryBuilding, map: FactoryMap): FactoryTile | undefined {
    const { rx, ry } = this.computeWarFactoryExitCoords(factory);
    const spawn = map.tiles.getByMapCoords(Math.floor(rx), Math.floor(ry));
    if (!spawn || !map.tileOccupation.isTileOccupiedBy(spawn, factory)) return;
    return this.computeWarFactoryLane(factory, spawn, map)?.at(-1);
  }

  private getLaneBlockers(game: FactoryGame, tile: FactoryTile, product?: FactoryUnit): FactoryUnit[] {
    return game.map.tileOccupation.getObjectsOnTileByLayer(tile, LayerType.Ground).filter(unit =>
      unit !== product && unit.isUnit() && unit.isSpawned && !unit.isDestroyed &&
      ((unit.tile === tile && !unit.onBridge) ||
        unit.moveTrait.reservedPathNodes.some(node => node.tile === tile && !node.onBridge)));
  }

  private prepareWarFactoryLane(
    factory: FactoryBuilding, game: FactoryGame, lane: readonly FactoryTile[], speed: SpeedType,
    from = 0, product?: FactoryUnit,
  ): boolean {
    let clear = true;
    for (let index = lane.length - 1; index >= from; index--) {
      const tile = lane[index];
      if (!game.map.terrain.getPassableSpeed(tile, speed, false, false, [factory])) clear = false;
      for (const object of game.map.getObjectsOnTile(tile)) {
        if (object.gateTrait && !object.gateTrait.isPassable()) {
          if (object.owner === factory.owner) object.gateTrait.requestOpen(game.currentTick);
          clear = false;
        }
      }
      for (const blocker of this.getLaneBlockers(game, tile, product)) {
        clear = false;
        if (blocker.tile === tile && !blocker.onBridge && blocker.owner === factory.owner &&
          blocker.unitOrderTrait.isIdle() && !blocker.moveTrait.isDisabled() &&
          (game.currentTick + (factory.id ?? 0)) % 6 === 0) {
          this.tryYieldWarFactoryLane(factory, game, lane, index, blocker);
        }
      }
    }
    return clear;
  }

  private tryYieldWarFactoryLane(
    factory: FactoryBuilding, game: FactoryGame, lane: readonly FactoryTile[], index: number, blocker: FactoryUnit,
  ): void {
    const door = lane[lane.length - 1];
    const inside = index < lane.length - 1;
    const { speedType } = blocker.rules;
    const infantry = blocker.isInfantry();
    const terrain = game.map.terrain;
    // A vehicle already on an interior cell (e.g. placed by a scenario) can
    // leave on the same lane. Keep it in place if any downstream cell is busy.
    if (inside && lane.slice(index + 1).some(tile =>
      !terrain.getPassableSpeed(tile, speedType, infantry, false, [factory]) ||
      this.getLaneBlockers(game, tile, blocker).length)) return;
    for (const [dx, dy] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) {
      const target = game.map.tiles.getByMapCoords(door.rx + dx, door.ry + dy);
      if (!target || lane.includes(target) || Math.abs(target.z - door.z) > 1 ||
        target.onBridgeLandType || !terrain.getPassableSpeed(target, speedType, infantry, false) ||
        this.getLaneBlockers(game, target, blocker).length ||
        game.map.getObjectsOnTile(target).some(object => object.gateTrait && !object.gateTrait.isPassable())) continue;
      if (inside) {
        blocker.unitOrderTrait.addTask(new MoveTask(game, door, false, {
          strictCloseEnough: true,
          closeEnoughTiles: 0,
          factoryExitLane: { tiles: lane, factory },
        }));
      }
      blocker.unitOrderTrait.addTask(new MoveTask(game, target, false, {
        strictCloseEnough: true,
        closeEnoughTiles: 0,
      }));
      return;
    }
  }

  produceGroundUnitAt(factory: FactoryBuilding, item: FactoryQueueItem, game: FactoryGame): boolean {
    const hasLane = this.usesWarFactoryLane(factory, item.rules);
    const exitCoords = this.type !== getFactoryType().NavalUnitType ? this.computeExitCoords(factory, this.type) : undefined;
    const exitTile = exitCoords && game.map.tiles.getByMapCoords(Math.floor(exitCoords.rx), Math.floor(exitCoords.ry));
    let lane: readonly FactoryTile[] | undefined;
    if (hasLane) {
      if (!exitTile || item.rules.speedType === undefined) return false;
      lane = this.computeWarFactoryLane(factory, exitTile, game.map);
      if (!lane || !this.prepareWarFactoryLane(factory, game, lane, item.rules.speedType)) return false;
    }
    const unit = game.createUnitForPlayer(item.rules, factory.owner);
    (item.rules.trainable &&
      factory.owner.canProduceVeteran(unit.rules) &&
      unit.veteranTrait?.setVeteranLevel(VeteranLevel.Veteran),
      unit.isInfantry() && (unit.position.subCell = Infantry.SUB_CELLS[0]));
    let rallyPoint = this.computeInternalRallyPoint(factory, this.type, factory.rallyTrait.getRallyPoint(), game.map);
    this.type !== getFactoryType().UnitType && (rallyPoint = factory.rallyTrait.findRallyPointforUnit(unit, rallyPoint, game.map, !1, factory.tile.z));
    const spawnTile = exitCoords ? exitTile! : rallyPoint;
    if (lane && exitCoords && factory.rules.exitCoord) {
      unit.position.setTileOffset({
        x: (exitCoords.rx - spawnTile.rx) * Coords.LEPTONS_PER_TILE,
        y: (exitCoords.ry - spawnTile.ry) * Coords.LEPTONS_PER_TILE,
      });
      if (factory.rules.exitCoord.z) unit.position.tileElevation = factory.rules.exitCoord.z / (Coords.LEPTONS_PER_TILE / 2);
    }
    if (unit.rules.consideredAircraft) rallyPoint = spawnTile;
    let rallyNode: FactoryRallyNode | undefined;
    if (factory.rallyTrait.getRallyPoint() !== rallyPoint && (rallyNode = factory.rallyTrait.findRallyNodeForUnit(unit, game.map)), unit.isInfantry()) {
      const occupiedSubCells = game.map.tileOccupation
        .getObjectsOnTileByLayer(rallyNode?.tile ?? rallyPoint, unit.rules.consideredAircraft ? LayerType.Air : LayerType.Ground)
        .filter((candidate) => candidate.isInfantry() && candidate.moveTrait.moveState !== getMoveState().Moving)
        .map((candidate) => candidate.position.subCell);
      unit.position.subCell = Infantry.SUB_CELLS.find((subCell) => !occupiedSubCells.includes(subCell)) ?? Infantry.SUB_CELLS[0];
    }
    const deliveryControlRevision = unit.unitOrderTrait.controlRevision;
    const exitFactory = (): void => {
      const currentRally = unit.unitOrderTrait.controlRevision === deliveryControlRevision ? rallyNode : undefined;
      if (unit.rules.consideredAircraft) {
        const target = currentRally ?? {
          tile: rallyPoint,
          onBridge: void 0,
        };
        unit.unitOrderTrait.addTaskNext(createMoveTask(game, target.tile));
      } else {
        let exitTarget = lane?.[lane.length - 1] ?? rallyPoint;
        if (!lane && this.type === getFactoryType().UnitType) {
          const outside = this.computeWarFactoryDefaultRallyCoords(factory);
          exitTarget = game.map.tiles.getByMapCoords(outside.rx, outside.ry) ?? rallyPoint;
        }
        this.deliveryRally = { rallyPoint: exitTarget, rallyNode: currentRally, controlRevision: deliveryControlRevision, lane };
        this.exitRetryTicks = 90;
        unit.unitOrderTrait.addTaskNext(createExitFactoryTask(game, factory, exitTarget, currentRally, lane));
      }
    };
    ((unit.direction = 270),
      game.spawnObject(unit, spawnTile),
      game.traits.filter(NotifyProduceUnit).forEach((trait) => {
        trait[NotifyProduceUnit.onProduce](unit, game);
      }),
      game.events.dispatch(new FactoryProduceUnitEvent(unit)),
      factory.rules.deployTime
        ? unit.unitOrderTrait.addTask(
            new TaskGroup<FactoryUnit>(
              new WaitMinutesTask(factory.rules.deployTime) as Task<FactoryUnit>,
              new CallbackTask<FactoryUnit>(() => {
                factory.isSpawned && factory.buildStatus !== getBuildStatus().BuildDown && exitFactory();
              }),
            ).setCancellable(!1),
          )
        : exitFactory(),
      (this.status = FactoryStatus.Delivering),
      (this.deliveringUnit = unit));
    if (this.type === getFactoryType().InfantryType) {
      game.scenarioTeamRuntime?.queueInfantryFactoryPost(unit, !this.isCloningVats);
    }
    return true;
  }
  produceAircraftAt(factory: FactoryBuilding, item: FactoryQueueItem, game: FactoryGame): boolean {
    const dockTrait = factory.traits.find(DockTrait);
    if (!dockTrait) return !1;
    const dockNumber = dockTrait.getFirstAvailableDockNumber();
    if (void 0 === dockNumber) return !1;
    const unit = game.createUnitForPlayer(item.rules, factory.owner);
    item.rules.trainable &&
      factory.owner.canProduceVeteran(unit.rules) &&
      unit.veteranTrait?.setVeteranLevel(VeteranLevel.Veteran);
    const dockOffset = dockTrait.getDockOffset(dockNumber);
    return (
      unit.position.moveToLeptons(factory.position.getMapPosition()),
      unit.position.moveByLeptons3(dockOffset),
      game.spawnObject(unit, unit.position.tile),
      dockTrait.dockUnitAt(unit, dockNumber),
      unit.isAircraft() && unit.airportBoundTrait && (unit.airportBoundTrait.preferredAirport = factory),
      game.traits.filter(NotifyProduceUnit).forEach((trait) => {
        trait[NotifyProduceUnit.onProduce](unit, game);
      }),
      game.events.dispatch(new FactoryProduceUnitEvent(unit)),
      !0
    );
  }
  computeExitCoords(factory: FactoryBuilding, type: number): { rx: number; ry: number } {
    const FactoryType = getFactoryType();
    if (type === FactoryType.InfantryType) return this.computeBarracksDefaultExitCoords(factory);
    if (type === FactoryType.UnitType) return this.computeWarFactoryExitCoords(factory);
    throw new Error('Unsupported factory type ' + FactoryType[type]);
  }
  computeInternalRallyPoint(factory: FactoryBuilding, type: number, rallyPoint: FactoryTile | undefined, map: FactoryMap): FactoryTile {
    let coordinates: { rx: number; ry: number } | undefined;
    let result: FactoryTile | undefined;
    if (type === getFactoryType().NavalUnitType) result = this.computeNavalInternalRallyPoint(factory, rallyPoint, map);
    else {
      if (type === getFactoryType().InfantryType) coordinates = this.computeBarracksInternalRallyCoords(factory);
      else {
        if (type !== getFactoryType().UnitType) throw new Error('Unsupported factory type ' + getFactoryType()[type]);
        coordinates = this.computeWarFactoryInternalRallyCoords(factory);
      }
      result = map.tiles.getByMapCoords(coordinates.rx, coordinates.ry);
    }
    return result ?? this.findTileAdjacentToBuilding(factory, map)!;
  }
  computeDefaultRallyPoint(factory: FactoryBuilding, type: number, map: FactoryMap): FactoryTile {
    let coordinates: { rx: number; ry: number } | undefined;
    let result: FactoryTile | undefined;
    if (type === getFactoryType().NavalUnitType) result = this.computeNavalDefaultRallyPoint(factory, map);
    else {
      if (type === getFactoryType().InfantryType) coordinates = this.computeBarracksInternalRallyCoords(factory);
      else {
        if (type !== getFactoryType().UnitType) throw new Error('Unsupported factory type ' + getFactoryType()[type]);
        coordinates = this.computeWarFactoryDefaultRallyCoords(factory);
      }
      result = map.tiles.getByMapCoords(coordinates.rx, coordinates.ry);
    }
    return result ?? this.findTileAdjacentToBuilding(factory, map)!;
  }
  findTileAdjacentToBuilding(factory: FactoryBuilding, map: FactoryMap): FactoryTile | undefined {
    return new RadialTileFinder(map.tiles, map.mapBounds, factory.tile, factory.getFoundation(), 1, 1, () => !0).getNextTile();
  }
  computeBarracksDefaultExitCoords(factory: FactoryBuilding): { rx: number; ry: number } {
    const foundation = factory.getFoundation();
    let rx: number;
    let ry: number;
    return (
      foundation.width <= 2 || foundation.height <= 2
        ? ((rx = foundation.width - 1), (ry = foundation.height - 1), factory.rules.gdiBarracks && 2 < foundation.width && (rx = Math.floor(foundation.width / 2)))
        : ((rx = 0), (ry = foundation.height - 1)),
      {
        rx: factory.tile.rx + rx,
        ry: factory.tile.ry + ry,
      }
    );
  }
  computeBarracksInternalRallyCoords(factory: FactoryBuilding): { rx: number; ry: number } {
    const foundation = factory.getFoundation();
    let { rx, ry } = this.computeBarracksDefaultExitCoords(factory);
    return (
      !(foundation.width <= 2 || foundation.height <= 2) || factory.rules.gdiBarracks
        ? (ry += 1)
        : factory.rules.nodBarracks && ((rx += foundation.width <= 2 ? 1 : 0), (ry += foundation.height <= 2 ? 1 : 0)),
      {
        rx,
        ry,
      }
    );
  }
  computeWarFactoryExitCoords(factory: FactoryBuilding): { rx: number; ry: number } {
    const offset = factory.rules?.exitCoord;
    if (offset) {
      return {
        rx: factory.tile.rx + 0.5 + offset.x / Coords.LEPTONS_PER_TILE,
        ry: factory.tile.ry + 0.5 + offset.y / Coords.LEPTONS_PER_TILE,
      };
    }
    const foundation = factory.getFoundation();
    return {
      rx: factory.tile.rx + Math.floor(foundation.width / 2),
      ry: factory.tile.ry + Math.floor(foundation.height / 2),
    };
  }
  computeWarFactoryInternalRallyCoords(factory: FactoryBuilding): { rx: number; ry: number } {
    const foundation = factory.getFoundation();
    return {
      rx: factory.tile.rx + foundation.width - 1,
      ry: factory.tile.ry + Math.floor(foundation.height / 2),
    };
  }
  computeWarFactoryDefaultRallyCoords(factory: FactoryBuilding): { rx: number; ry: number } {
    const foundation = factory.getFoundation();
    return {
      rx: factory.tile.rx + foundation.width,
      ry: factory.tile.ry + Math.floor(foundation.height / 2),
    };
  }
  computeNavalDefaultRallyPoint(factory: FactoryBuilding, map: FactoryMap): FactoryTile | undefined {
    const finder = new CardinalTileFinder(
      map.tiles,
      map.mapBounds,
      factory.centerTile,
      5,
      5,
      (tile) =>
        tile.terrainType === TerrainType.Water &&
        !map.getObjectsOnTile(tile).find((object) => object.isBuilding() || (object.isOverlay() && object.isBridge())),
    );
    return (
      (finder.diagonal = !1),
      finder.getNextTile() ?? map.tiles.getByMapCoords(factory.tile.rx + factory.getFoundation().width, factory.tile.ry + factory.getFoundation().height)
    );
  }
  computeNavalInternalRallyPoint(factory: FactoryBuilding, rallyPoint: FactoryTile | undefined, map: FactoryMap): FactoryTile | undefined {
    const offset = new Vector2(rallyPoint!.rx, rallyPoint!.ry).sub(new Vector2(factory.centerTile.rx, factory.centerTile.ry));
    return map.tiles.getByMapCoords(
      factory.centerTile.rx + Math.sign(offset.x) * (Math.floor(factory.getFoundation().width / 2) + 1),
      factory.centerTile.ry + Math.sign(offset.y) * (Math.floor(factory.getFoundation().height / 2) + 1),
    );
  }
}
__export_FactoryTrait = R;
export { __export_FactoryTrait as FactoryTrait };
