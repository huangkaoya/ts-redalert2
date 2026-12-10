import type { SpeedType } from '../../../../game/type/SpeedType';
import type { MapLayerCamera, MapLayerTileCollection, MapPassabilityGraph, MapTileOccupation } from './MapLayerTypes';

export interface MapTileLayerDebugMap {
  terrain: { computePassabilityGraph(speed: SpeedType, includeBridge: boolean): MapPassabilityGraph };
  tileOccupation: MapTileOccupation;
  tiles: MapLayerTileCollection;
}

export interface DebugGeometry extends ThreeBufferGeometryLike {
  applyMatrix(matrix: ThreeMatrix4Like): DebugGeometry;
}

export interface DebugLineGeometry {
  dispose(): void;
  vertices: ThreeVector3Like[];
}

export interface DebugTexture {
  magFilter: unknown;
  minFilter: unknown;
  needsUpdate: boolean;
}

export interface DebugMaterial { dispose(): void; }

export interface DebugObject extends ThreeObject3DLike {
  frustumCulled?: boolean;
  name: string;
}

export interface MapTileLayerDebugThreeRuntime {
  Geometry: new () => DebugLineGeometry;
  LineBasicMaterial: new (parameters: { color: number; transparent: boolean; depthTest: boolean; depthWrite: boolean }) => DebugMaterial;
  LineSegments: new (geometry: DebugLineGeometry, material: DebugMaterial) => DebugObject;
  Matrix4: new () => ThreeMatrix4Like;
  Mesh: new (geometry: DebugGeometry, material: DebugMaterial) => DebugObject;
  MeshBasicMaterial: new (parameters: { map: DebugTexture; alphaTest: number; transparent: boolean; opacity: number; flatShading: boolean }) => DebugMaterial;
  NearestFilter: unknown;
  Object3D: new () => DebugObject;
  Texture: new (image: HTMLCanvasElement) => DebugTexture;
}

export interface DebugSpriteUtils {
  createSpriteGeometry(options: {
    align: { x: number; y: number };
    camera: MapLayerCamera;
    scale: number;
    texture: DebugTexture;
    textureArea: { x: number; y: number; width: number; height: number };
  }): DebugGeometry;
}

export interface DebugBufferGeometryUtils {
  mergeBufferGeometries(geometries: DebugGeometry[]): DebugGeometry;
}
