import { NotifyTick } from './interface/NotifyTick';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifySell } from './interface/NotifySell';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { ObjectType } from '../../../engine/type/ObjectType';
import type { TiberiumType } from '../../../engine/type/TiberiumType';
import type { GameObjectLimboData } from '../../GameContracts';
import { TriggerSoundFxEvent } from '../../event/TriggerSoundFxEvent';
import { LandType } from '../../type/LandType';
import { BuildStatus } from '../BuildStatus';
import { CheerTask } from '../task/CheerTask';
import { MoveTask } from '../task/move/MoveTask';
import { CallbackTask } from '../task/system/CallbackTask';
import { WaitTicksTask } from '../task/system/WaitTicksTask';
import { DeployIntoTask } from '../task/morph/DeployIntoTask';
import { UndeployIntoTask } from '../task/morph/UndeployIntoTask';
import { TiberiumTrait } from './TiberiumTrait';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import { findNearbyPassableCell, readNearbyCellBridge, type NearbyCellBridgeObject } from '../../map/tileFinder/NativeNearbyCell';
import { nativeNoBridgeRecord } from '../../map/NativeMovementZones';
import { MovementZone } from '../../type/MovementZone';
import { SpeedType } from '../../type/SpeedType';
import { settleNativeOreSlot, type NativeOreWallet } from '../../ai/NativeSkirmishEconomy';

export interface SlaveMinerRules {
  enslaves: string | undefined;
  slavesNumber: number;
  slaveRegenRate: number;
  slaveReloadRate: number;
  deploysInto?: string;
  undeploysInto?: string;
  storage: number;
}

export interface SlaveMinerGeneral {
  slaveMinerShortScan: number;
  slaveMinerSlaveScan: number;
  slaveMinerLongScan: number;
  slaveMinerKickFrameDelay: number;
  slaveMinerScanCorrection: number;
  purifierBonus?: number;
  aiVirtualPurifiers?: readonly number[];
}

export interface SlaveMinerObject {
  name: string;
  rules: SlaveMinerRules;
  owner: NativeOreWallet & { isAi?: boolean; isNeutral?: boolean };
  tile: SlaveMinerTile;
  isDestroyed: boolean;
  buildStatus?: BuildStatus;
  isBuilding(): boolean;
  isVehicle(): boolean;
  getFoundation?(): { width: number; height: number };
  deployerTrait?: { isDeployed(): boolean };
  unitOrderTrait?: {
    hasTasks(): boolean;
    isIdle(): boolean;
    addTask(task: unknown): void;
    clearOrders?(): void;
    cancelAllTasks?(): void;
  };
  moveTrait?: {
    isIdle(): boolean;
  };
  locomotorLiftTrait?: { isLifted(): boolean };
  slaveMinerTrait?: SlaveMinerTrait;
}

export interface SlaveMinerTile {
  rx: number;
  ry: number;
  z: number;
  landType: LandType;
}

export interface SlaveMinerUnit {
  isDestroyed: boolean;
  isDisposed: boolean;
  isSpawned: boolean;
  name: string;
  rules: {
    storage: number;
    harvestRate: number;
    speedType: unknown;
    movementZone: MovementZone;
  };
  tile: SlaveMinerTile;
  position: { tile: SlaveMinerTile; tileElevation: number };
  onBridge: boolean;
  guardMode: boolean;
  limboData?: GameObjectLimboData;
  owner: SlaveMinerObject['owner'];
  unitOrderTrait: {
    hasTasks(): boolean;
    isIdle(): boolean;
    addTask(task: unknown): void;
    clearOrders?(): void;
    cancelAllTasks?(): void;
    resetForLocomotorOverride(): void;
  };
  moveTrait: {
    isIdle(): boolean;
    resetForLocomotorOverride(): void;
  };
  attackTrait?: { resetAttackMission(unit: SlaveMinerUnit): void };
  /** Cargo bails carried while harvesting for the master. */
  slaveCargo?: number;
  slaveBails?: Map<TiberiumType, number>;
  /** Drive Infantry Shovel sequence while digging. */
  slaveHarvesting?: boolean;
  /** Native SlaveOwner (+0x2DC): set while managed by a Slave Miner. */
  slaveOwner?: SlaveMinerObject | undefined;
}

