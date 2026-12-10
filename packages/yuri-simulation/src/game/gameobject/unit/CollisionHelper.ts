import { TerrainType } from '../../../engine/type/TerrainType';
import { LandType } from '../../type/LandType';
import { CollisionType } from './CollisionType';
import { ZoneType } from './ZoneType';
import type { MapLandTile, MapTilePosition3d } from '../../map/TileTypes';

export interface CollisionTile extends MapTilePosition3d, MapLandTile {
  terrainType: TerrainType;
}

export interface CollisionPosition<Tile extends CollisionTile> {
  tile: Tile;
  tileElevation: number;
}

export interface CollisionBridge<Tile extends CollisionTile> {
  tile: Tile;
  tileElevation: number;
  position?: { worldPosition: ThreeVector3Like };
  isHighBridge(): boolean;
  isLowBridge(): boolean;
}

export interface CollisionGameObject<Tile extends CollisionTile, Owner = unknown> {
  tile: Tile;
  tileElevation: number;
  owner: Owner;
  zone: ZoneType;
  isDestroyed: boolean;
  wallTrait?: unknown;
  position?: { worldPosition: ThreeVector3Like };
  isOverlay(): boolean;
  isBridge(): boolean;
  isTechno(): boolean;
  isUnit(): boolean;
  /** Present on bridge overlays — optional so plain objects stay assignable. */
  isHighBridge?(): boolean;
  isLowBridge?(): boolean;
}

/** Overlay bridge objects — GameObject surface plus required bridge elevation API. */
export type CollisionBridgeObject<Tile extends CollisionTile, Owner = unknown> = Omit<
  CollisionGameObject<Tile, Owner>,
  'isHighBridge' | 'isLowBridge'
> &
  CollisionBridge<Tile>;

export interface CollisionTileOccupation<Tile extends CollisionTile, Owner = unknown> {
  getObjectsOnTile(tile: Tile): Iterable<CollisionGameObject<Tile, Owner>>;
  getBridgeOnTile(tile: Tile): CollisionBridge<Tile> | undefined;
}

export interface CollisionOptions<Owner> {
  cliffs: boolean;
  ground: boolean;
  shore: boolean;
  walls: boolean;
  units: false | ((owner: Owner) => boolean);
}

export interface CollisionResult<Target = unknown> {
  type: CollisionType;
  target?: Target;
}

let __export_CollisionHelper: typeof i;
class i<Tile extends CollisionTile = CollisionTile, Owner = unknown> {
  private readonly tileOccupation: CollisionTileOccupation<Tile, Owner>;

  constructor(tileOccupation: CollisionTileOccupation<Tile, Owner>) {
    this.tileOccupation = tileOccupation;
  }

  checkCollisions(
    position: CollisionPosition<Tile>,
    previousPosition: CollisionPosition<Tile>,
    options: CollisionOptions<Owner>,
  ): CollisionResult<CollisionGameObject<Tile, Owner> | CollisionBridge<Tile>> {
    let bridge: CollisionGameObject<Tile, Owner> | undefined;
    let wall: CollisionGameObject<Tile, Owner> | undefined;
    let techno: CollisionGameObject<Tile, Owner> | undefined;
    const tile = position.tile;
    for (const gameObject of this.tileOccupation.getObjectsOnTile(tile)) {
      (gameObject.isOverlay() && gameObject.isBridge() && (bridge = gameObject),
        gameObject.isOverlay() && gameObject.wallTrait && (wall = gameObject),
        gameObject.isTechno() && !gameObject.isDestroyed && (techno = gameObject));
    }
    if (options.walls) {
      if (position.tileElevation <= 2 && tile.landType === LandType.Wall)
        return {
          type: CollisionType.Wall,
          target: wall,
        };
      if (
        options.units &&
        techno?.tile === tile &&
        (!techno.isUnit() || techno.zone === ZoneType.Ground) &&
        position.tileElevation <= 1.1 &&
        options.units(techno.owner)
      )
        return {
          type: CollisionType.Wall,
          target: techno,
        };
    }
    if (options.shore && tile.landType !== LandType.Water)
      return {
        type: CollisionType.Shore,
      };
    if (options.ground && position.tileElevation < 0)
      return {
        type: CollisionType.Ground,
      };
    const currentElevation = position.tileElevation + tile.z;
    const previousElevation = previousPosition.tileElevation + previousPosition.tile.z;
    if (bridge?.isHighBridge()) {
      const bridgeElevation = bridge.tile.z + bridge.tileElevation;
      if (
        (bridgeElevation < previousElevation && currentElevation <= bridgeElevation) ||
        (previousElevation < bridgeElevation && bridgeElevation - 1 <= currentElevation)
      )
        return previousElevation < bridgeElevation
          ? {
              type: CollisionType.UnderBridge,
              target: bridge,
            }
          : {
              type: CollisionType.OnBridge,
              target: bridge,
            };
    } else if (bridge?.isLowBridge() && options.shore)
      return {
        type: CollisionType.UnderBridge,
        target: bridge,
      };
    if (options.cliffs) {
      const elevationChange = tile.z - previousPosition.tile.z;
      if (position.tileElevation < 0 && 4 <= elevationChange)
        return {
          type: CollisionType.Cliff,
        };
    }
    return {
      type: CollisionType.None,
    };
  }

  computeDetonationZone(tile: Tile, tileElevation: number, collisionType: CollisionType): ZoneType {
    const bridge = this.tileOccupation.getBridgeOnTile(tile);
    return collisionType === CollisionType.None && tileElevation > 1.5 + (bridge?.tileElevation ?? 0)
      ? ZoneType.Air
      : (bridge && 1.5 < tileElevation) || tile.terrainType !== TerrainType.Water || bridge?.isLowBridge()
        ? ZoneType.Ground
        : ZoneType.Water;
  }
}
__export_CollisionHelper = i;
export { __export_CollisionHelper as CollisionHelper };
