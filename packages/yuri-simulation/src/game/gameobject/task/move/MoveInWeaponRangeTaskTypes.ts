import type { LocomotorType } from '../../../type/LocomotorType';
import type { LandType } from '../../../type/LandType';
import type { MovementZone } from '../../../type/MovementZone';
import type { ZoneType } from '../../unit/ZoneType';
import type { MapTilePosition } from '../../../map/TileTypes';
import type { TileFinderBounds } from '../../../map/tileFinder/TileFinderTypes';
import type {
  RangeGameObject,
  RangeRules,
  RangeTileOccupation,
  RangeWeapon,
  RangeWorldPosition,
} from '../../unit/RangeHelper';
import type { LosTileOccupation } from '../../unit/LosHelper';
import type { MoveTaskGame, MoveTaskOptions, MoveTaskTarget } from './MoveTaskTypes';

/** Map tile used by move-into-weapon-range; shared with LosHelper via landType. */
export interface MoveWeaponTile extends MapTilePosition {
  landType: LandType;
  onBridgeLandType?: unknown;
  z: number;
}

export interface MoveWeaponVector2 {
  add(vector: MoveWeaponVector2): this;
  clone(): this;
  copy(vector: Pick<MoveWeaponVector2, 'x' | 'y'>): this;
  floor(): this;
  length(): number;
  multiplyScalar(value: number): this;
  setLength(value: number): this;
  sub(vector: Pick<MoveWeaponVector2, 'x' | 'y'>): this;
  x: number;
  y: number;
}

export interface MoveWeaponVector3 {
  clone(): MoveWeaponVector3;
  negate(): MoveWeaponVector3;
}

export interface MoveWeaponRules {
  airRangeBonus: number;
  balloonHover: boolean;
  fighter: boolean;
  hoverAttack: boolean;
  locomotor: LocomotorType;
  movementZone: MovementZone;
  speedType: unknown;
}

export interface MoveWeaponMoveTrait {
  moveState: number;
}

/**
 * Unit/object facing RangeHelper / LosHelper.
 * Extends {@link RangeGameObject} so range calls need no never bridge.
 */
export interface MoveWeaponObject extends RangeGameObject {
  ammo: number;
  centerTile: MoveWeaponTile;
  direction: number;
  /** Required by {@link MoveTaskMethodUnit} / TaskTarget for MoveTask super.* calls. */
  isSpawned: boolean;
  moveTrait: MoveWeaponMoveTrait;
  onBridge: boolean;
  position: RangeGameObject['position'] & {
    computeSubCellOffset(subCell: number): MoveWeaponVector2;
    desiredSubCell: number;
    getMapPosition(): MoveWeaponVector2;
    getTileOffset(): MoveWeaponVector2;
    subCell: number;
    worldPosition: RangeWorldPosition;
  };
  rules: MoveWeaponRules & RangeGameObject['rules'];
  tile: MoveWeaponTile;
  zone: ZoneType;
  getFoundation(): { height: number; width: number };
  isBuilding(): boolean;
  isInfantry(): boolean;
  isTechno(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
}

export type MoveWeaponTarget = MoveWeaponObject | MoveWeaponTile;

/** Weapon surface shared with RangeHelper + LosHelper (combat move-in-range). */
export interface MoveWeapon extends RangeWeapon {
  projectileRules: RangeWeapon['projectileRules'] & {
    iniRot: number;
    subjectToCliffs: boolean;
    subjectToWalls: boolean;
  };
  rules: RangeWeapon['rules'] & {
    spawner: boolean;
  };
  warhead: {
    rules: RangeWeapon['warhead']['rules'] & {
      wall: boolean;
    };
  };
  getBurstsFired(): number;
}

export interface MoveWeaponRangeHelper {
  computeWeaponRangeVsTarget(
    source: MoveWeaponTile | MoveWeaponObject,
    target: MoveWeaponTarget,
    weapon: MoveWeapon,
    rules: RangeRules,
  ): { minRange: number; range: number };
  isInRange(
    source: MoveWeaponTile | MoveWeaponObject,
    target: MoveWeaponTarget,
    minRange: number,
    range: number,
    cellRangefinding: boolean,
  ): boolean;
  isInRange2(
    source: RangeWorldPosition,
    target: MoveWeaponTarget,
    minRange: number,
    range: number,
  ): boolean;
  isInRange3(
    source: RangeWorldPosition,
    target: MoveWeaponTarget,
    minRange: number,
    range: number,
  ): boolean;
  isInTileRange(source: MoveWeaponTile, target: MoveWeaponTarget, minRange: number, range: number): boolean;
  isInWeaponRange(
    source: MoveWeaponObject,
    target: MoveWeaponTarget,
    weapon: MoveWeapon,
    rules: RangeRules,
    firingSource?: MoveWeaponTile,
  ): boolean;
  tileDistance(source: MoveWeaponTile | MoveWeaponObject, target: MoveWeaponTile): number;
}

export interface MoveWeaponLosHelper {
  hasLineOfSight(source: MoveWeaponTile, target: MoveWeaponTarget, weapon: MoveWeapon): boolean;
}

export interface MoveWeaponMap {
  isWithinBounds(tile: MoveWeaponTile): boolean;
  mapBounds: TileFinderBounds<MoveWeaponTile>;
  terrain: {
    findObstacles(position: { onBridge: boolean; tile: MoveWeaponTile }, object: MoveWeaponObject): unknown[];
    getPassableSpeed(tile: MoveWeaponTile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
  };
  tileOccupation: RangeTileOccupation<MoveWeaponTile> &
    LosTileOccupation & {
      getAirObjectsOnTile(tile: MoveWeaponTile): MoveWeaponObject[];
      isTileOccupiedBy(tile: MapTilePosition, target: MoveTaskTarget | MoveWeaponObject): boolean;
    };
  tiles: {
    getByMapCoords(rx: number, ry: number): MoveWeaponTile | undefined;
    getPlaceholderTile(rx: number, ry: number): MoveWeaponTile;
  };
}

export interface MoveWeaponGame extends MoveTaskGame {
  generateRandomInt(min: number, max: number): number;
  map: MoveWeaponMap & MoveTaskGame['map'];
  rules: RangeRules;
}

export type MoveWeaponMoveOptions = MoveTaskOptions<MoveWeaponObject>;
