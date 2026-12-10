import type { ValueRef } from '../../../../util/ValueRef';
import type { Palette } from '../../../../data/Palette';
import type { TmpImage } from '../../../../data/TmpImage';
import type { AnimationSpeed } from '../../../Animation';
import type { AnimArt, AnimImageFinder, AnimTheater, AnimWorldSound } from '../AnimTypes';
import type { MapLayerCamera, MapLayerTile } from './MapLayerTypes';
import type { AnimationResourceProvider } from '../AnimTypes';
import type { ViewportResourceLease } from '../../../ViewportEntityResidency';

export interface MapTileLayerTile extends MapLayerTile {
  subTile: number;
  tileNum: number;
}

export interface MapTileLayerMap {
  tiles: { getAll(): MapTileLayerTile[] };
}

export type MapTmpImage = TmpImage;

export interface MapTmpFile {
  filename?: string;
  blockHeight: number;
  blockWidth: number;
  images: Array<MapTmpImage | undefined>;
}

export interface MapTileResourceProvider extends Pick<AnimationResourceProvider, 'prepareAnimation' | 'onAnimationError'> {
  prepareTiles(files: ReadonlySet<MapTmpFile>, signal?: AbortSignal): Promise<ViewportResourceLease>;
  onTileError(error: unknown): void;
}

export interface PreparedMapTileImage {
  image: MapTmpImage;
  file: MapTmpFile;
}

export type MapTileLayerOptions =
  | { kind: 'viewport'; resources?: MapTileResourceProvider }
  | { kind: 'prepared'; images: ReadonlyMap<MapTileLayerTile, PreparedMapTileImage>; resources?: MapTileResourceProvider };

export interface MapTileAnimation {
  name: string;
  offsetX: number;
  offsetY: number;
  subTile: number;
}

export interface MapTileSet {
  getAnimation(): MapTileAnimation | undefined;
  getTmpFile(subTile: number, random: (min: number, max: number) => number): MapTmpFile | undefined;
}

export interface MapTileLayerTheater extends AnimTheater {
  isoPalette: Palette;
  tileSets: { getTile(tileNum: number): MapTileSet | undefined };
}

export interface MapTileLayerArt {
  getAnimation(name: string): AnimArt;
}

export interface MapTileLayerLighting {
  compute(type: number, tile: MapLayerTile | MapTileLayerTile): ThreeVector3Like;
}

export interface MapTileLayerTexture {
  image: { height: number; width: number };
}

export interface MapTileLayerBufferAttribute extends ThreeBufferAttributeLike {
  array: Float32Array;
  needsUpdate: boolean;
}

export interface MapTileLayerGeometry extends ThreeBufferGeometryLike {
  addAttribute(name: string, attribute: MapTileLayerBufferAttribute | ThreeBufferAttributeLike): void;
  applyMatrix(matrix: ThreeMatrix4Like): MapTileLayerGeometry;
  getAttribute(name: string): MapTileLayerBufferAttribute | ThreeBufferAttributeLike;
  getAttribute(name: 'position'): MapTileLayerBufferAttribute & { count: number };
}

export interface MapTileLayerMaterial { dispose(): void; }

export interface MapTileLayerObject extends ThreeObject3DLike {
  frustumCulled?: boolean;
  name: string;
}

export interface MapTileLayerThreeRuntime {
  BufferAttribute: new (array: Float32Array, itemSize: number) => MapTileLayerBufferAttribute;
  Matrix4: new () => ThreeMatrix4Like;
  Mesh: new (geometry: MapTileLayerGeometry, material: MapTileLayerMaterial) => MapTileLayerObject;
  Object3D: new () => MapTileLayerObject;
}

export interface MapTileLayerDependencies {
  camera: MapLayerCamera;
  debugFrame: ValueRef<boolean>;
  gameSpeed: AnimationSpeed;
  imageFinder: AnimImageFinder;
  useSpriteBatching: boolean;
  worldSound: AnimWorldSound | undefined;
}