export interface SlaveMinerGame {
  usesStockResourceEconomy?: boolean;
  scenarioTeamRuntime?: {
    releaseUnitForNewOwner(unit: SlaveMinerUnit): void;
    isNativeHouseFireSale?(owner: object): boolean;
  };
  rules: {
    hasObject(name: string, type: ObjectType): boolean;
    getObject(name: string, type: ObjectType): { name: string; type: ObjectType };
    general: SlaveMinerGeneral;
    audioVisual?: { slavesFreeSound?: string };
    getTiberium(type: unknown): { value: number };
  };
  art: {
    getObject(name: string, type: ObjectType.Building): {
      foundation: { width: number; height: number };
      foundationCenter: { x: number; y: number };
    };
  };
  createUnitForPlayer(rules: { name: string; type: ObjectType }, owner: unknown): SlaveMinerUnit;
  unspawnObject(object: unknown): void;
  limboObject(unit: SlaveMinerUnit, data: GameObjectLimboData): void;
  unlimboObject(unit: SlaveMinerUnit, tile: SlaveMinerTile): void;
  changeObjectOwner(unit: SlaveMinerUnit, owner: SlaveMinerObject['owner']): void;
  destroyObject(unit: SlaveMinerUnit, attacker: SlaveMinerAttacker | undefined, silent?: boolean): void;
  getCivilianPlayer(): SlaveMinerObject['owner'] | undefined;
  events: { dispatch(event: InstanceType<typeof TriggerSoundFxEvent<SlaveMinerTile>>): void };
  getConstructionWorker(owner: unknown): {
    canPlaceAt(
      name: string,
      tile: SlaveMinerTile,
      options: { ignoreAdjacent?: boolean; ignoreObjects?: unknown[]; normalizedTile?: boolean },
    ): boolean;
  };
  map: {
    tiles: {
      getByMapCoords(rx: number, ry: number): SlaveMinerTile | undefined;
    };
    mapBounds: {
      isWithinBounds(tile: SlaveMinerTile): boolean;
      getFullSize(): { width: number; height: number };
    };
    getMapNativeMovementZones(): {
      getZoneId(tile: SlaveMinerTile, zone: MovementZone, checkBridge: boolean): number | undefined;
    };
    tileOccupation: { getBridgeOnTile(tile: SlaveMinerTile): unknown };
    getObjectsOnTile(tile: SlaveMinerTile): Array<{
      isOverlay?(): boolean;
      isTiberium?(): boolean;
      traits: { get(type: typeof TiberiumTrait): InstanceType<typeof TiberiumTrait> };
      value?: number;
    }>;
    terrain: {
      getPassableSpeed(
        tile: SlaveMinerTile,
        speedType: unknown,
        infantry: boolean,
        onBridge: boolean,
        ignoredBlockers?: unknown[],
        ignoreObjects?: boolean,
      ): number;
      getIslandIdMap(
        speedType: unknown,
        infantry: boolean,
      ): { get(tile: SlaveMinerTile, onBridge: boolean): unknown };
      findObstacles(
        node: { tile: SlaveMinerTile; onBridge: undefined },
        unit: SlaveMinerUnit,
      ): unknown[];
    };
  };
  currentTick: number;
}

interface SlaveMinerAttacker {
  obj?: { owner: SlaveMinerObject['owner'] };
  player: SlaveMinerObject['owner'];
}

enum SlaveNodeState {
  Idle = 0,
  MovingToOre = 1,
  Harvesting = 2,
  Returning = 3,
  Reloading = 4,
}

interface SlaveNode {
  unit: SlaveMinerUnit;
  state: SlaveNodeState;
  reloadCooldown: number;
  /** Last follow destination issued while master is a moving vehicle. */
  followTile?: SlaveMinerTile;
}

function isOreOverlay(object: {
  isOverlay?(): boolean;
  isTiberium?(): boolean;
}): boolean {
  return object.isOverlay?.() === true && object.isTiberium?.() === true;
}

/**
 * YR Slave Miner manager: spawn/regen slaves while the master is a deployed
 * refinery (building), drive their harvest→deposit cycle, and send an
 * undeployed SMIN vehicle to find ore and DeployInto.
 */
export class SlaveMinerTrait {
  slaves: SlaveMinerUnit[];
  /** Ore value waiting to convert into credits (PipScale=Tiberium fill). */
  storedOre: number;
  private nodes: SlaveNode[];
  private regenerationFrames: number[];
  private kickCooldown: number;
  /**
   * Recomp PackingUp→Scanning: after undeploy/relocate, immediately long-scan
   * hunt. Does not wait for crew to board; slaves follow the moving master.
   */
  private pendingScanHunt: boolean;
  private initialized: boolean;
  private selling: boolean;

  constructor() {
    this.slaves = [];
    this.storedOre = 0;
    this.nodes = [];
    this.regenerationFrames = [];
    this.kickCooldown = 0;
    this.pendingScanHunt = false;
    this.initialized = false;
    this.selling = false;
  }

  beginHuntAfterFactory(): void {
    this.beginScanHunt();
  }

  beginScanHunt(): void {
    if (this.pendingScanHunt) return;
    this.kickCooldown = 0;
    this.pendingScanHunt = true;
  }

