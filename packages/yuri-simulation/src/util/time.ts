type MaybePromise<T> = T | Promise<T>;

export async function sleep(millis: number, _cancelToken?: unknown): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(), millis);
  });
}

export function throttle<TThis, TArgs extends unknown[]>(
  fn: (this: TThis, ...args: TArgs) => MaybePromise<void>,
  intervalMillis: number,
): (this: TThis, ...args: TArgs) => Promise<void> {
  let waiting = false;
  let lastRunTime = Number.NEGATIVE_INFINITY;

  return async function throttled(this: TThis, ...args: TArgs): Promise<void> {
    if (waiting) return;

    const now = Date.now();
    const elapsed = now - lastRunTime;
    lastRunTime =
      intervalMillis <= elapsed
        ? now
        : ((waiting = true), await sleep(intervalMillis - elapsed), (waiting = false), Date.now());
    await fn.apply(this, args);
  };
}

export function Throttle(intervalMillis: number) {
  return <TThis, TArgs extends unknown[]>(
    _target: object,
    _propertyKey: string | symbol,
    descriptor: TypedPropertyDescriptor<(this: TThis, ...args: TArgs) => MaybePromise<void>>,
  ): void => {
    const original = descriptor.value;
    if (!original) return;
    descriptor.value = throttle(original, intervalMillis);
  };
}
