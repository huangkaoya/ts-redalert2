import type { ArmorType } from '../type/ArmorType';
import type { LocomotorType } from '../type/LocomotorType';
import type {
  AttackGame,
  AttackObject,
  AttackTarget,
  AttackTile,
  AttackWeapon,
} from '../gameobject/task/AttackTaskTypes';
import type { C4Game, C4Target } from '../gameobject/task/PlantC4Task';
import type { LosWeapon } from '../gameobject/unit/LosHelper';
import type { RangeRules, RangeTileOccupation } from '../gameobject/unit/RangeHelper';
import type { LosTileCollection, LosTileOccupation } from '../gameobject/unit/LosHelper';
import type { MoveTaskGame } from '../gameobject/task/move/MoveTaskTypes';
import type { MoveWeaponObject } from '../gameobject/task/move/MoveInWeaponRangeTaskTypes';
import type { GameHealthTrait } from '../GameContracts';

/**
 * Presence-only trait bags for AttackOrder branches that only test truthiness.
 */
export interface AttackOrderPresenceTrait {}

/**
 * Canonical AttackOrder contracts.
 * Reuses AttackTask / MoveWeapon / Range / Los unique surfaces — no parallel ducks.
 */

/** Same map tile as combat move/attack — satisfies RangeTile + LosTile. */
export type AttackOrderTile = AttackTile;

/**
 * Order weapon: AttackWeapon (→ MoveWeapon → Range) plus Los/cursor fields.
 * Does not `extends LosWeapon` (projectileRules shape differs); structurally satisfies it.
 */
export interface AttackOrderWeapon extends AttackWeapon {
  projectileRules: AttackWeapon['projectileRules'] & LosWeapon['projectileRules'];
  rules: AttackWeapon['rules'] &
    LosWeapon['rules'] & {
      damage: number;
      sabotageCursor: boolean;
      migAttackCursor?: boolean;
    };
  warhead: {
    rules: AttackWeapon['warhead']['rules'] &
      LosWeapon['warhead']['rules'] & {
        bombDisarm: boolean;
        wood: boolean;
      };
  };
}

/**
 * Target object for attack orders — AttackTask object + order presence traits.
 */
export interface AttackOrderObject extends AttackObject {
  cabHutTrait?: AttackOrderPresenceTrait;
  /** When present (C4 path), full PlantC4 charge surface. */
  c4ChargeTrait?: C4Target['c4ChargeTrait'];
  healthTrait?: GameHealthTrait;
  hospitalTrait?: AttackOrderPresenceTrait;
  isCrashing: boolean;
  isDestroyed: boolean;
  tileElevation?: number;
  rules: AttackObject['rules'] & {
    armor: ArmorType;
    immune: boolean;
  };
}

export interface AttackOrderTarget extends AttackTarget {
  obj: AttackOrderObject | undefined;
  tile: AttackOrderTile;
}

export interface AttackOrderTask<
  Source extends AttackOrderSource = AttackOrderSource,
  Target extends AttackOrderTarget = AttackOrderTarget,
> {
  constructor: Function;
  forceCancel(source: Source): boolean;
  getWeapon(): AttackOrderWeapon;
  isCancelling(): boolean;
  requestTargetUpdate(target: Target): void;
  setForceAttack(forceAttack: boolean): void;
}

/**
 * Attack order source unit — MoveWeaponObject (Range+Los) plus order fields.
 * Buildings can attack without a moveTrait; override as optional.
 */
export interface AttackOrderSource extends Omit<MoveWeaponObject, 'moveTrait' | 'rules'> {
  airSpawnTrait?: AttackOrderPresenceTrait;
  attackTrait?: {
    cancelOpportunityFire(): void;
    isDisabled(): boolean;
    selectWeaponVersus(
      source: AttackOrderSource,
      target: AttackOrderTarget,
      game: AttackOrderGame,
      forceAttack?: boolean,
      passive?: boolean,
      assumeDeployed?: boolean,
    ): AttackOrderWeapon | undefined;
  };
  c4: boolean;
  isCrashing: boolean;
  isDestroyed: boolean;
  moveTrait?: MoveWeaponObject['moveTrait'] & {
    currentWaypoint?: {
      tile: AttackOrderTile;
    };
    isDisabled(): boolean;
    speedPenalty: number;
  };
  owner: unknown;
  rules: MoveWeaponObject['rules'] & {
    isGattling?: boolean;
    ivan: boolean;
    locomotor: LocomotorType;
    moveToShroud: boolean;
  };
  isAircraft(): boolean;
}

/**
 * Factory/order game: AttackTask + PlantC4 + MoveTask + shroud/friendly surfaces.
 * Runtime value is the engine Game.
 */
export interface AttackOrderGame extends AttackGame, C4Game, MoveTaskGame {
  isValidTarget(target: AttackOrderObject | undefined): boolean;
  map: AttackGame['map'] &
    C4Game['map'] &
    MoveTaskGame['map'] & {
      getGroundObjectsOnTile(tile: AttackOrderTile): AttackOrderObject[];
      isWithinBounds(tile: AttackOrderTile): boolean;
      tiles: LosTileCollection & AttackGame['map']['tiles'];
      tileOccupation: RangeTileOccupation &
        LosTileOccupation &
        AttackGame['map']['tileOccupation'] &
        MoveTaskGame['map']['tileOccupation'];
    };
  mapShroudTrait: {
    getCommandShroud(player: unknown): {
      isShrouded(tile: AttackOrderTile, elevation?: number): boolean;
    } | undefined;
  };
  rules: AttackGame['rules'] &
    C4Game['rules'] &
    RangeRules & {
      general?: AttackGame['rules']['general'] & {
        closeEnough?: number;
        normalTargetingDelay?: number;
      };
    };
}

/** @deprecated Prefer AttackOrderGame */
export type AttackOrderAttackGame = AttackOrderGame;
/** @deprecated Prefer AttackOrderGame */
export type AttackOrderC4Game = AttackOrderGame;
/** @deprecated Prefer AttackOrderTarget */
export type AttackOrderAttackTarget = AttackOrderTarget;
/** @deprecated Prefer AttackOrderWeapon */
export type AttackOrderAttackWeapon = AttackOrderWeapon;
/** C4 target: order object with required charge trait (narrowed at isC4). */
export type AttackOrderC4Target = AttackOrderObject & C4Target;
