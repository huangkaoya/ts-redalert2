import { Coords } from '../../Coords';
import { Vector2 } from '../../math/Vector2';
import { MovementZone } from '../../type/MovementZone';
import { isBetween } from '../../../util/math';
import { ZoneType } from './ZoneType';
import type { MapTilePosition, MapTilePosition3d } from '../../map/TileTypes';

/** Unique tile identity — alias of {@link MapTilePosition3d}, not a parallel duck. */
export type RangeTile = MapTilePosition3d;

export interface RangeWorldPosition {
  x: number;
  y: number;
  z: number;
  distanceTo(other: Pick<RangeWorldPosition, 'x' | 'y' | 'z'>): number;
}

export interface RangeVector3 extends RangeWorldPosition {
  addScalar(value: number): RangeVector3;
}

export interface RangeGameObject {
  position: {
    worldPosition: RangeWorldPosition;
    tileElevation: number;
    getMapPosition(): RangeMapPosition;
  };
  tile: RangeTile;
  rules: {
    movementZone: MovementZone;
    airRangeBonus: number;
  };
  zone: ZoneType;
  getFoundation(): { width: number; height: number };
  isBuilding(): boolean;
  isTechno(): boolean;
  isUnit(): boolean;
}

export interface RangeMapPosition {
  x: number;
  y: number;
  multiplyScalar(value: number): RangeMapPosition;
}

export interface RangeWeapon {
  minRange: number;
  range: number;
  rules: {
    cellRangefinding: boolean;
    limboLaunch: boolean;
  };
  projectileRules: {
    arcing: boolean;
    isAntiAir: boolean;
    subjectToElevation: boolean;
    vertical: boolean;
  };
  warhead: {
    rules: {
      ivanBomb: boolean;
    };
  };
}

export interface RangeRules {
  elevationModel: {
    getBonus(sourceElevation: number, targetElevation: number): number;
  };
}

export interface RangeTileOccupation<Tile extends MapTilePosition = MapTilePosition> {
  calculateTilesForGameObject(tile: Tile, object: { tile: MapTilePosition }): Tile[];
}

export type RangeLocation = RangeGameObject | RangeTile | RangeVector3 | RangeBuildingLike;
type RangeTileLocation = RangeGameObject | RangeTile | MapTilePosition;
/** Building-like target: has a tile; optional position enables multi-tile occupation queries. */
export type RangeBuildingLike = { tile: MapTilePosition; position?: unknown };
/** Tile-range inputs used by enter/move tasks and combat. */
export type RangeTileInput = RangeTileLocation | MapTilePosition[] | RangeTile[] | RangeBuildingLike;
/** Concrete Vector2 class instance (not the structural ThreeVector2Like alias). */
export type RangeVector2 = InstanceType<typeof Vector2>;

const isPositioned = (value: unknown): value is RangeGameObject =>
  typeof value === 'object' && value !== null && (value as { position?: unknown }).position !== undefined;
const isVector3 = (value: unknown): value is RangeVector3 =>
  typeof value === 'object' && value !== null && (value as { addScalar?: unknown }).addScalar !== undefined;
const isTilePosition = (value: unknown): value is MapTilePosition =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as MapTilePosition).rx === 'number' &&
  typeof (value as MapTilePosition).ry === 'number' &&
  !('tile' in value);

export class RangeHelper {
  constructor(private readonly tileOccupation: RangeTileOccupation) {}

  isInWeaponRange(
    source: RangeGameObject,
    target: RangeLocation,
    weapon: RangeWeapon,
    rules: RangeRules,
    firingSource?: RangeLocation,
    rangeBonus = 0,
  ): boolean {
    const actualSource = firingSource ?? source;
    if (weapon.rules.limboLaunch && Math.abs(this.getElevation(actualSource) - this.getElevation(target)) > 2) return false;
    const { minRange, range } = this.computeWeaponRangeVsTarget(actualSource, target, weapon, rules);
    const maxRange = range + rangeBonus;
    if (weapon.rules.cellRangefinding) {
      // CanFireAt snaps the firing point to its cell. InRange uses the
      // target's coordinates, including a building's foundation center.
      const cellSize = Coords.LEPTONS_PER_TILE;
      const firingPoint = this.getGroundPosition(actualSource);
      firingPoint.set(
        (Math.trunc(firingPoint.x / cellSize) + 0.5) * cellSize,
        (Math.trunc(firingPoint.y / cellSize) + 0.5) * cellSize,
      );
      return isBetween(firingPoint.distanceTo(this.getGroundPosition(target)) / cellSize, minRange, maxRange);
    }
    return source.isUnit() && source.rules.movementZone === MovementZone.Fly
      ? this.isInRange2(actualSource, target, minRange, maxRange)
      : this.isInRange3(actualSource, target, minRange, maxRange);
  }

