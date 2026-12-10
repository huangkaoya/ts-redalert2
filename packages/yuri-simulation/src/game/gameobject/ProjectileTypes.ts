import type { WarheadDebrisGame } from './common/WarheadDebris';
import type { MindControlTargetFacts } from './trait/MindControlTypes';
import type { GameObjectBase } from "./GameObject";
import type { MapTilePosition } from "../map/TileTypes";
import type { ProjectileRules } from "../rules/ProjectileRules";
import type { WarheadRulesInstance as WarheadRules } from "../rules/WarheadRules";
import type { LocomotorType } from "../type/LocomotorType";
import type { WeaponType } from "../WeaponType";
import type { Vector2 } from "../math/Vector2";
import type { Vector3 } from "../math/Vector3";
import type {
  CollisionTile,
  CollisionTileOccupation,
} from "./unit/CollisionHelper";
import type { CollisionType } from "./unit/CollisionType";
import type { RangeRules, RangeTileOccupation } from "./unit/RangeHelper";
import type { ZoneType } from "./unit/ZoneType";

export type ProjectileVector = Vector3;
export type ProjectileVector2 = Vector2;

export type ProjectileTile = CollisionTile & { onBridgeLandType?: number };

export interface ProjectileTileOccupation {
  calculateTilesForGameObject(
    tile: MapTilePosition,
    object: { tile: MapTilePosition },
  ): MapTilePosition[];
  getBridgeOnTile(
    tile: ProjectileTile,
  ): { isHighBridge(): boolean; tileElevation: number } | undefined;
  getGroundObjectsOnTile(tile: ProjectileTile): ProjectileUnit[];
  getObjectsOnTileByLayer(
    tile: ProjectileTile,
    layer: number,
  ): ProjectileUnit[];
  isTileOccupiedBy(tile: ProjectileTile, object: ProjectileUnit): boolean;
}

/** Shared runtime tile-occupation contract for range/collision helpers. */
export type ProjectileRuntimeTileOccupation = RangeTileOccupation &
  CollisionTileOccupation<CollisionTile, ProjectilePlayer> &
  ProjectileTileOccupation;

export interface ProjectilePosition {
  clone(): ProjectilePosition;
  getMapPosition(): ThreeVector2Like | undefined;
  moveByLeptons(x: number, y: number): void;
  moveByLeptons3(offset: ProjectileVector): void;
  moveToLeptons(position: { x: number; y: number }): void;
  moveToTileCoords(x: number, y: number): void;
  subCell: number;
  tile: ProjectileTile;
  tileElevation: number;
  worldPosition: ProjectileVector & { toArray(): number[] };
}

export type ParsedProjectileRules = Omit<
  InstanceType<typeof ProjectileRules>,
  | "acceleration"
  | "arcing"
  | "courseLockDuration"
  | "detonationAltitude"
  | "firersPalette"
  | "flakScatter"
  | "inaccurate"
  | "inviso"
  | "isAntiAir"
  | "isAntiGround"
  | "level"
  | "rot"
  | "iniRot"
  | "shadow"
  | "shrapnelCount"
  | "subjectToCliffs"
  | "subjectToElevation"
  | "subjectToWalls"
  | "vertical"
> & {
  acceleration: number;
  arcing: boolean;
  courseLockDuration: number;
  detonationAltitude: number;
  firersPalette: boolean;
  flakScatter: boolean;
  inaccurate: boolean;
  inviso: boolean;
  isAntiAir: boolean;
  isAntiGround: boolean;
  level: boolean;
  rot: number;
  iniRot: number;
  shadow: boolean;
  shrapnelCount: number;
  subjectToCliffs: boolean;
  subjectToElevation: boolean;
  subjectToWalls: boolean;
  vertical: boolean;
  uiName: string;
};

export interface ProjectileObjectArt {
  imageName: string;
}

export interface ProjectileVeteranTrait {
  getVeteranDamageMultiplier(): number;
}

