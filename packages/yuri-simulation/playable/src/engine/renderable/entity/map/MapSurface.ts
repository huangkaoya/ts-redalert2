import { Coords } from '../../../../game/Coords';
import { rampHeights } from '../../../../game/theater/rampHeights';
import { BufferGeometryUtils } from '../../../gfx/BufferGeometryUtils';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import type { MapLayerTile, MapLayerTileCollection } from './MapLayerTypes';
import { ViewportResidentTiles, type ResidentTileChunk, type ViewportResidencyCamera } from './ViewportResidentTiles';

export const MAGIC_OFFSET = 0.05;

interface MapSurfaceMap {
  tiles: MapLayerTileCollection;
}

interface MapSurfaceBufferAttribute extends ThreeBufferAttributeLike {}

interface MapSurfaceGeometry extends ThreeBufferGeometryLike {
  addAttribute(name: string, attribute: MapSurfaceBufferAttribute): void;
  applyMatrix(matrix: ThreeMatrix4Like): MapSurfaceGeometry;
  setIndex(attribute: MapSurfaceBufferAttribute | number[]): void;
}

interface MapSurfaceMaterial {
  opacity: number;
  transparent: boolean;
  dispose(): void;
}

interface MapSurfaceMesh extends ThreeObject3DLike {
  name: string;
  frustumCulled: boolean;
  receiveShadow: boolean;
  renderOrder: number;
  geometry: MapSurfaceGeometry;
}

interface MapSurfaceThreeRuntime {
  BufferAttribute: new (array: Float32Array | Uint16Array, itemSize: number) => MapSurfaceBufferAttribute;
  BufferGeometry: new () => MapSurfaceGeometry;
  Matrix4: new () => ThreeMatrix4Like;
  Mesh: new (geometry: MapSurfaceGeometry, material: MapSurfaceMaterial) => MapSurfaceMesh;
  ShadowMaterial: new () => MapSurfaceMaterial;
  Object3D: new () => ThreeObject3DLike;
}

const ThreeRuntime = THREE as never as MapSurfaceThreeRuntime;
const GeometryUtils = BufferGeometryUtils;

export class MapSurface {
  private visible = true;
  private readonly disposables = new CompositeDisposable();
  private target: ThreeObject3DLike | undefined;
  private viewportTiles: ViewportResidentTiles | undefined;
  private readonly residentMeshes = new Map<ResidentTileChunk, MapSurfaceMesh>();
  private residentMaterial: MapSurfaceMaterial | undefined;

  constructor(private map: MapSurfaceMap, private theater: unknown, private memoryCompression = false) {}

  get3DObject(): ThreeObject3DLike | undefined { return this.target; }

  create3DObject(): void {
    if (this.get3DObject()) return;
    const target = this.memoryCompression ? new ThreeRuntime.Object3D() : this.createObject();
    if (this.memoryCompression) this.viewportTiles = new ViewportResidentTiles(this.map.tiles, MAGIC_OFFSET);
    target.name = 'map_surface_shadow';
    target.matrixAutoUpdate = false;
    target.visible = this.visible;
    this.target = target;
  }

  update(): void {}

