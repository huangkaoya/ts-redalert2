import type { LandType } from '../../type/LandType';
import type { LandTargeting } from '../../type/LandTargeting';
import type { MovementZone } from '../../type/MovementZone';
import type { VhpScan } from '../../type/VhpScan';
import type { ArmorType } from '../../type/ArmorType';
import type { Task } from '../task/system/Task';
import type {
  AttackGame,
  AttackObject,
  AttackTarget,
  AttackTile,
  AttackWeapon,
} from '../task/AttackTaskTypes';
import type { WeaponGameRules } from '../../Weapon';
import type { RangeRules, RangeWeapon } from '../unit/RangeHelper';
import type { ZoneType } from '../unit/ZoneType';
import type { StanceType } from '../infantry/StanceType';
import type { NativeAiDifficulty } from '../../gameopts/GameOpts';
import type { IniValueReader } from '../../rules/IniValueReader';
import type { ThreatRules } from '../../rules/general/ThreatRules';
import type { AttackTrait } from './AttackTrait';
import type { GarrisonAdmissionHouse, GarrisonAdmissionTarget, GarrisonAdmissionUnit } from '../../garrison/GarrisonAdmission';
import { NotifyTick } from './interface/NotifyTick';

/**
 * AttackTrait contracts are subtypes of the unique AttackTask surfaces so
 * `new AttackTask(game, target, weapon, options)` needs no castBridge.
 * Target.obj is typed as {@link AttackTraitObject}.
 */

export type AttackTraitTile = AttackTile & {
  landType: LandType;
};

/** Subtype of {@link AttackWeapon} — adds verse/area-fire fields AttackTrait reads. */
export type AttackTraitWeapon = AttackWeapon & {
  projectileRules: AttackWeapon['projectileRules'] & { isAntiGround?: boolean };
  /** Weapon rules name; same as runtime Weapon.name getter. */
  readonly name: string;
  getCooldownTicks(): number;
  rules: AttackWeapon['rules'] & {
    areaFire: boolean;
    cellRangefinding: boolean;
    damage?: number;
    drainWeapon?: boolean;
    fireOnce: boolean;
    iniRange: number;
    neverUse: boolean;
    spawner: boolean;
  };
  warhead: {
    rules: AttackWeapon['warhead']['rules'] &
      RangeWeapon['warhead']['rules'] & {
        bombDisarm: boolean;
        electricAssault: boolean;
        ivanBomb: boolean;
        name: string;
        nukeMaker: boolean;
        temporal: boolean;
        verses: Map<ArmorType, number>;
        wall: boolean;
      };
  };
};

