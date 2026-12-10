import { OctreeContainer } from './gfx/OctreeContainer';
import type {
  Renderable,
  RenderableContainer,
  RenderableEffect,
  RenderableFactory,
  RenderableGameObject,
  RenderableViewportGameObject,
  RenderableManagerWorld,
  RenderableWorldScene,
} from './RenderableManagerTypes';
import type { RenderableFactoryGameObject } from './renderable/entity/RenderableFactoryTypes';
import type { TransientAnim } from './renderable/entity/TransientAnimTypes';
import type { Anim } from './renderable/entity/Anim';
import { ViewportEntityResidency, type ViewportRenderablePolicy, type ViewportDetachReason } from './ViewportEntityResidency';
import type { Palette } from '../data/Palette';

let __export_RenderableManager: typeof RenderableManager;
class RenderableManager {
  readonly renderablesByGameObject = new Map<RenderableGameObject, Renderable>();
  readonly renderablesById = new Map<number | string, Renderable>();
  readonly positionListeners = new Map<RenderableViewportGameObject, (event: { tileChanged: boolean }) => void>();
  private readonly renderPositionListeners = new Map<Renderable, (position: ThreeVector3Like, target: import('./renderable/WithPosition').RenderablePositionTarget) => void>();
  private readonly viewportResidency: ViewportEntityResidency<RenderableViewportGameObject, Renderable> | undefined;
  private disposed = false;
  private readonly objectsByRenderable = new Map<Renderable, RenderableViewportGameObject>();
  private readonly animations = new Set<TransientAnim | Anim>();
  private readonly effects = new Set<RenderableEffect>();
  container!: RenderableContainer;
  onWorldObjectSpawned: ((object: RenderableViewportGameObject) => void) | undefined;
  onWorldObjectRemoved: ((object: RenderableViewportGameObject) => void) | undefined;
  readonly onCameraUpdate: () => void;

  constructor(
    readonly world: RenderableManagerWorld,
    readonly worldScene: RenderableWorldScene,
    readonly camera: unknown,
    readonly renderableFactory: RenderableFactory,
    viewportPolicy?: ViewportRenderablePolicy<RenderableViewportGameObject>,
  ) {
    if (viewportPolicy) this.viewportResidency = new ViewportEntityResidency(
      viewportPolicy,
      object => this.mountViewportRenderable(object),
      (object, renderable, reason) => this.detachViewportRenderable(object, renderable, reason),
    );
    this.onCameraUpdate = () => {
      this.viewportResidency?.refresh();
      this.container.cullChildren();
    };
    this.onWorldObjectSpawned = (object) => {
      const isLightpost = object.isTechno() && object.rules.isLightpost;
      let renderable: Renderable | undefined;
      if (this.viewportResidency) this.viewportResidency.add(object);
      else {
        renderable = this.createRenderable(object, isLightpost ? this.worldScene : this.container);
        renderable.onCreate?.(this);
      }
      const listener = ({ tileChanged }: { tileChanged: boolean }) => this.onObjectPositionChanged(object, tileChanged);
      this.positionListeners.set(object, listener);
      object.position.onPositionChange.subscribe(listener);
      if (renderable && !isLightpost) this.subscribeRenderPosition(renderable);
    };
    this.onWorldObjectRemoved = (object) => {
      object.position.onPositionChange.unsubscribe(this.positionListeners.get(object)!);
      this.positionListeners.delete(object);
      if (this.viewportResidency) { this.viewportResidency.remove(object); return; }
      const renderable = this.renderablesByGameObject.get(object)!;
      if (renderable.onRemove) {
        const result = renderable.onRemove(this);
        if (result) result.then(() => this.removeAndDisposeRenderable(renderable, object)).catch((error) => console.error(error));
        else this.removeAndDisposeRenderable(renderable, object);
      } else {
        this.removeAndDisposeRenderable(renderable, object);
      }
    };
  }