  /** Morph hand-off: keep living slaves under the replacement master. */
  transferFrom(other: SlaveMinerTrait, newMaster?: SlaveMinerObject): void {
    this.slaves = other.slaves;
    this.nodes = other.nodes;
    this.storedOre = other.storedOre;
    this.regenerationFrames = other.regenerationFrames;
    this.initialized = other.initialized;
    // Undeploy into vehicle with crew still outside → PackingUp recalls + Scanning.
    this.pendingScanHunt = this.slaves.some(slave => slave.isSpawned && !slave.isDestroyed) || other.pendingScanHunt;
    if (newMaster) {
      for (const node of this.nodes) {
        if (node.unit.isDestroyed) continue;
        node.unit.slaveOwner = newMaster;
        node.followTile = undefined;
        if (!newMaster.isBuilding() || !node.unit.isSpawned) continue;
        node.unit.unitOrderTrait.clearOrders?.();
        node.unit.unitOrderTrait.cancelAllTasks?.();
        node.unit.slaveHarvesting = false;
        node.state = SlaveNodeState.Idle;
      }
    }
    other.slaves = [];
    other.nodes = [];
    other.storedOre = 0;
    other.regenerationFrames = [];
    other.initialized = false;
    other.pendingScanHunt = false;
  }

  [NotifyTick.onTick](object: SlaveMinerObject, game: SlaveMinerGame): void {
    if (object.isDestroyed || this.selling || object.locomotorLiftTrait?.isLifted()) return;
    const slaveType = object.rules.enslaves;
    if (!slaveType || object.rules.slavesNumber <= 0 || !game.rules.hasObject(slaveType, ObjectType.Infantry)) return;
    this.pruneDead(object, game);
    this.ensureSlaves(object, game, slaveType);

    // Undeployed vehicle: recomp PackingUp resets crew to follow, then
    // Scanning hunts immediately — miner does not wait for boarding.
    if (object.isVehicle() && object.rules.deploysInto) {
      this.tickVehicleCrewFollow(object, game);
      this.tickVehicleHunt(object, game);
      return;
    }

    if (object.deployerTrait && !object.deployerTrait.isDeployed()) return;
    if (object.isBuilding() && object.buildStatus !== BuildStatus.Ready) return;

    // SlaveManager Working advances the crew independently of the turret's
    // attack mission. PackBuilding switches the master to BuildDown above.
    if (this.tickBuildingRelocate(object, game)) return;
    this.tickSlaveNodes(object, game);
  }

  [NotifyDestroy.onDestroy](object: SlaveMinerObject, game: SlaveMinerGame, attacker?: SlaveMinerAttacker): void {
    this.freeSlaves(object, game, attacker);
  }

  [NotifySell.onSell](): void {
    this.selling = true;
  }

  [NotifyUnspawn.onUnspawn](object: SlaveMinerObject, game: SlaveMinerGame): void {
    // Normal sale ends in UnInit without a killer. Morphs unspawn the old
    // master too, but they hand the manager to the replacement.
    if (this.selling) this.freeSlaves(object, game);
  }

  private pruneDead(object: SlaveMinerObject, game: SlaveMinerGame): void {
    this.nodes = this.nodes.filter(({ unit }) => {
      if (!unit.isDestroyed && !unit.isDisposed) return true;
      unit.slaveOwner = undefined;
      this.regenerationFrames.push(game.currentTick + Math.max(0, object.rules.slaveRegenRate));
      return false;
    });
    this.slaves = this.slaves.filter(slave => !slave.isDestroyed && !slave.isDisposed);
  }

  /** SlaveManagerClass::FreeSlaves: last node first, inside dies, outside changes House. */
  private freeSlaves(master: SlaveMinerObject, game: SlaveMinerGame, attacker?: SlaveMinerAttacker): void {
    const crew = this.slaves;
    this.slaves = [];
    this.nodes = [];
    this.regenerationFrames = [];
    const freedOwner = attacker?.obj?.owner ?? attacker?.player ?? game.getCivilianPlayer();
    let firstFreed: SlaveMinerUnit | undefined;
    for (let index = crew.length - 1; index >= 0; index--) {
      const slave = crew[index];
      if (slave.slaveOwner !== master) continue;
      slave.slaveOwner = undefined;
      slave.slaveHarvesting = false;
      if (slave.isDestroyed || slave.isDisposed) continue;
      if (!slave.isSpawned || !freedOwner) {
        game.destroyObject(slave, attacker, !slave.isSpawned);
        continue;
      }
      // FreeSlaves replaces even a queued House Hunt with Guard. Retire the
      // old team's callbacks and the live order before notifying the new owner.
      game.scenarioTeamRuntime?.releaseUnitForNewOwner(slave);
      slave.unitOrderTrait.resetForLocomotorOverride();
      slave.moveTrait.resetForLocomotorOverride();
      slave.attackTrait?.resetAttackMission(slave);
      if (slave.owner !== freedOwner) game.changeObjectOwner(slave, freedOwner);
      if (slave.isDestroyed || !slave.isSpawned) continue;
      slave.guardMode = false;
      slave.unitOrderTrait.addTask(new CheerTask());
      firstFreed ??= slave;
    }
    const sound = game.rules.audioVisual?.slavesFreeSound;
    if (firstFreed && sound) game.events.dispatch(new TriggerSoundFxEvent(sound, firstFreed.tile));
  }

