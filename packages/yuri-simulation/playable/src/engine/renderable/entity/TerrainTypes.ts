import type { Palette } from '../../../data/Palette';
import type { ValueRef } from '../../../util/ValueRef';
import type { AnimationSpeed } from '../../Animation';
import type { ShpFileLike } from '../../gfx/ImageUtils';
import type { ShpSpriteCamera } from '../builder/ShpBuilderTypes';
import type { ShpRenderable } from '../ShpRenderable';
import type { MapLayerTile } from './map/MapLayerTypes';
import type { MapSpriteBatchObject, MapSpriteBatchTheater } from './map/MapSpriteBatchLayerTypes';
export type TerrainArt = MapSpriteBatchObject['art'] & { alphaImage?: string; getDrawOffset(): Point2; hasShadow: boolean; lightingType: number; };
export interface TerrainRules { alphaImage?: string; animationRate?: number; name: string; }
export interface TerrainTreeTrait { status: unknown; }
export interface TerrainObject extends MapSpriteBatchObject { art: TerrainArt; name: string; rules: TerrainRules & MapSpriteBatchObject['rules']; traits: { find<T>(constructor: unknown): T | undefined }; }
export interface TerrainLighting { compute(type: number, tile: MapLayerTile): ThreeVector3Like; }
/** Ortho camera face shared by SHP/alpha terrain sprites. */
export type TerrainCamera = ShpSpriteCamera & ThreeOrthographicCameraLike;
export interface TerrainDependencies {
  camera: TerrainCamera;
  debugFrame: ValueRef<boolean>;
  gameSpeed: AnimationSpeed;
  imageFinder: {
    findByObjectArt(art: TerrainArt): ShpFileLike;
    tryFind(name: string, required: boolean): ShpFileLike | undefined;
  };
  palette: Palette;
  theater: MapSpriteBatchTheater;
  useSpriteBatching: boolean;
}
export interface TerrainBatchLayer { addObject(object: TerrainObject): void; hasObject(object: TerrainObject): boolean; removeObject(object: TerrainObject): void; shouldBeBatched(object: TerrainObject): boolean; }
export interface TerrainObject3D extends ThreeObject3DLike { name: string; }
export interface TerrainThreeRuntime { Object3D: new () => TerrainObject3D; Vector3: new () => ThreeVector3Like; }
export type TerrainRenderable = ShpRenderable;
