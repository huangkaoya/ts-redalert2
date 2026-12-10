import { EventType } from './EventType';

export interface ObjectOwnerChangeEventPayload<Target = unknown, Owner = unknown> {
  target: Target;
  prevOwner: Owner;
  scripted: boolean;
  type: EventType.ObjectOwnerChange;
}

let __export_ObjectOwnerChangeEvent: typeof r;
class r<Target = unknown, Owner = unknown> {
  target: Target;
  prevOwner: Owner;
  scripted: boolean;
  type: EventType.ObjectOwnerChange;

  constructor(target: Target, prevOwner: Owner, scripted = false) {
    ((this.target = target),
      (this.prevOwner = prevOwner),
      (this.scripted = scripted),
      (this.type = EventType.ObjectOwnerChange));
  }
}
__export_ObjectOwnerChangeEvent = r;
export { __export_ObjectOwnerChangeEvent as ObjectOwnerChangeEvent };
