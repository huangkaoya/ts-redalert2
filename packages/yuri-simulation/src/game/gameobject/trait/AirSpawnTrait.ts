import { Coords } from '../../Coords';
import { RocketTakeoffEvent } from '../../event/RocketTakeoffEvent';
import { ObjectType } from '../../../engine/type/ObjectType';
import * as WarheadModule from '../../Warhead';
import type { WarheadRulesInstance } from '../../rules/WarheadRules';
import { findMissileFamily, getMissileWarhead, type MissileWarheadRules } from '../../rules/general/MissileRules';
import { CollisionType } from '../unit/CollisionType';
import { MoveTask } from '../task/move/MoveTask';
import type { MoveTaskGame } from '../task/move/MoveTaskTypes';
import { CallbackTask } from '../task/system/CallbackTask';
import { TaskGroup } from '../task/system/TaskGroup';
import { Task } from '../task/system/Task';
import { FacingUtil } from '../unit/FacingUtil';
import { ZoneType } from '../unit/ZoneType';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTeleport } from './interface/NotifyTeleport';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { NotifyWarpChange } from './interface/NotifyWarpChange';

interface AirSpawnTile {
  rx: number;
  ry: number;
  z: number;
}

interface AirSpawnBridge {
  tileElevation?: number;
}

interface AirSpawnOwner {}

interface AirSpawnRules {
  name: string;
  missileSpawn: boolean;
}

interface AirSpawnMissileRules {
  pauseFrames: number;
  pitchInitial: number;
  pitchFinal: number;
  tiltFrames: number;
  raiseRate?: number;
}

interface AirSpawnVector {
  clone(): AirSpawnVector;
  add(vector: AirSpawnVector): AirSpawnVector;
}

interface AirSpawnTarget {
  obj?: {
    isUnit(): boolean;
    tile: AirSpawnTile;
  };
  tile: AirSpawnTile;
  getBridge(): AirSpawnBridge | undefined;
  getWorldCoords(): AirSpawnVector;
}

/** Warhead ↔ AirSpawn cycle: lazy namespace read; typed export const needs no castBridge. */
const getWarhead = () => WarheadModule.Warhead;

interface AirSpawnWarhead {
  detonate(
    game: AirSpawnGame,
    damage: number,
    targetTile: AirSpawnTile,
    targetElevation: number,
    targetWorldPosition: AirSpawnVector,
    targetZone: ZoneType,
    collisionType: CollisionType,
    target: AirSpawnTarget,
    source: { player: AirSpawnOwner; obj: AirSpawnHost; weapon: undefined },
  ): void;
}

interface MissileSpawnControl {
  setDamage(damage: number): MissileSpawnControl;
  setWarhead(warhead: AirSpawnWarhead): MissileSpawnControl;
  setLauncher(launcher: AirSpawnHost): MissileSpawnControl;
}

interface AirSpawnUnit {
  id: number;
  name: string;
  owner: AirSpawnOwner;
  ammo: number;
  pitch: number;
  direction: number;
  isDestroyed: boolean;
  isSpawned: boolean;
  zone: ZoneType;
  onBridge: boolean;
  rules: AirSpawnRules;
  limboData: { selected: boolean; controlGroup: undefined } | undefined;
  position: {
    tile: AirSpawnTile;
    tileElevation: number;
    worldPosition: ThreeVector3Like;
  };
  armedTrait?: {
    deathWeapon: unknown;
  };
  crashableTrait?: {
    crash(damageContext?: unknown): void;
  };
  ammoTrait?: {
    ammo: number;
    maxAmmo: number;
  };
  missileSpawnTrait?: {
    setDamage(damage: number): MissileSpawnControl;
    setWarhead(warhead: AirSpawnWarhead): MissileSpawnControl;
    setLauncher(launcher: AirSpawnHost): MissileSpawnControl;
  };
  spawnLinkTrait?: {
    setParent(parent: AirSpawnHost): void;
  };
  unitOrderTrait: {
    addTask(task: unknown): void;
  };
  dispose(): void;
}

