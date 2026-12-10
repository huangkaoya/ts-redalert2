import type { EventLike } from '../util/event';
import type { RenderablePositionTarget } from './renderable/WithPosition';
import type { RenderableFactoryGameObject, RenderableFactoryPalette } from './renderable/entity/RenderableFactoryTypes';
import type { RenderableFactoryProduct } from './renderable/entity/plugin/EntityPluginTypes';
import type { ProjectileWeapon } from './renderable/entity/ProjectileTypes';
import type { RenderableChild } from './gfx/RenderableContainer';

export interface RenderableEvent<Payload> {
  subscribe(listener: Payload): void;
  unsubscribe(listener: Payload): void;
}

export interface RenderablePosition {
  onPositionChange: RenderableEvent<(event: { tileChanged: boolean }) => void>;
  worldPosition: ThreeVector3Like;
}

export interface RenderableGameObject {
  id: number | string;
  isTechno(): this is RenderableTechno;
  position: RenderablePosition;
}

/** World presentation metadata is available without decoding any image/model. */
export interface RenderableViewportGameObject extends RenderableGameObject {
  name: string;
  type: import('./type/ObjectType').ObjectType;
  art: { height: number; imageName: string; useTheaterExtension: boolean; getDrawOffset(): { x: number; y: number } };
  disguiseTrait?: { getDisguise(): { rules: { name: string; type: import('./type/ObjectType').ObjectType } } | undefined };
  /** Vehicle presentation state; turreted voxel vehicles require a validated index. */
  turretNo?: number;
  /** Source weapon metadata is present on projectile game objects. */
  fromWeapon?: { rules: Pick<ProjectileWeapon['rules'], 'isSonic'> };
  getFoundation(): { width: number; height: number };
}

export interface RenderableTechno extends RenderableGameObject {
  rules: { isLightpost: boolean };
}

export interface Renderable {
  create3DObject(): void;
  dispose?(): void;
  onCreate?(manager: unknown): void;
  /** Synchronize current visual state before onCreate; never replays past game events. */
  onViewportEnter?(): void;
  /** Stops presentation effects without treating a camera pan as a world removal. */
  onViewportLeave?(manager: unknown): void;
  onPositionUpdate: EventLike<ThreeVector3Like, RenderablePositionTarget>;
  onRemove?(manager: unknown): Promise<void> | void;
  setPosition(position: ThreeVector3Like): void;
  updateLighting?(): void;
}

export interface RenderableContainer {
  beforeChildUpdate?: (child: RenderableFactoryProduct) => boolean;
  add(child: RenderableFactoryProduct): void;
  autoCull: boolean;
  cullChildren(): void;
  remove(child: RenderableFactoryProduct): void;
  updateChild(child: RenderablePositionTarget): void;
}

/**
 * Widened so WorldScene (EventLike camera bus + RenderableChild add) assigns without never.
 * Listener args are `unknown[]` (not `never[]`) so EventListener<number, Scene> is assignable.
 */
export interface RenderableWorldScene {
  get3DObject(): unknown;
  add(renderable: unknown): void;
  onCameraUpdate: {
    subscribe(listener: (...args: unknown[]) => void): void;
    unsubscribe(listener: (...args: unknown[]) => void): void;
  };
  remove(renderable: unknown): void;
}

export interface RenderableManagerWorld {
  getAllObjects(): RenderableViewportGameObject[];
  onObjectRemoved: RenderableEvent<(object: RenderableViewportGameObject) => void>;
  onObjectSpawned: RenderableEvent<(object: RenderableViewportGameObject) => void>;
}

/**
 * Consumer-facing factory contract.
 * Create args use the shared {@link RenderableFactoryGameObject} surface (no `object` catch-all);
 * products are {@link RenderableFactoryProduct} (structural renderable + optional plugin host).
 */
export interface RenderableFactory {
  create(object: RenderableFactoryGameObject): RenderableFactoryProduct;
  createAnim(anim: string, viewportCulling?: boolean): RenderableFactoryProduct;
  createNativeAnim(anim: string, viewportCulling?: boolean, palette?: RenderableFactoryPalette): RenderableFactoryProduct;
  createTransientAnim(anim: string, container: RenderableContainer, useNative?: boolean): RenderableFactoryProduct;
}

export interface RenderableEffect extends RenderableChild {
  setContainer(container: RenderableWorldScene): void;
  dispose?(): void;
}
