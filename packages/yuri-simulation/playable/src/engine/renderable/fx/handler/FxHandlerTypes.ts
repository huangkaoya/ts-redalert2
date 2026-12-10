import type { MapTilePosition3d } from '../../../../game/map/TileTypes';
import type { TransientAnim } from '../../entity/TransientAnimTypes';
import type { TransientAnimRenderableManager } from '../../entity/TransientAnimTypes';

export type TilePosition3d = MapTilePosition3d;
export type { TransientAnim, TransientAnimRenderableManager };

/** Shared FX manager surface implemented by RenderableManager. */
export interface FxRenderableManager extends TransientAnimRenderableManager {
  createAnim(name: unknown, configure?: (anim: TransientAnim) => void, skipContainer?: boolean): TransientAnim;
  getRenderableContainer(): { remove(anim: TransientAnim): void } | undefined;
}

export interface DisposableEventSubscription {
  (): void;
}