  /**
   * Recomp PackingUp + Returning while master is a vehicle: interrupt harvest,
   * walk toward the master's current drop cell, re-issue when the master
   * drifts, limbo on arrival. Never blocks the vehicle's Scanning hunt.
   */
  private tickVehicleCrewFollow(master: SlaveMinerObject, game: SlaveMinerGame): void {
    // ApproachTargetResetMultiplier-style retarget when master pulls away.
    const driftLimit = 5;
    for (const node of this.nodes) {
      const slave = node.unit;
      if (!slave.isSpawned || slave.isDestroyed) continue;
      if (this.isNearMaster(master, slave, game)) {
        slave.unitOrderTrait.clearOrders?.();
        slave.unitOrderTrait.cancelAllTasks?.();
        // Finish the cancelled movement before putting the same object away.
        if (slave.unitOrderTrait.hasTasks()) continue;
        this.paySlaveCargo(slave, master, game);
        this.shelveSlave(node, game, 0);
        continue;
      }
      const follow = master.tile;
      const issued = node.followTile;
      const drifted =
        !!issued && this.cellDistance(issued, follow) > driftLimit;
      const needRetarget =
        node.state !== SlaveNodeState.Returning ||
        !slave.unitOrderTrait.hasTasks() ||
        drifted;
      if (!needRetarget) continue;
      slave.unitOrderTrait.clearOrders?.();
      slave.unitOrderTrait.cancelAllTasks?.();
      node.state = SlaveNodeState.Returning;
      slave.slaveHarvesting = false;
      node.followTile = follow;
      // Queue follow after in-flight cancel; TaskRunner finishes Cancelling first.
      slave.unitOrderTrait.addTask(
        new MoveTask(game as never, follow, false, { closeEnoughTiles: 1 }),
      );
    }
  }

  private findSpawnTile(object: SlaveMinerObject, game: SlaveMinerGame, slave: SlaveMinerUnit): SlaveMinerTile | undefined {
    const speedType = slave.rules.speedType;
    const taken = new Set(
      this.slaves.filter((other) => other.isSpawned && !other.isDestroyed).map((other) => `${other.tile.rx},${other.tile.ry}`),
    );
    const isPassable = (tile: SlaveMinerTile): boolean =>
      !taken.has(`${tile.rx},${tile.ry}`) &&
      game.map.terrain.getPassableSpeed(tile, speedType, true, false) > 0 &&
      !game.map.terrain.findObstacles({ tile, onBridge: undefined }, slave).length;
    const foundation = object.getFoundation?.() ?? { width: 1, height: 1 };
    const finder = new RadialTileFinder(
      game.map.tiles as never,
      game.map.mapBounds as never,
      object.tile as never,
      foundation,
      1,
      3,
      isPassable as never,
    );
    return finder.getNextTile() as SlaveMinerTile | undefined;
  }

  private createSlave(object: SlaveMinerObject, game: SlaveMinerGame, slaveType: string): void {
    const rules = game.rules.getObject(slaveType, ObjectType.Infantry);
    const slave = game.createUnitForPlayer(rules, object.owner);
    slave.slaveCargo = 0;
    slave.slaveBails = new Map();
    slave.slaveOwner = object;
    slave.position.tile = object.tile;
    slave.limboData = { selected: false };
    this.slaves.push(slave);
    this.nodes.push({
      unit: slave,
      state: SlaveNodeState.Reloading,
      reloadCooldown: 0,
    });
  }

  private ensureSlaves(object: SlaveMinerObject, game: SlaveMinerGame, slaveType: string): void {
    if (!this.initialized) {
      this.initialized = true;
      for (let count = this.slaves.length; count < object.rules.slavesNumber; count++) {
        this.createSlave(object, game, slaveType);
      }
    }
    this.regenerationFrames = this.regenerationFrames.filter(frame => {
      if (game.currentTick < frame) return true;
      if (this.slaves.length < object.rules.slavesNumber) this.createSlave(object, game, slaveType);
      return false;
    });
  }

