import { EventDispatcher, type EventLike } from './event';

export class BoxedVar<T> {
  private readonly _onChange = new EventDispatcher<T, BoxedVar<T>>();
  private _value!: T;

  constructor(value: T) {
    this.value = value;
  }

  get value(): T {
    return this._value;
  }

  set value(value: T) {
    const changed = value !== this._value;
    this._value = value;
    if (changed) this._onChange.dispatch(this, value);
  }

  get onChange(): EventLike<T, BoxedVar<T>> {
    return this._onChange.asEvent();
  }
}
