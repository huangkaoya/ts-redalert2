import type { ObjectType } from '../../../engine/type/ObjectType';
import type { MovementZone } from '../../type/MovementZone';
import type { WeaponType } from '../../WeaponType';
import type { Vector3 } from '../../math/Vector3';
import type { MoveResult } from '../trait/MoveTrait';
import type { GattlingTrait } from '../trait/GattlingTrait';
import type { ZoneType } from '../unit/ZoneType';
import type { MovePositionBridge, MovePositionMap } from '../unit/MovePositionHelper';
import type { Task } from './system/Task';
import type {
  MoveWeapon,
  MoveWeaponGame,
  MoveWeaponObject,
  MoveWeaponTile,
} from './move/MoveInWeaponRangeTaskTypes';

/**
 * Canonical AttackTask contracts.
 * Tile/object shape builds on {@link MoveWeaponTile} / {@link MoveWeaponObject}
 * (shared with MoveInWeaponRangeTask) — do not invent parallel ducks in order/trait files.
 * Extends {@link MoveWeaponGame} (→ MoveTaskGame) so MoveTask / MoveInWeaponRangeTask
 * construction needs no never bridge.
 */
export type AttackTile = MoveWeaponTile;

export type AttackPosition = { onBridge: MovePositionBridge | unknown; tile: AttackTile };

/** Shared with math/Vector3 — `new Vector3()` needs no never bridge. */
export type AttackVector3 = Vector3;

export interface AttackTaskOptions {
  disallowTurning?: boolean;
  force?: boolean;
  holdGround?: boolean;
  leashTiles?: number;
  nativeWall?: boolean;
  passive?: boolean;
}

export interface AttackWeapon extends MoveWeapon {
  hasBurstsLeft(): boolean;
  /** Matches runtime {@link Weapon.fire}; return value is unused by AttackTask. */
  fire(target: AttackTarget, game: AttackGame, multiplier?: number): void;
  /** Shared with AttackMoveTargetTask scan cooldown. */
  getCooldownTicks(): number;
  projectileRules: MoveWeapon['projectileRules'] & { rot: number };
  resetBursts(): void;
  rules: MoveWeapon['rules'] & {
    decloakToFire?: boolean;
    fireOnce?: boolean;
    omniFire?: boolean;
    range: number;
    suicide?: boolean;
  };
  targeting: {
    canTarget(
      target: AttackObject | undefined,
      tile: AttackTile,
      game: AttackGame,
      force: boolean,
      passive: boolean,
      transportController?: object,
    ): boolean;
  };
  type: WeaponType;
  warhead: {
    rules: MoveWeapon['warhead']['rules'] & {
      airstrike?: boolean;
      temporal?: boolean;
      sonic?: boolean;
      isLocomotor?: boolean;
    };
  };
}

export interface AttackMoveTrait {
  baseSpeed: number;
  isDisabled(): boolean;
  isIdle(): boolean;
  isMoving(): boolean;
  lastMoveResult: MoveResult | undefined;
  lastTargetOffset: unknown;
  lastTeleportTick: number;
  lastVelocity: unknown;
  moveState: number;
}

export type AttackObject = Omit<MoveWeaponObject, 'moveTrait' | 'rules'> & {
  airSpawnTrait?: { isLaunchingMissiles(): boolean };
  airstrikeTrait?: { onTargetChanged(target: AttackObject | undefined): void };
  armedTrait: {
    computeGuardScanRange(weapon: AttackWeapon): number;
    isEquippedWithWeapon(weapon: AttackWeapon): boolean;
  };
  art: { fireUp?: number };
  attackTrait: AttackStateTrait;
  defaultToGuardArea: boolean;
  direction: number;
  getFoundation(): { height: number; width: number };
  invulnerableTrait: { isActive(): boolean };
  isAircraft(): boolean;
  isBridgePlaceholder(): boolean;
  isCrashing: boolean;
  isDestroyed: boolean;
  isFiring: boolean;
  berserkTrait?: { isActive(): boolean };
  gattlingTrait?: Pick<GattlingTrait, 'noteFiring'>;
  isOverlay(): boolean;
  isSpawned: boolean;
  isTechno(): boolean;
  isTerrain(): boolean;
  moveTrait: AttackMoveTrait;
  name: string;
  onBridge: boolean;
  owner: AttackOwner;
  parasiteableTrait?: { isInfested(): boolean; isParalyzed(): boolean };
  replacedBy?: AttackObject;
  position: MoveWeaponObject['position'] & { worldPosition: AttackVector3 };
  rules: MoveWeaponObject['rules'] & {
    distributedFire?: boolean;
    fighter?: boolean;
    hoverAttack?: boolean;
    missileSpawn?: boolean;
    movementZone: MovementZone;
    omniFire?: boolean;
    rot: number;
    spawned?: boolean;
    wall?: boolean;
  };
  secondaryWeapon?: AttackWeapon;
  suppressionTrait?: { isSuppressed(): boolean };
  submergibleTrait?: { prepareToFire(object: AttackObject, game: AttackGame): boolean };
  temporalTrait: { getTarget(): AttackObject | undefined };
  locomotorLiftTrait?: { getTarget(): AttackObject | undefined };
  turretTrait?: { desiredFacing: number; facing: number };
  unitOrderTrait: {
    addTask(task: Task<AttackObject>): void;
    getCurrentTask(): Task<AttackObject> | undefined;
    hasTasks(): boolean;
    waypointPath?: { waypoints?: unknown[] };
  };
  warpedOutTrait: { isInvulnerable(): boolean };
  zone: ZoneType;
};

