export type EventListener<TPayload = unknown, TSender = unknown> = (payload: TPayload, sender: TSender) => void;

export interface EventLike<TPayload = unknown, TSender = unknown> {
  subscribe(listener: EventListener<TPayload, TSender>): void;
  subscribeOnce(listener: EventListener<TPayload, TSender>): void;
  unsubscribe(listener: EventListener<TPayload, TSender>): void;
}

export class EventDispatcher<TPayload = unknown, TSender = unknown> implements EventLike<TPayload, TSender> {
  private readonly listeners = new Set<EventListener<TPayload, TSender>>();

  subscribe(listener: EventListener<TPayload, TSender>): void {
    this.listeners.add(listener);
  }

  subscribeOnce(listener: EventListener<TPayload, TSender>): void {
    let onceListener: EventListener<TPayload, TSender> | undefined = (payload, sender) => {
      listener(payload, sender);
      this.unsubscribe(onceListener as EventListener<TPayload, TSender>);
      onceListener = undefined;
    };
    this.subscribe(onceListener);
  }

  unsubscribe(listener: EventListener<TPayload, TSender>): void {
    this.listeners.delete(listener);
  }

  dispatch<TDispatchPayload extends TPayload = TPayload>(sender: TSender, payload?: TDispatchPayload): void {
    this.listeners.forEach((listener) => listener(payload as TPayload, sender));
  }

  asEvent(): EventLike<TPayload, TSender> {
    return this;
  }
}