interface AirSpawnHost {
  owner: AirSpawnOwner;
  moveTrait?: { isMoving(): boolean };
  tile: AirSpawnTile;
  onBridge: boolean;
  zone: ZoneType;
  position: {
    tileElevation: number;
  };
  rules: {
    spawns: string;
    spawnsNumber: number;
    spawnRegenRate: number;
    spawnReloadRate: number;
  };
  veteranTrait?: {
    isElite(): boolean;
  };
  isUnit(): boolean;
}

interface AirSpawnGameRules {
  general: {
    v3Rocket: { type: string; eliteDamage: number; damage: number };
    dMisl: { type: string; eliteDamage: number; damage: number; pauseFrames: number; tiltFrames: number };
    cMisl: { type: string; eliteDamage: number; damage: number };
    getMissileRules(name: string): AirSpawnMissileRules;
  };
  combatDamage: MissileWarheadRules;
  getObject(name: string, type: ObjectType): AirSpawnRules;
  getWarhead(name: string): WarheadRulesInstance;
}

interface AirSpawnGame extends MoveTaskGame {
  currentTick: number;
  events: { dispatch(event: RocketTakeoffEvent): void };
  rules: AirSpawnGameRules;
  map: MoveTaskGame['map'] & {
    getTileZone(tile: AirSpawnTile): ZoneType;
  };
  createUnitForPlayer(rules: AirSpawnRules, owner: AirSpawnOwner): AirSpawnUnit;
  destroyObject(unit: AirSpawnUnit, damageContext?: unknown, source?: unknown): void;
  changeObjectOwner(unit: AirSpawnUnit, owner: AirSpawnOwner): void;
  unspawnObject(unit: AirSpawnUnit): void;
  limboObject(unit: AirSpawnUnit, data: { selected: boolean; controlGroup: undefined }): void;
}

interface MissileLaunch {
  missile: AirSpawnUnit;
  targetTile: AirSpawnTile;
  targetBridge: AirSpawnBridge | undefined;
  targetWorldPos: AirSpawnVector;
  target: AirSpawnTarget;
  warhead: AirSpawnWarhead;
  damage: number;
  pauseFrames: number | undefined;
  cruiseAttachmentFrames?: number;
}

const CRUISE_SALVO_INTERVAL = 20;

/** A cruise missile rises at a fixed height per tick before its motor accelerates. */
class CruiseMissileRaiseTask extends Task<AirSpawnUnit> {
  private pauseFrames: number;
  private raiseFrames: number;
  private stagingFrames = 0;

  constructor(private readonly rules: AirSpawnMissileRules, private readonly game: AirSpawnGame) {
    super();
    this.pauseFrames = rules.pauseFrames;
    this.raiseFrames = rules.tiltFrames;
  }

  onTick(missile: AirSpawnUnit): boolean {
    if ((this.pauseFrames > 0 || this.raiseFrames > 0) && this.stagingFrames++ % 24 === 0) {
      this.game.events.dispatch(new RocketTakeoffEvent(missile.position.worldPosition));
    }
    if (this.pauseFrames-- > 0) return false;
    if (this.raiseFrames-- > 0) {
      missile.position.tileElevation += Coords.worldToTileHeight(this.rules.raiseRate ?? 0);
      return false;
    }
    missile.pitch = 90 * this.rules.pitchFinal;
    return true;
  }
}

function createMoveTask(game: AirSpawnGame, target: AirSpawnTile, onBridge: boolean): MoveTask {
  return new MoveTask(game, target, onBridge);
}

function createWarhead(rules: WarheadRulesInstance): AirSpawnWarhead {
  // Typed export const Warhead — constructor is known; local facet is a structural subset at runtime.
  return new (getWarhead())(rules) as unknown as AirSpawnWarhead;
}