  /** Call after the camera matrices are current and before rendering this frame. */
  refreshViewport(camera: ViewportResidencyCamera): void {
    if (!this.memoryCompression) return;
    const target = this.target;
    const viewportTiles = this.viewportTiles;
    if (!target || !viewportTiles) throw new Error('Map surface must be created before refreshing its viewport');
    const selected = viewportTiles.select(camera, target, this.residentMeshes);
    if (!selected) return;
    // Release departing GPU buffers before allocating any arriving chunk.
    for (const [chunk, mesh] of this.residentMeshes) {
      if (selected.has(chunk)) continue;
      target.remove(mesh);
      mesh.geometry.dispose();
      this.residentMeshes.delete(chunk);
    }
    for (const chunk of selected) {
      if (this.residentMeshes.has(chunk)) continue;
      const geometry = this.createChunkGeometry(chunk.tiles);
      if (!this.residentMaterial) {
        this.residentMaterial = this.createMaterial();
        this.disposables.add(this.residentMaterial);
      }
      const mesh = this.createMesh(geometry, this.residentMaterial);
      mesh.matrixAutoUpdate = false;
      target.add(mesh);
      this.residentMeshes.set(chunk, mesh);
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (this.target) this.target.visible = visible;
  }

  private createObject(): MapSurfaceMesh {
    const geometries: MapSurfaceGeometry[] = [];
    this.map.tiles.forEach((tile) => {
      const worldPosition = Coords.tile3dToWorld(tile.rx, tile.ry, tile.z);
      const geometry = this.createRectGeometry(tile.rampType);
      geometry.applyMatrix(new ThreeRuntime.Matrix4().makeTranslation(worldPosition.x, worldPosition.y + MAGIC_OFFSET, worldPosition.z));
      geometries.push(geometry);
    });
    const geometry = GeometryUtils.mergeBufferGeometries(geometries) as MapSurfaceGeometry;
    const material = this.createMaterial();
    const mesh = this.createMesh(geometry, material);
    this.disposables.add(geometry, material);
    return mesh;
  }

  private createMaterial(): MapSurfaceMaterial {
    const material = new ThreeRuntime.ShadowMaterial();
    material.transparent = true;
    material.opacity = 0.5;
    return material;
  }

  private createMesh(geometry: MapSurfaceGeometry, material: MapSurfaceMaterial): MapSurfaceMesh {
    const mesh = new ThreeRuntime.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.renderOrder = 5;
    mesh.frustumCulled = false;
    return mesh;
  }

  private createChunkGeometry(tiles: readonly MapLayerTile[]): MapSurfaceGeometry {
    const positions = new Float32Array(tiles.length * 12);
    const indexes = new Uint16Array(tiles.length * 6);
    const worldTileSize = Coords.getWorldTileSize();
    for (let tileIndex = 0; tileIndex < tiles.length; tileIndex++) {
      const tile = tiles[tileIndex]!;
      const heights = rampHeights[tile.rampType];
      if (!heights) throw new Error(`Invalid tile ramp type ${tile.rampType}`);
      const world = Coords.tile3dToWorld(tile.rx, tile.ry, tile.z);
      const y = world.y + MAGIC_OFFSET;
      const offset = tileIndex * 12;
      positions.set([
        world.x, Math.fround(Coords.tileHeightToWorld(heights[0])) + y, world.z + worldTileSize,
        world.x + worldTileSize, Math.fround(Coords.tileHeightToWorld(heights[3])) + y, world.z + worldTileSize,
        world.x, Math.fround(Coords.tileHeightToWorld(heights[1])) + y, world.z,
        world.x + worldTileSize, Math.fround(Coords.tileHeightToWorld(heights[2])) + y, world.z,
      ], offset);
      const vertex = tileIndex * 4;
      indexes.set([vertex, vertex + 1, vertex + 2, vertex + 3, vertex + 2, vertex + 1], tileIndex * 6);
    }
    const geometry = new ThreeRuntime.BufferGeometry();
    geometry.addAttribute('position', new ThreeRuntime.BufferAttribute(positions, 3));
    geometry.setIndex(new ThreeRuntime.BufferAttribute(indexes, 1));
    return geometry;
  }

  private createRectGeometry(rampType: number): MapSurfaceGeometry {
    const worldTileSize = Coords.getWorldTileSize();
    const heights = rampHeights[rampType]!;
    const geometry = new ThreeRuntime.BufferGeometry();
    const positions = new Float32Array([
      0, Coords.tileHeightToWorld(heights[0]), worldTileSize,
      worldTileSize, Coords.tileHeightToWorld(heights[3]), worldTileSize,
      0, Coords.tileHeightToWorld(heights[1]), 0,
      worldTileSize, Coords.tileHeightToWorld(heights[2]), 0,
    ]);
    const indexes = new Uint16Array([0, 1, 2, 3, 2, 1]);
    geometry.addAttribute('position', new ThreeRuntime.BufferAttribute(positions, 3));
    geometry.setIndex(new ThreeRuntime.BufferAttribute(indexes, 1));
    return geometry;
  }

  dispose(): void {
    for (const mesh of this.residentMeshes.values()) {
      this.target?.remove(mesh);
      mesh.geometry.dispose();
    }
    this.residentMeshes.clear();
    this.viewportTiles = undefined;
    this.disposables.dispose();
  }
}