  /**
   * SlaveManagerClass::FindDeployCell 0x6B0300 searches a Track/Normal
   * footprint in the master's ground movement zone, ranking it toward the
   * ore seed. The height-equality gate is off. Ramps may join two elevations,
   * so a valid placement can be at a different elevation from the ore.
   */
  private findDeployCell(
    object: SlaveMinerObject,
    oreSeed: SlaveMinerTile,
    game: SlaveMinerGame,
    placeName: string,
  ): SlaveMinerTile | undefined {
    const map = game.map;
    const worker = game.getConstructionWorker(object.owner);
    const art = game.art.getObject(placeName, ObjectType.Building);
    const zoneGrid = map.getMapNativeMovementZones();
    const zone = zoneGrid.getZoneId(object.tile, MovementZone.Normal, false);
    const restrictZone = zone !== undefined && zone !== 0xffff && zone !== nativeNoBridgeRecord;
    const { width, height } = map.mapBounds.getFullSize();
    const cellAt = (rx: number, ry: number) => map.tiles.getByMapCoords(rx, ry);
    const bridgeFacts = new Map<SlaveMinerTile, ReturnType<typeof readNearbyCellBridge<SlaveMinerTile>>>();
    const bridgeAt = (tile: SlaveMinerTile) => {
      if (!bridgeFacts.has(tile)) bridgeFacts.set(tile, readNearbyCellBridge(
        tile, cellAt, candidate => map.getObjectsOnTile(candidate) as unknown as NearbyCellBridgeObject<SlaveMinerTile>[],
      ));
      return bridgeFacts.get(tile)!;
    };
    const anchor = findNearbyPassableCell(oreSeed, game.currentTick, {
      cellAt,
      target: oreSeed,
      radiusCap: (width + height) / 2,
      hasBridgeForwardSide: tile => bridgeAt(tile).forward,
      bridgeHeight: tile => bridgeAt(tile).height,
      admits: tile => map.mapBounds.isWithinBounds(tile) && worker.canPlaceAt(placeName, tile, {
        ignoreAdjacent: true, ignoreObjects: [object], normalizedTile: true,
      }),
      footprint: {
        ...art.foundation,
        admits: tile => !!tile &&
          (!restrictZone || zoneGrid.getZoneId(tile, MovementZone.Normal, false) === zone) &&
          !map.tileOccupation.getBridgeOnTile(tile) &&
          !map.getObjectsOnTile(tile).some(object => object.isOverlay?.()) &&
          map.terrain.getPassableSpeed(tile, SpeedType.Track, false, false, [], true) > 0,
      },
    });
    return anchor && cellAt(anchor.rx + art.foundationCenter.x, anchor.ry + art.foundationCenter.y);
  }

  private cellDistance(a: SlaveMinerTile, b: SlaveMinerTile): number {
    const dx = a.rx - b.rx;
    const dy = a.ry - b.ry;
    return Math.floor(Math.sqrt(dx * dx + dy * dy));
  }

  /**
   * Recomp Working-state relocate: no ore within SlaveMinerShortScan → if a
   * FindDeployCell nearer the long-scan field (by SlaveMinerScanCorrection)
   * exists, UndeployInto and let vehicle hunt redeploy.
   * @returns true when undeploy was queued (caller must skip DeploySlaves).
   */
  private tickBuildingRelocate(master: SlaveMinerObject, game: SlaveMinerGame): boolean {
    if (!master.isBuilding() || !master.rules.undeploysInto) return false;
    if (!master.unitOrderTrait?.isIdle()) return false;
    const probe = this.slaves.find((slave) => !slave.isDestroyed);
    if (!probe) return false;
    const general = game.rules.general;
    const shortOre = this.findOreTile(master.tile, game, general.slaveMinerShortScan, probe);
    if (shortOre) return false;
    const longOre = this.findOreTile(master.tile, game, general.slaveMinerLongScan, probe);
    if (!longOre) return false;
    const deployTile = this.findDeployCell(master, longOre, game, master.name);
    if (!deployTile) return false;
    const toSpot = this.cellDistance(deployTile, longOre);
    const toOwn = this.cellDistance(master.tile, longOre);
    const correction = general.slaveMinerScanCorrection ?? 3;
    if (correction + toSpot >= toOwn) return false;
    this.pendingScanHunt = true;
    master.unitOrderTrait!.addTask(new UndeployIntoTask(game as never));
    return true;
  }