  init(): void {
    const container = (this.container = OctreeContainer.factory(
      this.camera as Parameters<typeof OctreeContainer.factory>[0],
    ) as unknown as RenderableContainer);
    container.autoCull = false;
    if (this.viewportResidency) container.beforeChildUpdate = child => {
      const object = this.objectsByRenderable.get(child as Renderable);
      if (!object) return true;
      this.viewportResidency!.refresh(object);
      return this.renderablesByGameObject.get(object) === child;
    };
    this.worldScene.add(container);
    this.worldScene.onCameraUpdate.subscribe(this.onCameraUpdate);
    this.world.getAllObjects().forEach((object) => this.onWorldObjectSpawned!(object));
    this.world.onObjectSpawned.subscribe(this.onWorldObjectSpawned!);
    this.world.onObjectRemoved.subscribe(this.onWorldObjectRemoved!);
  }

  getRenderableById(id: number | string): Renderable | undefined {
    return this.renderablesById.get(id);
  }

  getRenderableByGameObject(object: RenderableGameObject): Renderable | undefined {
    return this.renderablesByGameObject.get(object);
  }

  getRenderableContainer(): RenderableContainer {
    return this.container;
  }

  onObjectPositionChanged(object: RenderableViewportGameObject, _tileChanged: boolean): void {
    const renderable = this.renderablesByGameObject.get(object);
    if (renderable) renderable.setPosition(object.position.worldPosition);
    else if (!this.viewportResidency) throw new Error(`Position update has no renderable for entity ${object.id}`);
    this.viewportResidency?.refresh(object);
  }

  removeAndDisposeRenderable(renderable: Renderable, object: RenderableGameObject): void {
    const container = object.isTechno() && object.rules.isLightpost ? this.worldScene : this.container;
    container.remove(renderable);
    this.unsubscribeRenderPosition(renderable);
    renderable.dispose?.();
    this.renderablesByGameObject.delete(object);
    this.renderablesById.delete(object.id);
    this.objectsByRenderable.delete(renderable);
  }

  createTransientAnim(anim: string, update?: (renderable: TransientAnim) => void, useNative = false): TransientAnim {
    const renderable = this.renderableFactory.createTransientAnim(anim, this.container, useNative) as TransientAnim;
    if (this.viewportResidency) this.trackAnimation(renderable);
    try {
      update?.(renderable);
      this.container.add(renderable);
    } catch (error) { renderable.dispose(); throw error; }
    return renderable;
  }

  createAnim(anim: string, update?: (renderable: TransientAnim) => void, skipContainer = false): TransientAnim {
    const renderable = this.renderableFactory.createAnim(anim, !skipContainer) as TransientAnim;
    if (this.viewportResidency && !skipContainer) this.trackAnimation(renderable);
    update?.(renderable);
    if (!skipContainer) this.container.add(renderable);
    return renderable;
  }

  createFrameControlledAnim(name: string, init: (anim: Anim) => void, palette?: Palette): Anim {
    const renderable = this.renderableFactory.createNativeAnim(name, true, palette) as Anim;
    this.trackAnimation(renderable);
    init(renderable);
    this.container.add(renderable);
    return renderable;
  }

  addEffect(effect: RenderableEffect): void {
    if (this.viewportResidency) {
      this.effects.add(effect);
      effect.setContainer({
        get3DObject: () => this.worldScene.get3DObject(),
        add: object => this.worldScene.add(object),
        remove: object => { this.effects.delete(object as RenderableEffect); this.worldScene.remove(object); },
        onCameraUpdate: this.worldScene.onCameraUpdate,
      });
    } else effect.setContainer(this.worldScene);
    this.worldScene.add(effect);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.viewportResidency?.dispose();
    for (const animation of [...this.animations]) animation.dispose();
    this.animations.clear();
    for (const effect of this.effects) { this.worldScene.remove(effect); effect.dispose?.(); }
    this.effects.clear();
    this.worldScene.remove(this.container);
    this.container = undefined!;
    this.worldScene.onCameraUpdate.unsubscribe(this.onCameraUpdate);
    this.world.onObjectSpawned.unsubscribe(this.onWorldObjectSpawned!);
    this.world.onObjectRemoved.unsubscribe(this.onWorldObjectRemoved!);
    this.onWorldObjectRemoved = undefined;
    this.onWorldObjectSpawned = undefined;
    this.positionListeners.forEach((listener, object) => object.position.onPositionChange.unsubscribe(listener));
    this.positionListeners.clear();
    this.renderablesById.forEach((renderable) => renderable.dispose?.());
    this.renderPositionListeners.forEach((listener, renderable) => renderable.onPositionUpdate.unsubscribe(listener));
    this.renderPositionListeners.clear();
    this.renderablesByGameObject.clear();
    this.renderablesById.clear();
    this.objectsByRenderable.clear();
  }