export interface AttackOwner {
  aiTriggerDifficulty?: import('../../gameopts/GameOpts').NativeAiDifficulty;
  getOwnedObjectsByType(type: ObjectType): AttackObject[];
}

/** Bridge/overlay object returned by Target.tileOccupation (matches TargetObject). */
export interface AttackTargetBridgeObject {
  tile: AttackTile;
  position: { worldPosition: AttackVector3 };
  tileElevation?: number;
  onBridge?: boolean;
  isOverlay(): boolean;
  isBridge(): boolean;
  isTechno(): boolean;
  isTiberium(): boolean;
  isBuilding(): boolean;
  isUnit(): boolean;
}

export interface AttackTarget {
  equals(target: AttackTarget): boolean;
  getBridge(): AttackTargetBridgeObject | undefined;
  getWorldCoords(): AttackVector3;
  isBridge(): boolean;
  /** Same fields as runtime Target — required for Weapon.fire assignability. */
  isOre: boolean;
  tileOccupation: {
    getBridgeOnTile(tile: AttackTile): AttackTargetBridgeObject | undefined;
  };
  obj: AttackObject | undefined;
  tile: AttackTile;
}

export interface AttackStateTrait {
  rememberNativeDistributedShot?(target: AttackTarget): void;
  attackState: number;
  beginAttackTask(object: AttackObject, task: Task<AttackObject>): void;
  endAttackTask(task: Task<AttackObject>): boolean;
  createAttackTask(
    game: AttackGame,
    object: AttackObject,
    tile: AttackTile,
    weapon: AttackWeapon,
    options: AttackTaskOptions,
  ): Task<AttackObject>;
  currentTarget: AttackTarget | undefined;
  expirePassiveScanCooldown(): void;
  getOpportunityFireTask(): Task<AttackObject> | undefined;
  isDisabled(): boolean;
  isOnCooldown(object: AttackObject, tick: number): boolean;
  selectWeaponVersus(
    object: AttackObject,
    target: AttackTarget,
    game: AttackGame,
    force?: boolean,
    passive?: boolean,
  ): AttackWeapon | undefined;
  /** Attack-move scan surface — present on combat units that support attack-move. */
  scanForTarget?(
    source: AttackObject,
    weapon: AttackWeapon,
    game: AttackGame,
  ): { target: AttackObject; weapon: AttackWeapon } | { target?: undefined; weapon?: AttackWeapon };
  selectDefaultWeapon?(source: AttackObject): AttackWeapon | undefined;
}

export interface AttackGame extends MoveWeaponGame {
  areFriendly(source: { owner: unknown }, target: { owner: unknown }): boolean;
  createTarget(onBridge: unknown, tile: AttackTile): AttackTarget;
  currentTick: number;
  destroyObject(
    object: AttackObject,
    context: { obj: AttackObject; player: AttackOwner; weapon: AttackWeapon },
  ): void;
  isValidTarget(object: AttackObject | undefined): boolean;
  map: MoveWeaponGame['map'] &
    MovePositionMap<AttackTile> & {
      getObjectsOnTile(tile: AttackTile): AttackObject[];
      isWithinBounds(tile: AttackTile): boolean;
      terrain: MoveWeaponGame['map']['terrain'] &
        MovePositionMap<AttackTile>['terrain'] & {
          findObstacles(position: AttackPosition, object: AttackObject): unknown[];
          getPassableSpeed(tile: AttackTile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
        };
      tileOccupation: MoveWeaponGame['map']['tileOccupation'] &
        MovePositionMap<AttackTile>['tileOccupation'] & {
          getObjectsOnTile(tile: AttackTile): AttackObject[];
          getBridgeOnTile(tile: AttackTile): MovePositionBridge | undefined;
        };
    };
  rules: MoveWeaponGame['rules'] & {
    general: { cloakDelay: number; prism: { supportMax: number; supportModifier: number; type: string } };
  };
}

/** Child move/attack-move task surface used by AttackTask. */
export interface AttackMoveChildTask extends Task<AttackObject> {
  blocking: boolean;
  children: Task<AttackObject>[];
  forceCancel(object: AttackObject): boolean;
  retarget(target: AttackObject | AttackTile, bridge: boolean): void;
  shouldAirStrafe(object: AttackObject): boolean;
  target?: AttackObject;
  cancel(): void;
}
