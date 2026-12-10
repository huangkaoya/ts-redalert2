export interface QuadTreeBox {
  min: Point2;
  max: Point2;
  containsPoint(point: Point2): boolean;
  intersectsBox(box: QuadTreeBox): boolean;
  clone(): QuadTreeBox;
  getCenter(target: Point2): Point2;
}

export interface QuadTreeConfig<Value> {
  getKey(value: Value): Point2;
  joinThreshold: number;
  splitThreshold: number;
  maxDepth: number;
}

interface QuadTreeEntry<Value> {
  key: Point2;
  value: Value;
}

const sharedCenter = new THREE.Vector2();

class a<Value> {
  box: QuadTreeBox;
  config: QuadTreeConfig<Value>;
  parentMap: Map<Value, a<Value>>;
  objects: QuadTreeEntry<Value>[];
  regions: a<Value>[] | undefined;
  parent: a<Value> | undefined;

  constructor(box: QuadTreeBox | ThreeBox2Like, config: QuadTreeConfig<Value>) {
    ((this.box = box as QuadTreeBox), (this.config = config), (this.parentMap = new Map()), (this.objects = []));
  }

  add(value: Value, update = true): boolean {
    const key = this.config.getKey(value);
    if (this.box.containsPoint(key)) {
      if (!this.regions)
        return (
          this.parentMap.get(value)?.remove(value),
          this.parentMap.set(value, this),
          this.objects.push({ key, value }),
          update && this.update(),
          true
        );
      for (const region of this.regions) if (region.add(value, update)) return true;
    }
    return false;
  }

  remove(value: Value, update = true): void {
    const parent = this.parentMap.get(value);
    parent &&
      (parent === this
        ? (this.parentMap.delete(value),
          this.objects.splice(
            this.objects.findIndex((entry) => entry.value === value),
            1,
          ),
          update && this.parent?.update())
        : parent.remove(value, update));
  }

  updateObject(value: Value): void {
    const parent = this.parentMap.get(value);
    if (parent) {
      const key = this.config.getKey(value);
      if (parent.box.containsPoint(key)) parent.objects.find((entry) => entry.value === value)!.key = key;
      else {
        parent.remove(value, false);
        let ancestor = parent.parent;
        for (; ancestor && !ancestor.add(value, false); ) ancestor = ancestor.parent;
      }
    }
  }

  queryRange(box: QuadTreeBox, result: Value[] = []): Value[] {
    if (this.box.intersectsBox(box))
      if (this.regions) for (const region of this.regions) region.queryRange(box, result);
      else for (const entry of this.objects) box.containsPoint(entry.key) && result.push(entry.value);
    return result;
  }

  update(): number {
    let count = 0;
    if (this.regions) {
      for (const region of this.regions) count += region.update();
      count <= this.config.joinThreshold && this.join();
    } else ((count = this.objects.length), count >= this.config.splitThreshold && this.split() && this.update());
    return count;
  }

  split(): boolean {
    if (this.regions || this.config.maxDepth <= 1) return false;
    const config: QuadTreeConfig<Value> = {
      getKey: this.config.getKey,
      joinThreshold: this.config.joinThreshold,
      splitThreshold: this.config.splitThreshold,
      maxDepth: this.config.maxDepth - 1,
    };
    const boxes = this.generateRegions();
    const objects = this.objects;
    ((this.objects = []), (this.regions = []));
    for (const box of boxes) {
      const region = new a<Value>(box, config);
      ((region.parentMap = this.parentMap), this.regions.push(region), (region.parent = this));
    }
    for (const entry of objects) (this.parentMap.delete(entry.value), this.add(entry.value, false));
    return true;
  }

  join(): boolean {
    if (!this.regions) return false;
    for (const region of this.regions) {
      (region.join(), (region.parent = undefined));
      for (const entry of region.objects) (this.objects.push(entry), this.parentMap.set(entry.value, this));
    }
    return !(this.regions = undefined);
  }

  generateRegions(): QuadTreeBox[] {
    const regions = [this.box.clone()];
    const center = this.box.getCenter(sharedCenter);
    let first = regions[0];
    let second = first.clone();
    ((first.max.x = center.x), (second.min.x = center.x), regions.push(second));
    for (let index = 0, length = regions.length; index < length; index++)
      ((first = regions[index]), (second = first.clone()), (first.max.y = center.y), (second.min.y = center.y), regions.push(second));
    return regions;
  }
}

/** Value is the real class; type is the generic instance face. */
export const QuadTree: typeof a = a;
export type QuadTree<Value = unknown> = a<Value>;
