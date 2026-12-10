import { EventDispatcher, type EventLike } from '../util/event';

export interface WorldObject {
  id: number;
}

let __export_World: typeof r;
class r<Object extends WorldObject = WorldObject> {
  allObjects: Map<number, Object>;
  private readonly _onObjectSpawned: EventDispatcher<Object, r<Object>>;
  private readonly _onObjectRemoved: EventDispatcher<Object, r<Object>>;

  constructor() {
    ((this.allObjects = new Map()),
      (this._onObjectSpawned = new EventDispatcher()),
      (this._onObjectRemoved = new EventDispatcher()));
  }
  get onObjectSpawned(): EventLike<Object, r<Object>> {
    return this._onObjectSpawned.asEvent();
  }
  get onObjectRemoved(): EventLike<Object, r<Object>> {
    return this._onObjectRemoved.asEvent();
  }
  spawnObject(object: Object): void {
    if (this.allObjects.has(object.id)) throw new Error('Trying to add an already existing object');
    (this.allObjects.set(object.id, object), this._onObjectSpawned.dispatch(this, object));
  }
  removeObject(object: Object): void {
    if (!this.allObjects.has(object.id)) throw new Error('Trying to remove non-existent object');
    (this.allObjects.delete(object.id), this._onObjectRemoved.dispatch(this, object));
  }
  hasObjectId(id: number): boolean {
    return this.allObjects.has(id);
  }
  getObjectById(id: number): Object {
    if (!this.allObjects.has(id)) throw new Error(`Object with id ${id} doesn't exist`);
    return this.allObjects.get(id)!;
  }
  getAllObjects(): Object[] {
    return [...this.allObjects.values()];
  }
};
__export_World = r;
export { __export_World as World };
