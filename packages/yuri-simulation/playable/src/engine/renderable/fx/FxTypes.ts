import type { RenderableChild, RenderableChildObject } from '../../gfx/RenderableContainer';

/** The WorldScene surface shared by transient visual effects. */
export interface FxContainer {
  remove(...children: RenderableChild[]): void;
}

export interface FxSceneContainer extends FxContainer {
  get3DObject(): RenderableChildObject | undefined;
}