  private tickVehicleHunt(object: SlaveMinerObject, game: SlaveMinerGame): void {
    if (!object.unitOrderTrait || game.scenarioTeamRuntime?.isNativeHouseFireSale?.(object.owner)) return;
    const general = game.rules.general;
    const scanHunt = this.pendingScanHunt;
    // An explicit destination may have been handed off with the manager.
    // Begin the field search as soon as the vehicle has no active order.
    if (!object.unitOrderTrait.isIdle()) return;
    if (!scanHunt && this.kickCooldown <= general.slaveMinerKickFrameDelay) {
      this.kickCooldown += 1;
      if (this.kickCooldown <= general.slaveMinerKickFrameDelay) return;
    }
    const onOre = object.tile.landType === LandType.Tiberium;
    // ShouldRecallSlaves (0x6B1020) admits non-human houses without a
    // nearby ore field. Human Guard still requires ore within the short scan.
    if (!scanHunt && !object.owner.isAi && !object.owner.isNeutral && !onOre &&
      !this.findOreTile(
        object.tile,
        game,
        general.slaveMinerShortScan,
        object as unknown as SlaveMinerUnit,
      )) return;
    const oreTile =
      (onOre ? object.tile : undefined) ??
      this.findOreTile(
        object.tile,
        game,
        general.slaveMinerLongScan,
        object as unknown as SlaveMinerUnit,
      );
    // A completed Scan returns to Ready on a miss. Apply the same kick delay
    // before a new search, including when every nearby foundation is blocked.
    this.kickCooldown = 0;
    this.pendingScanHunt = false;
    if (!oreTile) return;
    const deploysInto = object.rules.deploysInto!;
    const worker = game.getConstructionWorker(object.owner);
    const deployTile = this.findDeployCell(object, oreTile, game, deploysInto);
    if (!deployTile) return;
    // Recomp Scanning always drives to FindDeployCell. canPlaceAt(here) after
    // a far relocate is usually still true and must NOT redeploy in place.
    const alreadyAtDeploy =
      object.tile.rx === deployTile.rx && object.tile.ry === deployTile.ry;
    if (alreadyAtDeploy) {
      object.unitOrderTrait.addTask(new DeployIntoTask(game as never));
      return;
    }
    object.unitOrderTrait.addTask(new MoveTask(game as never, deployTile, false, {
      closeEnoughTiles: 0,
      strictCloseEnough: true,
    }));
    object.unitOrderTrait.addTask(
      new CallbackTask(() => {
        if (
          object.tile === deployTile &&
          worker.canPlaceAt(deploysInto, object.tile, {
            ignoreAdjacent: true,
            ignoreObjects: [object],
          })
        ) {
          object.unitOrderTrait!.addTask(new DeployIntoTask(game as never));
        }
      }),
    );
  }

  private tickSlaveNodes(master: SlaveMinerObject, game: SlaveMinerGame): void {
    const scan = game.rules.general.slaveMinerSlaveScan;
    for (const node of this.nodes) {
      const slave = node.unit;
      if (slave.isDestroyed) continue;
      if (node.state === SlaveNodeState.Reloading) {
        if (node.reloadCooldown > 0) {
          node.reloadCooldown -= 1;
          continue;
        }
        const tile = this.findSpawnTile(master, game, slave);
        if (!tile) continue;
        // findSpawnTile admits ground-layer cells only; a slave recalled on a
        // high bridge still carries the deck height.
        slave.position.tileElevation = 0;
        game.unlimboObject(slave, tile);
        node.state = SlaveNodeState.Idle;
      }
      if (slave.unitOrderTrait.hasTasks()) continue;
      // Returning with an empty queue: either start/retry the walk home, or
      // settle credits once the slave is on the foundation ring (never on ore).
      if (node.state === SlaveNodeState.Returning) {
        if (!this.isAtDepositCell(master, slave, game)) {
          this.issueReturnTrip(node, master, game);
          continue;
        }
        this.settleDeposit(node, master, game);
        continue;
      }
      if (node.state === SlaveNodeState.Idle || node.state === SlaveNodeState.MovingToOre) {
        const capacity = Math.max(1, slave.rules.storage || 1);
        if ((slave.slaveCargo ?? 0) >= capacity) {
          node.state = SlaveNodeState.Returning;
          slave.slaveHarvesting = false;
          this.issueReturnTrip(node, master, game);
          continue;
        }
        const oreTile = this.findOreTile(master.tile, game, scan, slave);
        if (!oreTile) continue;
        if (slave.tile !== oreTile) {
          node.state = SlaveNodeState.MovingToOre;
          slave.unitOrderTrait.addTask(new MoveTask(game as never, oreTile, false));
          slave.unitOrderTrait.addTask(
            new CallbackTask(() => {
              if (slave.isDestroyed || slave.slaveOwner !== master || node.state !== SlaveNodeState.MovingToOre) return;
              node.state = SlaveNodeState.Harvesting;
            }),
          );
          continue;
        }
        node.state = SlaveNodeState.Harvesting;
      }
      if (node.state === SlaveNodeState.Harvesting) {
        this.tickHarvest(node, master, game);
      }
    }
  }

