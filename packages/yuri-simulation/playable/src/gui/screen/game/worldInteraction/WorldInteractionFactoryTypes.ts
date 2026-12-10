import type { EventLike } from '../../../../util/event';
import type { MapTilePosition } from '../../../../game/map/TileTypes';
import type { MapBounds } from '../../../../game/map/MapBounds';
import type { TargetTileOccupation } from '../../../../game/Target';
import type { MapLayerCamera } from '../../../../engine/renderable/entity/map/MapLayerTypes';
import type { CameraPanController } from './CameraPanTypes';
import type {
  DefaultActionAudioVisualRules,
  DefaultActionFactoryGame,
  DefaultActionFactoryPlayer,
  DefaultActionRenderableManager,
} from './DefaultActionHandlerTypes';

/** World camera face shared with TargetLines / PlacementGrid (MapLayerCamera). */
export type WorldInteractionFactoryCamera = MapLayerCamera;

/** Camera pan controller — unique CameraPanTypes face. */
export type WorldInteractionFactoryCameraPan = CameraPanController;

/** Camera zoom face used by WorldInteraction wheel and pinch handling. */
export interface WorldInteractionFactoryCameraZoom {
  applyStep(step: number): void;
  getZoom(): number;
  setZoom(zoom: number): number;
}

export interface WorldInteractionFactoryWorldScene {
  camera: WorldInteractionFactoryCamera;
  cameraPan: WorldInteractionFactoryCameraPan;
  cameraZoom: WorldInteractionFactoryCameraZoom;
  viewport: ScreenRect;
  onBeforeCameraUpdate: EventLike<number>;
  add(child: unknown): void;
  remove(child: unknown): void;
}

/** Map face for DefaultActionHandler + hover / minimap / panning helpers. */
export interface WorldInteractionFactoryMap {
  mapBounds: Pick<MapBounds, 'isWithinBounds' | 'onLocalResize'>;
  tileOccupation: TargetTileOccupation;
  tiles: {
    getByMapCoords(x: number, y: number): MapTilePosition | undefined;
    getPlaceholderTile?(rx: number, ry: number): MapTilePosition & { z: number };
  };
  getObjectsOnTile(tile: MapTilePosition): Array<{ isTechno(): boolean }>;
}

export interface WorldInteractionFactoryShroud {
  isShrouded(tile: MapTilePosition, elevation?: number): boolean;
}

export type WorldInteractionFactoryPlayer = DefaultActionFactoryPlayer;

export interface WorldInteractionFactoryGame extends DefaultActionFactoryGame {
  isSkirmishTestMode?(): boolean;
  map: WorldInteractionFactoryMap;
  mapShroudTrait: {
    getCommandShroud(player: WorldInteractionFactoryPlayer): WorldInteractionFactoryShroud | undefined;
  };
  rules: {
    audioVisual: DefaultActionAudioVisualRules;
    general: {
      veteran: {
        veteranCap: number;
      };
    };
  };
}

export type WorldInteractionFactoryRenderableManager = DefaultActionRenderableManager;

/** Pointer wiring face — aligned with PointerEvents producer (not bare object). */
export interface WorldInteractionFactoryPointerEvents {
  addEventListener(
    target: 'canvas' | ThreeObject3DLike,
    eventName: string,
    handler: (...args: any[]) => void,
    useCapture?: boolean,
  ): void | (() => void);
  removeEventListener(
    target: 'canvas' | ThreeObject3DLike,
    eventName: string,
    handler: (...args: any[]) => void,
  ): void;
  intersectionsEnabled?: boolean;
}

export interface WorldInteractionFactoryPointer {
  pointerEvents: WorldInteractionFactoryPointerEvents;
  getPosition(): { x: number; y: number };
  setPointerType(type: number, frame?: number): void;
}

export interface WorldInteractionFactoryRenderer {
  getCanvas(): { width: number; height: number };
  onFrame?: EventLike<number>;
}

export interface WorldInteractionFactoryGeneralOptions {
  rightClickMove: { value: boolean };
  rightClickScroll: { value: boolean };
  scrollRate: { value: number };
  targetLines: { value: boolean };
}
