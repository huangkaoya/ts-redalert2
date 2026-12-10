import type { PointerType } from '../../../../engine/type/PointerType';
import type { MapTilePosition } from '../../../../game/map/TileTypes';
import type { EventLike } from '../../../../util/event';

/** Opaque player identity for sell/repair ownership checks (reference equality). */
export interface InteractionModePlayer {}

export interface InteractionModePointer {
  setPointerType(type: PointerType, frame?: number): void;
}

export interface InteractionModeRenderer {
  onFrame: EventLike<number>;
}

export interface InteractionModeHover<GameObject = unknown> {
  tile?: MapTilePosition;
  gameObject?: GameObject;
}

export interface InteractionMode<Hover = InteractionModeHover> {
  cancel?(): void;
  dispose(): void;
  enter(): void;
  execute(hover: Hover | undefined, isMinimap: boolean): boolean | undefined;
  hover(hover: Hover | undefined, isMinimap: boolean): void;
}