  private tickHarvest(node: SlaveNode, master: SlaveMinerObject, game: SlaveMinerGame): void {
    const slave = node.unit;
    const capacity = Math.max(1, slave.rules.storage || 1);
    if ((slave.slaveCargo ?? 0) >= capacity) {
      this.sendSlaveHome(node, master, game);
      return;
    }
    const ore = game.map.getObjectsOnTile(slave.tile).find(isOreOverlay);
    if (!ore) {
      slave.slaveHarvesting = false;
      node.state = SlaveNodeState.Idle;
      return;
    }
    const harvestRate = Math.max(1, slave.rules.harvestRate || 1);
    // Dig cadence: Shovel sequence for HarvestRate frames, then collect one bail.
    slave.slaveHarvesting = true;
    slave.unitOrderTrait.addTask(new WaitTicksTask(harvestRate));
    slave.unitOrderTrait.addTask(
      new CallbackTask(() => {
        slave.slaveHarvesting = false;
        if (slave.isDestroyed || slave.slaveOwner !== master || node.state !== SlaveNodeState.Harvesting) return;
        const tileOre = game.map.getObjectsOnTile(slave.tile).find(isOreOverlay);
        if (!tileOre) {
          node.state = SlaveNodeState.Idle;
          return;
        }
        const tiberiumTrait = tileOre.traits.get(TiberiumTrait);
        const bail = tiberiumTrait.collectBail();
        if (!tiberiumTrait.getBailCount()) game.unspawnObject(tileOre);
        if (bail !== undefined) {
          slave.slaveCargo = (slave.slaveCargo ?? 0) + 1;
          const bails = slave.slaveBails ??= new Map();
          bails.set(bail, (bails.get(bail) ?? 0) + 1);
        }
        // Defer return to next idle tick — never clearOrders from inside this callback.
        if ((slave.slaveCargo ?? 0) >= capacity) {
          node.state = SlaveNodeState.Returning;
          slave.slaveHarvesting = false;
        }
      }),
    );
  }

  /**
   * Recomp slave_drop / deposit admit: deploy_center, secondary north of it,
   * or (engine pathing) a passable 4-neighbor of the center — foundation cells
   * are often impassable to infantry in this port.
   */
  private isAtDepositCell(
    master: SlaveMinerObject,
    slave: SlaveMinerUnit,
    game: SlaveMinerGame,
  ): boolean {
    const primary = this.deployCenterTile(master, game);
    const { rx, ry } = slave.tile;
    if (rx === primary.rx && ry === primary.ry) return true;
    if (!master.isBuilding()) return false;
    if (rx === primary.rx && ry === primary.ry - 1) return true;
    return Math.abs(rx - primary.rx) + Math.abs(ry - primary.ry) <= 1;
  }

  /** Packing recall proximity: vehicle 1x1 ring, or deposit cells for buildings. */
  private isNearMaster(master: SlaveMinerObject, slave: SlaveMinerUnit, game?: SlaveMinerGame): boolean {
    if (game && master.isBuilding()) return this.isAtDepositCell(master, slave, game);
    const foundation = master.getFoundation?.() ?? { width: 1, height: 1 };
    const mx = master.tile.rx;
    const my = master.tile.ry;
    const { rx, ry } = slave.tile;
    const inside =
      rx >= mx &&
      rx < mx + foundation.width &&
      ry >= my &&
      ry < my + foundation.height;
    if (inside) return true;
    return (
      rx >= mx - 1 &&
      rx <= mx + foundation.width &&
      ry >= my - 1 &&
      ry <= my + foundation.height
    );
  }

  /**
   * Recomp GetDeployCenter dock: always aim at center; if impassable, the
   * nearest passable neighbor *of the center* (not nearest-to-slave ring).
   */
  private findDepositTile(
    master: SlaveMinerObject,
    game: SlaveMinerGame,
    _slave: SlaveMinerUnit,
  ): SlaveMinerTile {
    const center = this.deployCenterTile(master, game);
    const speedType = _slave.rules.speedType;
    const isPassable = (tile: SlaveMinerTile): boolean =>
      game.map.terrain.getPassableSpeed(tile, speedType, true, false) > 0;
    if (isPassable(center)) return center;
    if (master.isBuilding()) {
      const secondary = game.map.tiles.getByMapCoords(center.rx, center.ry - 1);
      if (secondary && isPassable(secondary)) return secondary;
    }
    const candidates: SlaveMinerTile[] = [];
    const finder = new RadialTileFinder(
      game.map.tiles as never,
      game.map.mapBounds as never,
      center as never,
      { width: 1, height: 1 },
      1,
      2,
      ((tile: SlaveMinerTile) => {
        if (!isPassable(tile)) return false;
        candidates.push(tile);
        return false;
      }) as never,
    );
    while (finder.getNextTile()) {
      /* drain */
    }
    if (!candidates.length) return center;
    let best = candidates[0];
    let bestDist = Math.abs(best.rx - center.rx) + Math.abs(best.ry - center.ry);
    for (let i = 1; i < candidates.length; i++) {
      const tile = candidates[i];
      const dist = Math.abs(tile.rx - center.rx) + Math.abs(tile.ry - center.ry);
      if (dist < bestDist) {
        best = tile;
        bestDist = dist;
      }
    }
    return best;
  }