/** Subtype of {@link AttackObject} with AttackTrait scan/retaliate bags. */
export type AttackTraitObject = AttackObject & GarrisonAdmissionUnit & {
  id: number;
  ammoTrait?: { ammo: number };
  armedTrait: AttackObject['armedTrait'] & {
    getDeployFireWeapon(): AttackTraitWeapon | undefined;
    /** Game rules used by Weapon.factory for occupy / elite loadouts. */
    rules: WeaponGameRules;
    /** Same factory path as ArmedTrait primary/secondary — returns runtime Weapon. */
    createWeaponByName(name: string, type: import('../../WeaponType').WeaponType): AttackTraitWeapon;
  };
  attackTrait?: AttackObject['attackTrait'] & Pick<AttackTrait, 'selectWeaponVersus'> & {
    currentTarget: AttackTraitTarget | undefined;
  };
  centerTile: AttackTraitTile;
  /** Weapon.factory / muzzle math — Building & Unit both expose crate firepower. */
  crateBonuses: { firepower: number };
  deployerTrait?: { isDeployed(): boolean };
  disguiseTrait?: {
    getDisguise(): AttackTraitObject | undefined;
    hasTerrainDisguise(): boolean;
  };
  garrisonTrait?: NonNullable<GarrisonAdmissionTarget['garrisonTrait']> & {
    isOccupied(): boolean;
    canYuriOccupyFire(): boolean;
    syncCombatDamage(combatDamage: {
      occupyWeaponRange: number | undefined;
      occupyDamageMultiplier: number | undefined;
      occupyRofMultiplier: number | undefined;
    }): void;
    getFiringOccupyWeaponName(): string | undefined;
    isOccupyRearming(tick: number): boolean;
    occupyWeaponRange: number | undefined;
    occupyDamageMultiplier: number;
    occupyRofMultiplier: number;
  };
  guardArea?: {
    /** Scenario Mission=Guard is stationary combat, unlike AreaGuard. */
    holdGround?: boolean;
    onBridge: boolean;
    tile: AttackTraitTile;
  };
  guardMode: boolean;
  healthTrait: {
    getHitPoints(): number;
    getProjectedHitPoints(): number;
    health: number;
    maxHitPoints: number;
  };
  mindControllerTrait?: { isAtCapacity(): boolean };
  /** Presence bag — AttackTrait only tests truthiness (+ zone !== Air). */
  missileSpawnTrait?: AttackTraitMissileSpawnTrait;
  moveTrait: AttackObject['moveTrait'] & {
    isDisabled(): boolean;
    isIdle(): boolean;
    lastMoveResult: number | undefined;
  };
  name: string;
  onBridge: boolean;
  overpoweredTrait?: { getWeapon(): AttackTraitWeapon | undefined };
  owner: AttackObject['owner'] & AttackTraitOwner;
  primaryWeapon: AttackTraitWeapon | undefined;
  /** Weapon.factory muzzle / foundation center (leptons). */
  getFoundationCenterOffset(): { x: number; y: number };
  resetGuardModeToIdle(): void;
  stance: StanceType;
  tileElevation: number;
  rules: AttackObject['rules'] & {
    canC4?: boolean;
    resourceDestination?: boolean;
    resourceGatherer?: boolean;
    airRangeBonus: number;
    armor: ArmorType;
    attackFriendlies?: boolean;
    balloonHover: boolean;
    canPassiveAquire: boolean;
    capturable?: boolean;
    canRetaliate: boolean;
    civilian: boolean;
    cost: number;
    deployFire: boolean;
    engineer?: boolean;
    invisibleInGame?: boolean;
    legalTarget?: boolean;
    firesPrimaryOnDeploy?: boolean;
    detectDisguise: boolean;
    distributedFire: boolean;
    drainable?: boolean;
    guardRange: number;
    harvester: boolean;
    insignificant: boolean;
    ini: Pick<IniValueReader, 'getNumber'>;
    landTargeting: LandTargeting;
    manualReload: boolean;
    missileSpawn: boolean;
    movementZone: MovementZone;
    needsEngineer: boolean;
    opportunityFire: boolean;
    specialThreatValue: number;
    threatPosed: number;
    vhpScan: VhpScan;
  };
  secondaryWeapon: AttackTraitWeapon | undefined;
  sight: number;
  tile: AttackTraitTile;
  tntChargeTrait?: {
    getChargeOwner(): unknown;
    getTicksLeft(): number;
    hasCharge(): boolean;
  };
  unitOrderTrait: AttackObject['unitOrderTrait'] & {
    addTask(task: Task<AttackTraitObject>): void;
    addTasks(...tasks: Task<AttackTraitObject>[]): void;
    getCurrentTask(): Task<AttackTraitObject> | undefined;
    getTasks(): Task<AttackTraitObject>[];
    hasTasks(): boolean;
    onTick(object: AttackTraitObject, game: AttackTraitGame): void;
    [NotifyTick.onTick](object: AttackTraitObject, game: AttackTraitGame): void;
  };
  warpedOutTrait: AttackObject['warpedOutTrait'] & { isActive(): boolean };
  zone: ZoneType;
  isAircraft(): boolean;
  isBridge(): boolean;
  isBuilding(): boolean;
  isInfantry(): boolean;
  isOverlay(): boolean;
  isTechno(): boolean;
  isTiberium(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
  isSpawned: boolean;
};

/** Presence bag for missile-spawn units (AttackTrait only tests truthiness). */
export interface AttackTraitMissileSpawnTrait {}

export interface AttackTraitOwner extends GarrisonAdmissionHouse {
  aiTriggerDifficulty?: NativeAiDifficulty;
  production?: Pick<InstanceType<typeof import('../../player/production/Production').Production>, 'getObjectCost'>;
  nativeHouseDifficulty?: { destroyWalls: boolean };
  scenarioPlayerControl?: boolean;
  country: { side: number; rules?: { multiplayPassive?: boolean } };
  isCombatant(): boolean;
  isNeutral: boolean;
  /** Present only on map-defined campaign Houses. */
  scenarioHouseName?: string;
  /** RA2 House.IQ; zero leaves a scenario House passive/special-purpose. */
  scenarioIq?: number;
  sharedDetectDisguiseTrait?: {
    has(target: AttackTraitObject): boolean;
  };
}

/** Subtype of {@link AttackTarget}; obj narrowed to AttackTraitObject. */
export type AttackTraitTarget = Omit<AttackTarget, 'obj' | 'tile'> & {
  obj: AttackTraitObject | undefined;
  tile: AttackTraitTile;
};

/** AttackTask instance is the createAttackTask product (Task&lt;AttackObject&gt;). */
export type AttackTraitTask = Task<AttackTraitObject> & {
  target?: AttackTraitObject;
  weapon?: AttackTraitWeapon;
};

export interface AttackTraitTileOccupation {
  calculateTilesForGameObject(tile: AttackTraitTile, object: AttackTraitObject): AttackTraitTile[];
  getBridgeOnTile(tile: AttackTraitTile): { isHighBridge(): boolean; tileElevation: number } | undefined;
}

export interface AttackTraitTileCollection {
  getByMapCoords(x: number, y: number): AttackTraitTile | undefined;
}

/**
 * Subtype of {@link AttackGame}. Method syntax keeps createTarget/isValidTarget
 * bivariant so AttackTraitObject params stay compatible with AttackGame.
 */
export interface AttackTraitGame extends AttackGame {
  gameOpts?: { campaignId?: string; gameMode?: number };
  scenarioTeamRuntime?: {
    getNativeAiEnemy(owner: object): object | undefined;
    getNativeAirTargets?(cell: { rx: number; ry: number }, radius: number): Iterable<object>;
    getNativeCombatZone?(object: object): ZoneType | undefined;
    getNativeEngineerLostBuilding?(owner: AttackTraitOwner, unit: AttackTraitObject): object | undefined;
    getScenarioTeamCombatFlags?(member: object): { aggressive: boolean; suicide: boolean; baseDefense?: boolean } | undefined;
  };
  alliances: { areAllied(first: AttackTraitOwner, second: AttackTraitOwner): boolean };
  areFriendly(first: AttackTraitObject, second: AttackTraitObject): boolean;
  createTarget(target: AttackTraitObject | undefined, tile: AttackTraitTile): AttackTraitTarget;
  isValidTarget(target: AttackTraitObject | undefined): boolean;
  map: AttackGame['map'] & {
    tiles: AttackTraitTileCollection;
    getNativeMovementZoneId?(tile: { rx: number; ry: number }, movementZone: MovementZone, checkBridge: boolean): number | undefined;
    technosByTile: {
      queryRange(range: unknown): Iterable<AttackTraitObject>;
    };
  };
  rules: AttackGame['rules'] &
    RangeRules & {
      audioVisual?: { conditionRed?: number };
      elevationModel: RangeRules['elevationModel'] & { bonusCap: number };
      general: AttackGame['rules']['general'] & {
        guardAreaTargetingDelay: number;
        normalTargetingDelay: number;
        paradrop: { paradropPlane: string };
        threat: Pick<InstanceType<typeof ThreatRules>,
          | 'myEffectivenessCoefficientDefault'
          | 'targetDistanceCoefficientDefault'
          | 'targetEffectivenessCoefficientDefault'
          | 'targetSpecialThreatCoefficientDefault'
          | 'targetStrengthCoefficientDefault'
          | 'enemyHouseThreatBonus'
          | 'getNativeCoefficients'
        >;
      };
    };
}

export interface AttackTraitRangeHelper {
  distance2(source: AttackTraitObject, target: AttackTraitObject): number;
  distance3(source: AttackTraitObject, target: AttackTraitObject): number;
  isInRange(
    source: AttackTraitObject,
    target: AttackTraitObject,
    minRange: number,
    range: number,
    cellRangefinding: boolean,
  ): boolean;
  isInRange2(
    source: AttackTraitTile,
    target: AttackTraitObject,
    minRange: number,
    range: number,
  ): boolean;
  isInWeaponRange(
    source: AttackTraitObject,
    target: AttackTraitObject,
    weapon: AttackTraitWeapon,
    rules: AttackTraitGame['rules'],
  ): boolean;
  tileDistance(source: AttackTraitObject, target: AttackTraitObject): number;
}

export interface AttackTraitLosHelper {
  hasLineOfSight(
    source: AttackTraitObject,
    target: AttackTraitObject,
    weapon: AttackTraitWeapon,
  ): boolean;
}

export interface AttackTraitScanResult {
  garrison?: boolean;
  target?: AttackTraitObject;
  wallTile?: AttackTraitTile;
  weapon?: AttackTraitWeapon;
}
