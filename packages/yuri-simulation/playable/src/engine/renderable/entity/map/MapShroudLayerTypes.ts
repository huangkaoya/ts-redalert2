import type { EventLike } from '../../../../util/event';
import type { ShpFileLike } from '../../../gfx/ImageUtils';
import type { MapLayerCamera } from './MapLayerTypes';

export interface ShroudCoord { sx: number; sy: number; }
export type ShroudChange = { type: 'incremental'; coords: ShroudCoord[] } | { type: 'full' | 'cover' | 'clear' };
export interface ShroudModel {
  getShroudTypeByShroudCoords(coords: ShroudCoord): number;
  getSize(): { width: number; height: number };
  onChange: EventLike<ShroudChange>;
  shroudCoordsToWorld(coords: ShroudCoord): { rx: number; ry: number };
}
export interface ShroudImageFinder { find(name: string, useTheaterExtension: boolean): ShpFileLike; }
export interface ShroudAttribute extends ThreeBufferAttributeLike {
  array: Float32Array;
  needsUpdate: boolean;
}
export interface ShroudGeometry extends ThreeBufferGeometryLike {
  applyMatrix(matrix: ThreeMatrix4Like): ShroudGeometry;
  getAttribute(name: string): ShroudAttribute;
  getAttribute(name: 'position' | 'uv'): ShroudAttribute;
}
export interface ShroudAtlas {
  dispose(): void;
  fromShpFile(file: ShpFileLike): ShroudAtlas;
  getTexture(): { image: { width: number; height: number } };
  getTextureArea(frame: number): ScreenRect;
}
export interface ShroudMaterial { dispose(): void; }
export interface ShroudObject extends ThreeObject3DLike { frustumCulled: boolean; name: string; renderOrder: number; }
export interface ShroudThreeRuntime {
  Matrix4: new () => ThreeMatrix4Like;
  Mesh: new (geometry: ShroudGeometry, material: ShroudMaterial) => ShroudObject;
  MultiplyBlending: unknown;
  Object3D: new () => ShroudObject;
}
export interface ShroudLayerDependencies { camera: MapLayerCamera; imageFinder: ShroudImageFinder; shroud: ShroudModel; }
