import { EventDispatcher, type EventListener } from '../util/event';

export interface GameEvent {
  type: PropertyKey;
}

type GameEventListener<Event extends GameEvent> = EventListener<Event, undefined>;

let __export_GameEventBus: typeof i;
class i<Event extends GameEvent = GameEvent> {
  dispatcher: EventDispatcher<Event, undefined>;
  dispatchersByType: Map<Event['type'], EventDispatcher<Event, undefined>>;

  constructor() {
    ((this.dispatcher = new EventDispatcher()), (this.dispatchersByType = new Map()));
  }
  dispatch(event: Event): void {
    (this.dispatcher.dispatch(void 0, event), this.dispatchersByType.get(event.type)?.dispatch(void 0, event));
  }
  subscribe(listener: GameEventListener<Event>): () => void;
  subscribe(type: Event['type'], listener: GameEventListener<Event>): () => void;
  subscribe(typeOrListener: Event['type'] | GameEventListener<Event>, listener?: GameEventListener<Event>): () => void {
    let type: Event['type'] | undefined,
      resolvedListener: GameEventListener<Event>;
    return (
      (resolvedListener = 'function' == typeof typeOrListener ? typeOrListener : ((type = typeOrListener), listener!)),
      void 0 === type
        ? (this.dispatcher.subscribe(resolvedListener), () => this.unsubscribe(resolvedListener))
        : this.subscribeType(type, resolvedListener)
    );
  }
  unsubscribe(listener: GameEventListener<Event>): void;
  unsubscribe(type: Event['type'], listener: GameEventListener<Event>): void;
  unsubscribe(typeOrListener: Event['type'] | GameEventListener<Event>, listener?: GameEventListener<Event>): void {
    let type: Event['type'] | undefined,
      resolvedListener: GameEventListener<Event>;
    ((resolvedListener = 'function' == typeof typeOrListener ? typeOrListener : ((type = typeOrListener), listener!)),
      void 0 === type ? this.dispatcher.unsubscribe(resolvedListener) : this.unsubscribeType(type, resolvedListener));
  }
  subscribeType(type: Event['type'], listener: GameEventListener<Event>): () => void {
    let dispatcher = this.dispatchersByType.get(type);
    return (
      dispatcher || ((dispatcher = new EventDispatcher()), this.dispatchersByType.set(type, dispatcher)),
      dispatcher.subscribe(listener),
      () => this.unsubscribeType(type, listener)
    );
  }
  unsubscribeType(type: Event['type'], listener: GameEventListener<Event>): void {
    this.dispatchersByType.get(type)?.unsubscribe(listener);
  }
};
__export_GameEventBus = i;
export { __export_GameEventBus as GameEventBus };