export interface ProjectileUnit extends MindControlTargetFacts {
  direction: number;
  disguiseTrait?: {
    disguiseAs(
      target: ProjectileUnit,
      source: ProjectileUnit,
      game: ProjectileGame,
    ): void;
  };
  healthTrait?: { projectDamage(damage: number): void };
  invulnerableTrait: { isActive(): boolean };
  isAircraft(): boolean;
  isBuilding(): boolean;
  isCrashing: boolean;
  isDestroyed: boolean;
  isInfantry(): boolean;
  isSpawned: boolean;
  isTechno(): boolean;
  isTerrain(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
  mindControllerTrait?: {
    canControl(target: MindControlTargetFacts): boolean;
    control(target: ProjectileUnit, game: ProjectileGame): void;
  };
  locomotorLiftTrait?: {
    updateTarget(
      target: ProjectileUnit | undefined,
      strength: number,
      locomotor: LocomotorType | undefined,
      game: ProjectileGame,
    ): void;
  };
  moveTrait: { isMoving(): boolean; velocity: ProjectileVector };
  name: string;
  onBridge: boolean;
  overpoweredTrait?: { chargeFrom(source: ProjectileUnit): void };
  owner: ProjectilePlayer;
  parasiteableTrait?: {
    beingBoarded: boolean;
    infest(source: ProjectileUnit, weapon: ProjectileWeapon): void;
  };
  position: ProjectilePosition;
  rules: {
    deathWeaponDamageModifier: number;
    movementZone: number;
    size: number;
    speed: number;
    speedType: number;
    spawned: boolean;
    typeImmune: boolean;
  };
  stance: number;
  temporalTrait?: {
    updateTarget(
      target: ProjectileUnit,
      weapon: ProjectileWeapon,
      game: ProjectileGame,
    ): void;
  };
  tile: ProjectileTile;
  tntChargeTrait?: {
    hasCharge(): boolean;
    removeCharge(): void;
    setCharge(
      delay: number,
      tick: number,
      source: { obj: ProjectileUnit | undefined; player: ProjectilePlayer },
    ): void;
  };
  type: number;
  unitOrderTrait: { addTask(task: unknown): void; hasTasks(): boolean };
  veteranLevel: number;
  veteranTrait?: ProjectileVeteranTrait;
  warpedOutTrait: { isInvulnerable(): boolean };
  zone: ZoneType;
}

export interface ProjectilePlayer {
  removeOwnedObject(object: ProjectileUnit): void;
}

export interface ProjectileTarget {
  getWorldCoords(): ProjectileVector;
  obj?: ProjectileUnit;
  tile: ProjectileTile;
}

export interface ProjectileWarhead {
  canDamage(
    target: ProjectileUnit,
    tile: ProjectileTile,
    zone: ZoneType,
  ): boolean;
  computeDamage(
    damage: number,
    target: ProjectileUnit,
    game: ProjectileGame,
  ): number;
  detonate(
    game: ProjectileGame,
    damage: number,
    tile: ProjectileTile,
    elevation: number,
    position: ProjectileVector,
    zone: ZoneType,
    collision: CollisionType,
    target: ProjectileTarget,
    source: ProjectileDamageSource,
    special: number,
    impactAnimation: string | undefined,
  ): boolean;
  inflictDamage(
    damage: number,
    target: ProjectileUnit,
    source: ProjectileDamageSource,
    game: ProjectileGame,
    secondary?: boolean,
  ): void;
  rules: {
    bombDisarm: boolean;
    electricAssault: boolean;
    isLocomotor: boolean;
    locomotor?: LocomotorType;
    ivanBomb: boolean;
    makesDisguise: boolean;
    mindControl: boolean;
    nukeMaker: boolean;
    minDebris: number;
    maxDebris: number;
    debrisTypes: string[];
    debrisMaximums: number[];
    parasite: boolean;
    sonic: boolean;
    temporal: boolean;
  };
}

export interface ProjectileWeapon {
  name: string;
  projectile: string;
  projectileRules: ParsedProjectileRules;
  range: number;
  minimumRange: number;
  rules: {
    ambientDamage: number;
    damage: number;
    isSonic: boolean;
    limboLaunch: boolean;
  };
  speed: number;
  type: WeaponType;
  warhead: ProjectileWarhead;
}

export interface ProjectileCollisionResult {
  target?: ProjectileUnit;
  type: CollisionType;
}

export interface ProjectileCollisionHelper {
  checkCollisions(
    position: ProjectilePosition,
    previousPosition: ProjectilePosition,
    options: {
      cliffs: boolean;
      ground: boolean;
      shore: boolean;
      units: boolean | ((player: ProjectilePlayer) => boolean);
      walls: boolean;
    },
  ): ProjectileCollisionResult;
  computeDetonationZone(
    tile: ProjectileTile,
    elevation: number,
    collision: CollisionType,
  ): ZoneType;
}

export interface ProjectileTileOccupation {
  getBridgeOnTile(
    tile: ProjectileTile,
  ): { isHighBridge(): boolean; tileElevation: number } | undefined;
  getObjectsOnTileByLayer(
    tile: ProjectileTile,
    layer: number,
  ): ProjectileUnit[];
  isTileOccupiedBy(tile: ProjectileTile, object: ProjectileUnit): boolean;
}

export interface ProjectileMap {
  getGroundObjectsOnTile(tile: ProjectileTile): ProjectileUnit[];
  getTileZone(tile: ProjectileTile): ZoneType;
  isWithinHardBounds(position: ProjectileVector): boolean;
  mapBounds: {
    isWithinBounds(tile: ProjectileTile): boolean;
    isWithinHardBounds(position: ProjectileVector): boolean;
  };
  terrain: {
    findObstacles(
      position: { onBridge: unknown; tile: ProjectileTile },
      object: ProjectileUnit,
    ): unknown[];
    getPassableSpeed(
      tile: ProjectileTile,
      speedType: number,
      infantry: boolean,
      bridge: boolean,
    ): number;
  };
  tileOccupation: ProjectileRuntimeTileOccupation;
  tiles: { getByMapCoords(x: number, y: number): ProjectileTile | undefined };
}

export interface ProjectileDamageSource {
  firingOccupantId?: number;
  obj: ProjectileUnit | undefined;
  player: ProjectilePlayer;
  weapon: ProjectileWeapon;
}

export interface ProjectileGame extends Omit<WarheadDebrisGame, 'map' | 'rules' | 'spawnObject'> {
  afterTick(action: () => void): void;
  alliances: {
    areAllied(left: ProjectilePlayer, right: ProjectilePlayer): boolean;
  };
  areFriendly(left: ProjectileUnit, right: ProjectileUnit): boolean;
  createLooseProjectile(
    name: string,
    player: ProjectilePlayer,
    target: ProjectileTarget,
  ): ProjectileGameObject;
  createProjectile(
    name: string,
    source: ProjectileUnit,
    weapon: ProjectileWeapon,
    target: ProjectileTarget,
    flag: boolean,
  ): ProjectileGameObject;
  createTarget(
    object: ProjectileUnit | undefined,
    tile: ProjectileTile,
  ): ProjectileTarget;
  currentTick: number;
  destroyObject(object: ProjectileGameObject): void;
  generateRandom(): number;
  generateRandomInt(minimum: number, maximum: number): number;
  isValidTarget(object: ProjectileUnit): boolean;
  map: ProjectileMap;
  rules: RangeRules & {
    audioVisual: WarheadDebrisGame['rules']['audioVisual'] & { gravity: number };
    hasObject: WarheadDebrisGame['rules']['hasObject'];
    combatDamage: {
      ballisticScatter: number;
      ivanDamage: number;
      ivanTimedDelay: number;
      ivanWarhead: string;
    };
    getProjectile(name: string): ParsedProjectileRules;
    getWarhead(name: string): WarheadRules;
    getWeapon(name: string): ProjectileWeapon;
  };
  spawnObject(object: ProjectileGameObject, tile: ProjectileTile): void;
  spawnObject(...args: Parameters<WarheadDebrisGame['spawnObject']>): void;
  unlimboObject(object: ProjectileUnit, tile: ProjectileTile): void;
  unspawnObject(object: ProjectileGameObject): void;
}

export interface ProjectileGameObject extends Omit<
  GameObjectBase<ParsedProjectileRules, ProjectileObjectArt, ProjectileTile>,
  'position'
> {
  baseDamageMultiplier: number;
  direction: number;
  fromObject?: ProjectileUnit;
  fromPlayer: ProjectilePlayer;
  fromWeapon: ProjectileWeapon;
  impactAnim?: string;
  isNuke: boolean;
  isShrapnel: boolean;
  position: ProjectilePosition;
  target: ProjectileTarget;
  tile: ProjectileTile;
  tileElevation: number;
  veteranDamageMult: number;
}

export interface ProjectileBaseObject extends ProjectileGameObject {
  getFoundation(): { height: number; width: number };
  isAircraft(): boolean;
  isBuilding(): boolean;
  isInfantry(): boolean;
  isProjectile(): boolean;
  isTechno(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
  onSpawn(game: ProjectileGame): void;
  update(game: ProjectileGame): void;
}