let __export_AirSpawnTrait: typeof T;
class T {
  spawns: AirSpawnUnit[];
  storage: AirSpawnUnit[];
  missileLaunches: MissileLaunch[];
  nextRegenTicks: Array<number | undefined>;
  declare nextReloadTicks: number | undefined;
  declare private nextCruiseLaunchTick: number | undefined;

  constructor() {
    ((this.spawns = []), (this.storage = []), (this.missileLaunches = []), (this.nextRegenTicks = []));
  }
  get availableSpawns(): number {
    return this.storage.length;
  }
  debugSetStorage(spawn: AirSpawnUnit, size: number): void {
    ((this.storage.length = size), this.storage.fill(spawn, 0, size));
  }
  isLaunchingMissiles(): boolean {
    return 0 < this.missileLaunches.length;
  }
  [NotifySpawn.onSpawn](host: AirSpawnHost, game: AirSpawnGame): void {
    const rules = game.rules.getObject(host.rules.spawns, ObjectType.Aircraft);
    for (let index = 0; index < host.rules.spawnsNumber; index++) this.pushNewSpawn(rules, game, host);
  }
  [NotifyUnspawn.onUnspawn](host: AirSpawnHost, game: AirSpawnGame): void {
    this.destroySpawns(host, game);
  }
  [NotifyDestroy.onDestroy](host: AirSpawnHost, game: AirSpawnGame, damageContext?: unknown, source?: unknown): void {
    this.destroySpawns(host, game, damageContext, source);
  }
  pushNewSpawn(rules: AirSpawnRules, game: AirSpawnGame, host: AirSpawnHost): void {
    const spawn = game.createUnitForPlayer(rules, host.owner);
    ((spawn.limboData = {
      selected: !1,
      controlGroup: void 0,
    }),
      rules.missileSpawn && (spawn.pitch = 90 * game.rules.general.getMissileRules(rules.name).pitchInitial),
      this.spawns.push(spawn),
      this.storage.push(spawn));
  }
  destroySpawns(host: AirSpawnHost, game: AirSpawnGame, damageContext?: unknown, source?: unknown): void {
    for (const spawn of this.spawns) {
      if (spawn.isSpawned && !spawn.isDestroyed && this.missileLaunches.some(launch =>
        launch.missile === spawn && launch.cruiseAttachmentFrames !== undefined)) {
        game.unspawnObject(spawn);
        spawn.dispose();
        continue;
      }
      spawn.isDestroyed ||
        (spawn.isSpawned && !spawn.rules.missileSpawn && spawn.crashableTrait
          ? spawn.crashableTrait.crash(damageContext)
          : (spawn.isSpawned ||
              (spawn.armedTrait && (spawn.armedTrait.deathWeapon = void 0),
              (spawn.position.tileElevation = host.position.tileElevation),
              (spawn.zone = host.isUnit() ? host.zone : ZoneType.Ground),
              (spawn.onBridge = !!host.isUnit() && host.onBridge),
              (spawn.position.tile = host.tile)),
            game.destroyObject(spawn, damageContext, source)));
    }
    ((this.spawns.length = 0), (this.storage.length = 0), (this.missileLaunches.length = 0));
  }
  [NotifyTick.onTick](host: AirSpawnHost, game: AirSpawnGame): void {
    if (
      ((this.spawns = this.spawns.filter((spawn) => !spawn.isDestroyed)),
      (this.missileLaunches = this.missileLaunches.filter((launch) => !launch.missile.isDestroyed)),
      this.spawns.length < host.rules.spawnsNumber)
    ) {
      const spawnCount = host.rules.spawnsNumber - this.spawns.length;
      const rules = game.rules.getObject(host.rules.spawns, ObjectType.Aircraft);
      for (let index = 0; index < spawnCount; index++) {
        if (rules.missileSpawn && index && void 0 === this.nextRegenTicks[index]) this.nextRegenTicks[index] = this.nextRegenTicks[0];
        else {
          this.nextRegenTicks[index] ?? (this.nextRegenTicks[index] = host.rules.spawnRegenRate);
          const regenTicks = this.nextRegenTicks[index]!;
          0 < regenTicks && (this.nextRegenTicks[index] = regenTicks - 1);
        }
        this.nextRegenTicks[index]! <= 0 && this.pushNewSpawn(rules, game, host);
      }
      this.nextRegenTicks = this.nextRegenTicks.filter((ticks) => 0 < ticks!);
    }
    if (this.storage.length) {
      if (
        (this.nextReloadTicks ?? (this.nextReloadTicks = host.rules.spawnReloadRate),
        0 < this.nextReloadTicks && this.nextReloadTicks--,
        this.nextReloadTicks <= 0)
      ) {
        for (const spawn of this.storage) spawn.ammoTrait && spawn.ammoTrait.ammo < spawn.ammoTrait.maxAmmo && spawn.ammoTrait.ammo++;
        this.nextReloadTicks = host.rules.spawnReloadRate;
      }
    } else this.nextReloadTicks = void 0;
    for (const launch of this.missileLaunches.slice()) {
      if (launch.cruiseAttachmentFrames !== undefined) {
        if (--launch.cruiseAttachmentFrames <= 0) this.releaseMissileSlot(launch);
        continue;
      }
      const missileRules = game.rules.general.getMissileRules(launch.missile.name);
      if (
        (launch.pauseFrames ?? (launch.pauseFrames = missileRules.pauseFrames),
        0 < launch.pauseFrames && launch.pauseFrames--,
        launch.pauseFrames <= 0)
      ) {
        const finalPitch = 90 * missileRules.pitchFinal;
        const pitchDelta = (90 * (missileRules.pitchFinal - missileRules.pitchInitial)) / missileRules.tiltFrames;
        const missile = launch.missile;
        if (missile.pitch < finalPitch) missile.pitch = Math.min(finalPitch, missile.pitch + pitchDelta);
        else {
          this.queueMissileFlight(launch, host, game);
          this.releaseMissileSlot(launch);
        }
      }
    }
  }
  private releaseMissileSlot(launch: MissileLaunch): void {
    const index = this.spawns.indexOf(launch.missile);
    if (index < 0) throw new Error('Missile not found in spawns list');
    this.spawns.splice(index, 1);
    this.missileLaunches.splice(this.missileLaunches.indexOf(launch), 1);
  }

