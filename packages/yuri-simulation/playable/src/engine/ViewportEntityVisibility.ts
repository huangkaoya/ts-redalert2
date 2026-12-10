import { Coords } from '../game/Coords';
import type { RenderableViewportGameObject } from './RenderableManagerTypes';
import type { WorldViewportScene } from './util/WorldViewportHelper';

export interface ViewportEntityProjector {
  projectWorldToCanvas(position: ThreeVector3Like): { x: number; y: number };
}

/** Uses simulation art/foundation metadata; it never opens or decodes a resource. */
export function isEntityInViewport(
  object: RenderableViewportGameObject,
  resident: boolean,
  scene: WorldViewportScene,
  projector: ViewportEntityProjector,
): boolean {
  const point = projector.projectWorldToCanvas(object.position.worldPosition);
  const foundation = object.getFoundation();
  const offset = object.art.getDrawOffset();
  const zoom = scene.cameraZoom?.getZoom() ?? 1;
  const span = Math.max(1, foundation.width + foundation.height);
  const halfWidth = span * Coords.ISO_TILE_SIZE * zoom;
  const halfFootprintHeight = span * Coords.ISO_TILE_SIZE / 2 * zoom;
  const objectHeight = Math.max(0, object.art.height) * Coords.ISO_TILE_SIZE / 2 * zoom;
  // Small hysteresis avoids repeated decode/release at a stationary screen edge.
  const margin = resident ? 24 : 12;
  const x = point.x + offset.x * zoom;
  const y = point.y + offset.y * zoom;
  const viewport = scene.viewport;
  return x + halfWidth >= viewport.x - margin
    && x - halfWidth <= viewport.x + viewport.width + margin
    && y + halfFootprintHeight >= viewport.y - margin
    && y - halfFootprintHeight - objectHeight <= viewport.y + viewport.height + margin;
}
