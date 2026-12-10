import type { EventLike } from '../../util/event';
import type { UiObject, UiObjectChild } from '../UiObject';

/**
 * Unique JSX UI object contract — aligned with UiObject so sprites/batches assign without never.
 * `add` takes UiObjectChild (not a narrower JsxUiObject[]) to match UiObject.add variance.
 */
export interface JsxUiObject extends UiObjectChild {
  destroy(): void;
  add(...children: UiObjectChild[]): void;
  onFrame: EventLike<number, unknown>;
  onDispose: EventLike<void>;
}

export interface JsxComponent {
  getUiObject(): JsxUiObject;
  defineChildren?(): JsxRenderable | undefined;
  onRender?(time: number): void;
  onFrame?(time: number): void;
  onDispose?(): void;
}

/**
 * Default component props bag for JSX ctors.
 * HtmlView stays on the single `HtmlViewComponent` never-bridge; typed `jsx(Component, …)`
 * still infers constructor props via the factory overloads.
 */
export type JsxComponentProps = Record<string, unknown>;

export type JsxComponentConstructor<
  Props = JsxComponentProps,
  Component extends JsxComponent = JsxComponent,
> = new (props: Props) => Component;
export type JsxElementType = string | JsxComponentConstructor;
export type JsxRef<Target = unknown> = { current: Target | undefined } | ((target: Target) => unknown);

/** Geometry/material dispose face for local HUD mesh ducks (not full ThreeBufferGeometryLike). */
export interface JsxMeshResource {
  dispose(): void;
}

/**
 * Intrinsic `mesh` children — reuses {@link ThreeMeshLike} or a narrow dispose facade.
 * Replaces the former `{ geometry?: unknown; material?: unknown }` catch-all.
 * Local HUD facades need not be full ThreeObject3DLike.
 */
export type JsxMeshChild =
  | ThreeObject3DLike
  | ThreeMeshLike
  | {
      frustumCulled?: boolean;
      geometry?: JsxMeshResource;
      material?: JsxMeshResource;
    };
export type JsxRenderable = JsxElement | JsxRenderable[] | JsxMeshChild | null | undefined;
export type JsxIntrinsicFactory = (type: string, props: Record<string, unknown>) => JsxRenderable;

export interface JsxProps {
  ref?: JsxRef<UiObject>;
  children?: JsxRenderable;
  [key: string]: unknown;
}

export interface JsxElement {
  isJsxElement: true;
  type: JsxElementType;
  props: JsxProps;
  ref: JsxRef | undefined;
}

export interface JsxIntrinsicRenderResult {
  obj: JsxUiObject | null | undefined;
  children?: JsxRenderable;
}

export type JsxIntrinsicRenderer = (props: JsxProps) => JsxIntrinsicRenderResult;
export type JsxIntrinsicRenderers = Record<string, JsxIntrinsicRenderer | undefined>;