  private queueMissileFlight(launch: MissileLaunch, host: AirSpawnHost, game: AirSpawnGame, raise?: CruiseMissileRaiseTask): void {
    const missile = launch.missile;
    const move = createMoveTask(game, launch.targetTile, !!launch.targetBridge);
    const detonate = new CallbackTask<AirSpawnUnit>(() => {
      if (missile.isDestroyed) return;
      game.unspawnObject(missile);
      missile.dispose();
      const facing = FacingUtil.toMapCoords(missile.direction);
      const facingOffset = Coords.vecGroundToWorld(facing.multiplyScalar(1));
      launch.warhead.detonate(
        game,
        launch.damage,
        launch.targetTile,
        launch.targetBridge?.tileElevation ?? 0,
        launch.targetWorldPos.clone().add(facingOffset),
        game.map.getTileZone(launch.targetTile),
        launch.targetBridge ? CollisionType.OnBridge : CollisionType.None,
        launch.target,
        { player: missile.owner, obj: host, weapon: undefined },
      );
    });
    const flight = raise ? new TaskGroup<AirSpawnUnit>(raise, move, detonate) : new TaskGroup<AirSpawnUnit>(move, detonate);
    missile.unitOrderTrait.addTask(flight.setCancellable(false));
  }
  [NotifyOwnerChange.onChange](host: AirSpawnHost, _previousOwner: AirSpawnOwner, game: AirSpawnGame): void {
    for (const spawn of this.spawns) spawn.isDestroyed || game.changeObjectOwner(spawn, host.owner);
  }
  [NotifyWarpChange.onChange](_host: AirSpawnHost, game: AirSpawnGame, active: boolean): void {
    active && this.removeMissileLaunches(game);
  }
  [NotifyTeleport.onBeforeTeleport](_host: AirSpawnHost, game: AirSpawnGame, _teleported: boolean, preserveMoveTask: boolean): void {
    preserveMoveTask || this.removeMissileLaunches(game);
  }
  removeMissileLaunches(game: AirSpawnGame): void {
    if (this.missileLaunches.length) {
      for (const launch of this.missileLaunches) {
        (game.unspawnObject(launch.missile), launch.missile.dispose());
        const spawnIndex = this.spawns.indexOf(launch.missile);
        if (-1 === spawnIndex) throw new Error('Missile not found in spawns list');
        this.spawns.splice(spawnIndex, 1);
      }
      this.missileLaunches.length = 0;
    }
  }
  prepareLaunch(host: AirSpawnHost, target: AirSpawnTarget, game: AirSpawnGame): AirSpawnUnit | undefined {
    if (this.storage.length) {
      const spawn = this.storage[0];
      if (!spawn.ammo) return;
      if (spawn.missileSpawnTrait) {
        const elite = !!host.veteranTrait?.isElite();
        const rules = game.rules;
        const family = findMissileFamily(rules.general, host.rules.spawns);
        if (!family) throw new Error(`Unhandled missile type "${host.rules.spawns}"`);
        if (family === 'cMisl' && (host.moveTrait?.isMoving() || game.currentTick < (this.nextCruiseLaunchTick ?? 0))) return;
        const profile = rules.general[family];
        const damage = elite ? profile.eliteDamage : profile.damage;
        const warheadName = getMissileWarhead(rules.combatDamage, family, elite);
        const warhead = createWarhead(rules.getWarhead(warheadName));
        spawn.missileSpawnTrait.setDamage(damage).setWarhead(warhead).setLauncher(host);
        const launch: MissileLaunch = {
            missile: spawn,
            targetTile: (target.obj?.isUnit() ? target.obj : target).tile,
            targetBridge: target.getBridge(),
            targetWorldPos: target.getWorldCoords().clone(),
            target,
            warhead,
            damage,
            pauseFrames: void 0,
        };
        if (family === 'cMisl') {
          // SpawnManager uses the DMisl slot clock for both naval missile families.
          // The cruise missile's own 100-frame vertical raise can outlast that clock.
          launch.cruiseAttachmentFrames = rules.general.dMisl.pauseFrames + rules.general.dMisl.tiltFrames;
          if (this.storage.length === 1) {
            for (const pending of this.missileLaunches) pending.cruiseAttachmentFrames = launch.cruiseAttachmentFrames;
          }
          this.nextCruiseLaunchTick = game.currentTick + CRUISE_SALVO_INTERVAL;
          this.queueMissileFlight(launch, host, game, new CruiseMissileRaiseTask(rules.general.getMissileRules(host.rules.spawns), game));
        }
        this.missileLaunches.push(launch);
      } else {
        if (!spawn.spawnLinkTrait) throw new Error(`Aircraft "${spawn.name}" must have Spawned=yes to be launchable`);
        spawn.spawnLinkTrait.setParent(host);
      }
      this.storage.shift();
      return spawn;
    }
  }
  storeAircraft(spawn: AirSpawnUnit, game: AirSpawnGame): void {
    if (!this.spawns.includes(spawn)) throw new Error(`Object "${spawn.name}#${spawn.id}" not found in list of linked spawns`);
    if (spawn.limboData) throw new Error(`Object "${spawn.name}#${spawn.id}" is already in limbo`);
    (game.limboObject(spawn, {
      selected: !1,
      controlGroup: void 0,
    }),
      this.storage.push(spawn));
  }
}
__export_AirSpawnTrait = T;
export { __export_AirSpawnTrait as AirSpawnTrait };