  computeWeaponRangeVsTarget(source: RangeLocation, target: RangeLocation, weapon: RangeWeapon, rules: RangeRules): { minRange: number; range: number } {
    let bonus = 0;
    if (
      isPositioned(target) &&
      target.isBuilding() &&
      !weapon.projectileRules.arcing &&
      !weapon.projectileRules.vertical
    ) {
      const foundation = target.getFoundation();
      if (weapon.rules.cellRangefinding || !weapon.warhead.rules.ivanBomb || foundation.width + foundation.height <= 2) {
        bonus += (foundation.width + foundation.height) / 4;
      }
    }
    if (!weapon.projectileRules.subjectToElevation || (weapon.projectileRules.arcing && !isPositioned(target))) {
      // Preserve the baseline's short-circuit shape: the elevation bonus is intentionally omitted here.
    } else {
      const sourceElevation = this.getElevation(source);
      const targetElevation = this.getElevation(target);
      if (targetElevation < sourceElevation) bonus += rules.elevationModel.getBonus(sourceElevation, targetElevation);
    }
    if (
      weapon.projectileRules.isAntiAir &&
      isPositioned(source) &&
      source.isTechno() &&
      isPositioned(target) &&
      target.isUnit() &&
      target.zone === ZoneType.Air
    )
      bonus += source.rules.airRangeBonus;
    return { minRange: weapon.minRange, range: weapon.range + bonus };
  }

  isInRange(source: RangeLocation, target: RangeLocation, minRange: number, maxRange: number, cellRangefinding = false): boolean {
    return cellRangefinding
      ? this.isInTileRange(source as RangeTileInput, target as RangeTileInput, minRange, maxRange)
      : isPositioned(source) && source.isUnit() && source.rules.movementZone === MovementZone.Fly
        ? this.isInRange2(source, target, minRange, maxRange)
        : this.isInRange3(source, target, minRange, maxRange);
  }

  isInRange3(source: RangeLocation, target: RangeLocation, minRange: number, maxRange: number): boolean {
    return isBetween(this.distance3(source, target) / Coords.LEPTONS_PER_TILE, minRange, maxRange);
  }

  isInRange2(source: RangeLocation, target: RangeLocation, minRange: number, maxRange: number): boolean {
    return isBetween(this.distance2(source, target) / Coords.LEPTONS_PER_TILE, minRange, maxRange);
  }

  distance3(source: RangeLocation, target: RangeLocation): number {
    return this.getWorldPosition(source).distanceTo(this.getWorldPosition(target));
  }

  distance2(source: RangeLocation, target: RangeLocation): number {
    return this.getGroundPosition(source).distanceTo(this.getGroundPosition(target));
  }

  isInTileRange(source: RangeTileInput, target: RangeTileInput, minRange: number, maxRange: number): boolean {
    const distance =
      !Array.isArray(source) && !Array.isArray(target) && isPositioned(target) && target.isUnit()
        ? this.getTileCenter(this.toTileLocation(source)).distanceTo(target.position.getMapPosition().multiplyScalar(1 / Coords.LEPTONS_PER_TILE))
        : this.tileDistance(source, target);
    return isBetween(distance, minRange, maxRange);
  }

  tileDistance(source: RangeTileInput, target: RangeTileInput): number {
    const sourceTiles = this.resolveTiles(source);
    const targetTiles = this.resolveTiles(target);
    const sourcePosition = this.newVector2();
    const targetPosition = this.newVector2();
    let distance = Number.POSITIVE_INFINITY;
    for (const sourceTile of sourceTiles)
      for (const targetTile of targetTiles) {
        const tileDistance = sourcePosition.set(sourceTile.rx, sourceTile.ry).distanceTo(targetPosition.set(targetTile.rx, targetTile.ry));
        if (tileDistance <= distance) distance = tileDistance;
      }
    return distance;
  }

  private resolveTiles(input: RangeTileInput): MapTilePosition[] {
    if (Array.isArray(input)) return input;
    if (isPositioned(input)) return this.tileOccupation.calculateTilesForGameObject(input.tile, input);
    if (isTilePosition(input)) return [input];
    return this.tileOccupation.calculateTilesForGameObject(input.tile, input);
  }

  private toTileLocation(input: RangeTileInput): RangeTileLocation {
    if (Array.isArray(input)) return input[0];
    if (isPositioned(input) || isTilePosition(input)) return input;
    return input.tile;
  }

  private getElevation(location: RangeLocation): number {
    if (isPositioned(location)) return location.position.tileElevation + location.tile.z;
    if (isVector3(location)) return location.y;
    if ('tile' in location && location.tile && typeof (location.tile as RangeTile).z === 'number')
      return (location.tile as RangeTile).z;
    return (location as RangeTile).z;
  }

  private getWorldPosition(location: RangeLocation): RangeWorldPosition {
    if (isPositioned(location)) return location.position.worldPosition;
    if (isVector3(location)) return location;
    if ('tile' in location && location.tile) {
      const tile = location.tile as RangeTile;
      return Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z ?? 0) as RangeWorldPosition;
    }
    const tile = location as RangeTile;
    return Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z) as RangeWorldPosition;
  }

  private getGroundPosition(location: RangeLocation): RangeVector2 {
    if (isPositioned(location)) return this.newVector2(location.position.worldPosition.x, location.position.worldPosition.z);
    if (isVector3(location)) return this.newVector2(location.x, location.z);
    if ('tile' in location && location.tile && typeof location.tile.rx === 'number')
      return this.newVector2(location.tile.rx + 0.5, location.tile.ry + 0.5).multiplyScalar(Coords.LEPTONS_PER_TILE);
    return this.newVector2((location as RangeTile).rx + 0.5, (location as RangeTile).ry + 0.5).multiplyScalar(
      Coords.LEPTONS_PER_TILE,
    );
  }

  private getTileCenter(location: RangeTileLocation): RangeVector2 {
    const tile = isPositioned(location) ? location.tile : location;
    return this.newVector2((tile as MapTilePosition).rx + 0.5, (tile as MapTilePosition).ry + 0.5);
  }

  private newVector2(x?: number, y?: number): RangeVector2 {
    return new Vector2(x, y);
  }
}
