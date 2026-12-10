export interface RenderableChildObject {
  parent?: {
    remove(object: RenderableChildObject): void;
  };
}

export interface RenderableContainerObject extends RenderableChildObject {
  add(object: RenderableChildObject): void;
  remove(object: RenderableChildObject): void;
}

export interface RenderableChild {
  create3DObject(): void;
  get3DObject(): RenderableChildObject | undefined;
  update(time: number, delta: number): void;
}

let __export_RenderableContainer: typeof i;
class i implements RenderableChild {
  children: Set<RenderableChild>;
  renderQueue: RenderableChild[];
  container: RenderableContainerObject | undefined;
  beforeChildUpdate: ((child: RenderableChild) => boolean) | undefined;

  constructor(container?: RenderableContainerObject) {
    ((this.children = new Set()), (this.renderQueue = []), container && this.set3DObject(container));
  }

  set3DObject(container: RenderableContainerObject): void {
    this.container = container;
  }

  get3DObject(): RenderableContainerObject | undefined {
    return this.container;
  }

  getChildren(): RenderableChild[] {
    return [...this.children];
  }

  add(...children: RenderableChild[]): void {
    for (const child of children) this.children.has(child) || (this.children.add(child), this.renderQueue.push(child));
  }

  remove(...children: RenderableChild[]): void {
    for (const child of children) {
      if (this.children.has(child)) {
        const renderQueueIndex = this.renderQueue.indexOf(child);
        this.children.delete(child);
        if (-1 === renderQueueIndex) {
          const object = child.get3DObject();
          object && object.parent && this.get3DObject()!.remove(object);
        } else this.renderQueue.splice(renderQueueIndex, 1);
      }
    }
  }

  removeAll(): void {
    this.remove(...this.children);
  }

  processRenderQueue(): void {
    if (!this.get3DObject()) throw new Error('A THREE.Object3D must be passed in the constructor or using the setter.');
    let child: RenderableChild | undefined;
    for (; (child = this.renderQueue.shift()); ) {
      if (!this.children.has(child) || this.beforeChildUpdate?.(child) === false) continue;
      child.create3DObject();
      const object = child.get3DObject();
      if (object) this.attachChildObject(object);
    }
  }

  protected attachChildObject(object: RenderableChildObject): void {
    this.get3DObject()!.add(object);
  }

  create3DObject(): void {
    this.processRenderQueue();
  }

  update(time: number, delta: number): void {
    this.renderQueue.length && this.processRenderQueue();
    for (const child of this.children)
      (this.renderQueue.length && this.processRenderQueue(), this.beforeChildUpdate?.(child) !== false && child.update(time, delta));
  }
}
__export_RenderableContainer = i;
export { __export_RenderableContainer as RenderableContainer };
