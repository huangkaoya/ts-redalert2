import { EventType } from './EventType';

export interface PrimaryFactoryChangeEventPayload<Target = object> {
  target: Target;
  type: EventType.PrimaryFactoryChange;
}

export class PrimaryFactoryChangeEvent<Target = object> implements PrimaryFactoryChangeEventPayload<Target> {
  target: Target;
  type: EventType.PrimaryFactoryChange;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.PrimaryFactoryChange));
  }
}