  private trackAnimation(animation: TransientAnim | Anim): void {
    this.animations.add(animation);
    const dispose = animation.dispose.bind(animation);
    let disposed = false;
    // The creator still owns the same Anim instance; disposal also removes its
    // manager root so repeated placement effects cannot accumulate until exit.
    animation.dispose = () => {
      if (disposed) return;
      disposed = true;
      this.animations.delete(animation);
      this.container.remove(animation);
      dispose();
    };
  }

  private subscribeRenderPosition(renderable: Renderable): void {
    const listener = (_position: ThreeVector3Like, target: import('./renderable/WithPosition').RenderablePositionTarget) => this.container.updateChild(target);
    this.renderPositionListeners.set(renderable, listener);
    renderable.onPositionUpdate.subscribe(listener);
  }

  private unsubscribeRenderPosition(renderable: Renderable): void {
    const listener = this.renderPositionListeners.get(renderable);
    if (listener) renderable.onPositionUpdate.unsubscribe(listener);
    this.renderPositionListeners.delete(renderable);
  }

  private mountViewportRenderable(object: RenderableViewportGameObject): Renderable {
    const isLightpost = object.isTechno() && object.rules.isLightpost;
    const renderable = this.createRenderable(object, isLightpost ? this.worldScene : this.container);
    this.objectsByRenderable.set(renderable, object);
    try {
      renderable.onViewportEnter?.();
      renderable.onCreate?.(this);
      if (!isLightpost) this.subscribeRenderPosition(renderable);
      // Account for this entity's actual geometry/textures before admitting the
      // next resource plan; the container still attaches its node next frame.
      renderable.create3DObject();
      return renderable;
    } catch (error) {
      try { renderable.onViewportLeave?.(this); }
      finally { this.removeAndDisposeRenderable(renderable, object); }
      throw error;
    }
  }

  private detachViewportRenderable(object: RenderableGameObject, renderable: Renderable, reason: ViewportDetachReason): void | Promise<void> {
    if (reason === 'world-remove') {
      const completion = renderable.onRemove?.(this);
      if (completion) return completion.then(() => {
        if (this.renderablesByGameObject.get(object) === renderable) this.removeAndDisposeRenderable(renderable, object);
      }, error => {
        if (this.renderablesByGameObject.get(object) === renderable) this.removeAndDisposeRenderable(renderable, object);
        throw error;
      });
    } else renderable.onViewportLeave?.(this);
    if (this.renderablesByGameObject.get(object) === renderable) this.removeAndDisposeRenderable(renderable, object);
  }

  createRenderable(object: RenderableGameObject, container: RenderableContainer | RenderableWorldScene): Renderable {
    const renderable = this.renderableFactory.create(
      object as unknown as RenderableFactoryGameObject,
    ) as Renderable;
    renderable.setPosition(object.position.worldPosition);
    container.add(renderable);
    this.renderablesByGameObject.set(object, renderable);
    this.renderablesById.set(object.id, renderable);
    return renderable;
  }

  updateLighting(): void {
    for (const renderable of this.renderablesById.values()) renderable.updateLighting?.();
  }
}
__export_RenderableManager = RenderableManager;
export { __export_RenderableManager as RenderableManager };
