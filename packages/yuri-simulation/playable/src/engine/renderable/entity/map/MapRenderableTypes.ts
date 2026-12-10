import type { ValueRef } from '../../../../util/ValueRef';
import type { AnimationSpeed } from '../../../Animation';
import type { TileLight } from '../../../LightingTypes';
import type { AnimWorldSound } from '../AnimTypes';
import type { MapBoundsModel } from './MinimapTypes';
import type { MapTileLayerArt, MapTileLayerMap, MapTileLayerTheater } from './MapTileLayerTypes';
import type { MapTileLayerDebugMap } from './MapTileLayerDebugTypes';
import type { MapLayerCamera, MapLayerTile } from './MapLayerTypes';
import type { ShroudImageFinder, ShroudModel } from './MapShroudLayerTypes';
import type { MapSpriteBatchArtSource, MapSpriteBatchImageFinder, MapSpriteBatchLighting } from './MapSpriteBatchLayerTypes';

export type { MapRadiationModel } from '../../../../game/trait/MapRadiationTrait';
export type MapShroudModel = ShroudModel;

export interface MapRenderableGame extends Omit<MapTileLayerDebugMap, 'tiles'> {
  mapBounds: MapBoundsModel;
  tiles: MapTileLayerMap['tiles'] & MapTileLayerDebugMap['tiles'];
}

export interface MapRenderableRule {
  isAnimated?: boolean;
  name: string;
  type: unknown;
}

export interface MapRenderableRules {
  getOverlayId(name: string): number;
  overlayRules: Map<string, MapRenderableRule>;
  radiation: { radColor: [number, number, number]; radLevelMax: number; radLightFactor: number };
  smudgeRules: Map<string, MapRenderableRule>;
  terrainRules: Map<string, MapRenderableRule>;
}

export interface MapRenderableArt extends MapTileLayerArt, MapSpriteBatchArtSource {
  hasObject(name: string, type: unknown): boolean;
}

export interface MapRenderableLighting extends MapSpriteBatchLighting {
  addTileLight(tile: MapLayerTile, light: TileLight): void;
  forceUpdate(tiles: MapLayerTile[]): void;
  removeTileLight(tile: MapLayerTile, light: TileLight | undefined): void;
}

export interface MapLayerRenderable {
  create3DObject(): void;
  dispose(): void;
  get3DObject(): unknown;
  update(time: number, delta?: number): void;
}

export interface MapRootObject extends ThreeObject3DLike {
  name: string;
}

export interface MapRenderableThreeRuntime {
  Object3D: new () => MapRootObject;
}

export interface MapRenderableImageFinder extends ShroudImageFinder, MapSpriteBatchImageFinder {}

export interface MapRenderableDependencies {
  camera: MapLayerCamera;
  debugWireframe: ValueRef<boolean>;
  gameSpeed: AnimationSpeed;
  imageFinder: MapRenderableImageFinder;
  theater: MapTileLayerTheater;
  useSpriteBatching: boolean;
  worldSound: AnimWorldSound | undefined;
}
