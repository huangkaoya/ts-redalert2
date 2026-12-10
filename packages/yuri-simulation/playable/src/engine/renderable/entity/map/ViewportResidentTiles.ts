import { Coords } from '../../../../game/Coords';
import { rampHeights } from '../../../../game/theater/rampHeights';
import type { MapLayerTile } from './MapLayerTypes';

export interface ViewportResidencyCamera {
  projectionMatrix: ThreeMatrix4Like;
  matrixWorld: ThreeMatrix4Like;
}

interface ResidentBox extends ThreeBox3Like {
  min: ThreeVector3Like;
  max: ThreeVector3Like;
  clone(): ResidentBox;
  expandByScalar(amount: number): ResidentBox;
}

export interface ResidentTileChunk<Tile extends MapLayerTile = MapLayerTile> {
  readonly tiles: readonly Tile[];
  readonly entryBounds: ResidentBox;
  readonly retentionBounds: ResidentBox;
}

export interface ResidentTileBounds {
  minimum: Pick<ThreeVector3Like, 'x' | 'y' | 'z'>;
  maximum: Pick<ThreeVector3Like, 'x' | 'y' | 'z'>;
}

interface ResidentFrustum {
  setFromMatrix(matrix: ThreeMatrix4Like): void;
  intersectsBox(box: ThreeBox3Like): boolean;
}

interface ResidentThreeRuntime {
  Box3: new (minimum: ThreeVector3Like, maximum: ThreeVector3Like) => ResidentBox;
  Vector3: new (x: number, y: number, z: number) => ThreeVector3Like;
  Matrix4: new () => ThreeMatrix4Like;
  Frustum: new () => ResidentFrustum;
}

const ThreeRuntime = THREE as never as ResidentThreeRuntime;
export const RESIDENT_TILE_CHUNK_SIZE = 8;
const entryBufferTiles = 0;
const retentionBufferTiles = 1;

/** Stores only tile references and bounds; geometry belongs to resident chunks. */
export class ViewportResidentTiles<Tile extends MapLayerTile = MapLayerTile> {
  readonly chunks: readonly ResidentTileChunk<Tile>[];
  private readonly view = new ThreeRuntime.Matrix4();
  private readonly model = new ThreeRuntime.Matrix4();
  private readonly projectionViewModel = new ThreeRuntime.Matrix4();
  private readonly frustum = new ThreeRuntime.Frustum();
  private previousMatrix: number[] | undefined;

  constructor(
    tiles: { forEach(callback: (tile: Tile) => void): void },
    heightOffset: number,
    getTileBounds?: (tile: Tile) => ResidentTileBounds,
  ) {
    const groups = new Map<string, Tile[]>();
    tiles.forEach((tile) => {
      const key = `${Math.floor(tile.rx / RESIDENT_TILE_CHUNK_SIZE)},${Math.floor(tile.ry / RESIDENT_TILE_CHUNK_SIZE)}`;
      const group = groups.get(key);
      if (group) group.push(tile);
      else groups.set(key, [tile]);
    });
    const worldTileSize = Coords.getWorldTileSize();
    this.chunks = [...groups.values()].map((group): ResidentTileChunk<Tile> => {
      const minimum = new ThreeRuntime.Vector3(Infinity, Infinity, Infinity);
      const maximum = new ThreeRuntime.Vector3(-Infinity, -Infinity, -Infinity);
      for (const tile of group) {
        if (getTileBounds) {
          const bounds = getTileBounds(tile);
          for (const axis of ['x', 'y', 'z'] as const) {
            minimum[axis] = Math.min(minimum[axis], bounds.minimum[axis]);
            maximum[axis] = Math.max(maximum[axis], bounds.maximum[axis]);
          }
          continue;
        }
        const world = Coords.tile3dToWorld(tile.rx, tile.ry, tile.z);
        const heights = rampHeights[tile.rampType];
        if (!heights) throw new Error(`Invalid tile ramp type ${tile.rampType}`);
        minimum.x = Math.min(minimum.x, world.x);
        maximum.x = Math.max(maximum.x, world.x + worldTileSize);
        minimum.z = Math.min(minimum.z, world.z);
        maximum.z = Math.max(maximum.z, world.z + worldTileSize);
        for (const height of heights) {
          const y = Math.fround(Math.fround(Coords.tileHeightToWorld(height)) + (world.y + heightOffset));
          minimum.y = Math.min(minimum.y, y);
          maximum.y = Math.max(maximum.y, y);
        }
      }
      const bounds = new ThreeRuntime.Box3(minimum, maximum);
      return {
        tiles: group,
        entryBounds: bounds.clone().expandByScalar(entryBufferTiles * worldTileSize),
        retentionBounds: bounds.expandByScalar(retentionBufferTiles * worldTileSize),
      };
    });
  }

  select(
    camera: ViewportResidencyCamera,
    root: ThreeObject3DLike,
    resident: ReadonlyMap<ResidentTileChunk<Tile>, unknown>,
  ): ReadonlySet<ResidentTileChunk<Tile>> | undefined {
    this.model.identity();
    this.appendAncestorMatrices(root);
    this.view.getInverse(camera.matrixWorld);
    this.projectionViewModel.identity().multiply(camera.projectionMatrix).multiply(this.view).multiply(this.model);
    const elements = this.projectionViewModel.elements;
    if (this.previousMatrix?.every((value, index) => value === elements[index])) return undefined;
    this.previousMatrix = Array.from(elements);
    this.frustum.setFromMatrix(this.projectionViewModel);
    return new Set(this.chunks.filter((chunk) => this.frustum.intersectsBox(resident.has(chunk) ? chunk.retentionBounds : chunk.entryBounds)));
  }

  private appendAncestorMatrices(object: ThreeObject3DLike): void {
    if (object.parent) this.appendAncestorMatrices(object.parent);
    this.model.multiply(object.matrix);
  }
}