  /** Native pay_refinery_owner: cargo value → house credits (no building Tiberium bar). */
  private paySlaveCargo(slave: SlaveMinerUnit, master: SlaveMinerObject, game: SlaveMinerGame): void {
    const owner = master.owner;
    const stockComputer = owner.aiFamily === 'scenarioScript' && !!owner.aiTriggerDifficulty;
    const slots = [...slave.slaveBails ?? []].sort(([left], [right]) => left - right);
    for (const [type, count] of slots) {
      const value = game.rules.getTiberium(type)?.value ?? 0;
      if (game.usesStockResourceEconomy || stockComputer) {
        settleNativeOreSlot(owner, game.rules.general, count, value);
      } else {
        owner.credits += count * value;
        if (typeof owner.creditsGained === 'number') owner.creditsGained += count * value;
      }
    }
    slave.slaveCargo = 0;
    slave.slaveBails?.clear();
    slave.slaveHarvesting = false;
  }

  private settleDeposit(node: SlaveNode, master: SlaveMinerObject, game: SlaveMinerGame): void {
    this.paySlaveCargo(node.unit, master, game);
    this.shelveSlave(node, game, master.rules.slaveReloadRate);
  }

  private shelveSlave(node: SlaveNode, game: SlaveMinerGame, reloadFrames: number): void {
    node.reloadCooldown = Math.max(0, reloadFrames);
    node.state = SlaveNodeState.Reloading;
    node.followTile = undefined;
    // InfantryClass enter (0x51A407) clears OnBridge before Limbo. A packed
    // master recalls slaves wherever they catch up, including on a bridge.
    node.unit.onBridge = false;
    game.limboObject(node.unit, { selected: false });
  }

  /** Native deploy_center (6B0690): NW+(width-1, height/2) for buildings. */
  private deployCenterTile(master: SlaveMinerObject, game: SlaveMinerGame): SlaveMinerTile {
    const foundation = master.getFoundation?.() ?? { width: 1, height: 1 };
    if (!master.isBuilding()) return master.tile;
    const rx = master.tile.rx + Math.max(0, foundation.width - 1);
    const ry = master.tile.ry + Math.floor(foundation.height / 2);
    return game.map.tiles.getByMapCoords(rx, ry) ?? master.tile;
  }

  private issueReturnTrip(node: SlaveNode, master: SlaveMinerObject, game: SlaveMinerGame): void {
    const slave = node.unit;
    slave.slaveHarvesting = false;
    const deposit = this.findDepositTile(master, game, slave);
    if (this.isAtDepositCell(master, slave, game) || slave.tile === deposit) {
      this.settleDeposit(node, master, game);
      return;
    }
    slave.unitOrderTrait.addTask(
      new MoveTask(game as never, deposit, false, { closeEnoughTiles: 1 }),
    );
    slave.unitOrderTrait.addTask(
      new CallbackTask(() => {
        if (slave.isDestroyed || slave.slaveOwner !== master || node.state !== SlaveNodeState.Returning) return;
        if (this.isAtDepositCell(master, slave, game) || slave.tile === deposit) {
          this.settleDeposit(node, master, game);
        } else node.state = SlaveNodeState.Returning; // retry next idle tick
      }),
    );
  }

  private sendSlaveHome(node: SlaveNode, master: SlaveMinerObject, game: SlaveMinerGame): void {
    node.state = SlaveNodeState.Returning;
    node.unit.slaveHarvesting = false;
    node.unit.unitOrderTrait.clearOrders?.();
    this.issueReturnTrip(node, master, game);
  }

  private findOreTile(
    origin: SlaveMinerTile,
    game: SlaveMinerGame,
    radius: number,
    unit: SlaveMinerUnit,
  ): SlaveMinerTile | undefined {
    const fly = unit.rules.movementZone === MovementZone.Fly;
    const speedType = unit.rules.speedType;
    const infantry = true;
    const islandIdMap =
      !fly && game.map.terrain.getPassableSpeed(unit.tile ?? origin, speedType, infantry, unit.onBridge ?? false)
        ? game.map.terrain.getIslandIdMap(speedType, infantry)
        : undefined;
    const islandId = islandIdMap?.get(unit.tile ?? origin, unit.onBridge ?? false);
    const isCandidate = (tile: SlaveMinerTile): boolean =>
      tile.landType === LandType.Tiberium &&
      (!islandIdMap || islandIdMap.get(tile, false) === islandId) &&
      (fly ||
        !game.map.terrain.findObstacles({ tile, onBridge: undefined }, unit).length);
    if (isCandidate(origin)) return origin;
    const finder = new RadialTileFinder(
      game.map.tiles as never,
      game.map.mapBounds as never,
      origin as never,
      { width: 1, height: 1 },
      1,
      Math.max(1, radius),
      isCandidate as never,
    );
    return finder.getNextTile() as SlaveMinerTile | undefined;
  }
}
