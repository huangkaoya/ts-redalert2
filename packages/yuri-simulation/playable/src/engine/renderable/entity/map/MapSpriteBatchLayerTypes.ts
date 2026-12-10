import type { Palette } from '../../../../data/Palette';
import type { AggregatedShp } from '../../builder/ShpAggregator';
import type { BatchShpBuilder, BatchShpSpriteSpec, BatchShpTexture } from '../../builder/BatchShpBuilderTypes';
import type { ShpFileLike } from '../../../gfx/ImageUtils';
import type { MapLayerCamera, MapLayerTile } from './MapLayerTypes';

export interface MapSpriteBatchRules { name: string; type: unknown; }
export interface MapSpriteBatchArt {
  customPaletteName: unknown;
  flat: boolean;
  getDrawOffset(): ThreeVector2Like;
  hasShadow: boolean;
  imageName: string;
  lightingType: number;
  paletteType: unknown;
  useTheaterExtension: boolean;
}
export interface MapSpriteBatchObject {
  art: MapSpriteBatchArt;
  getFoundation(): { width: number; height: number };
  name: string;
  position: { worldPosition: ThreeVector3Like };
  rules: MapSpriteBatchRules & { wall: boolean };
  tile: MapLayerTile;
}
export interface MapSpriteBatchSpec extends BatchShpSpriteSpec {}
export type MapSpriteBatchBuilder = BatchShpBuilder;
export interface MapSpriteBatchLighting { compute(type: number, tile: MapLayerTile): ThreeVector3Like; }
export interface MapSpriteBatchTheater { getPalette(type: unknown, name: unknown): Palette; }
export interface MapSpriteBatchArtSource { getObject(name: string, type: unknown): MapSpriteBatchArt; }
export interface MapSpriteBatchImageFinder { findByObjectArt(art: { imageName: string; useTheaterExtension: boolean }): ShpFileLike; }
export interface MapSpriteBatchObject3D extends ThreeObject3DLike { name: string; }
export interface MapSpriteBatchThreeRuntime { Object3D: new () => MapSpriteBatchObject3D; Vector3: new (x: number, y: number, z: number) => ThreeVector3Like; }
export interface MapSpriteBatchLayerState { aggregatedImageData: AggregatedShp; }
export type MapSpriteBatchTextureCache = Map<ShpFileLike, BatchShpTexture>;
export type { MapLayerCamera };
