type PrivateBag = {
  has(value: object): boolean;
  get(receiver: object): object | undefined;
  set(receiver: object, value: object | undefined): void;
};

type AccessorFn = {
  (this: object, value?: object): object | undefined;
  value?: object | undefined;
};

type ReflectWithDecorate = typeof Reflect & {
  decorate(
    decorators: object[],
    target: object,
    key?: string,
    descriptor?: PropertyDescriptor,
  ): object | PropertyDescriptor | undefined;
};

type HelperGlobals = typeof globalThis & {
  __classPrivateFieldSet?: (
    receiver: object,
    state: object,
    value: object | undefined,
    kind: string,
    extra?: object,
  ) => object | undefined;
  __classPrivateFieldGet?: (
    receiver: object,
    state: object,
    kind: string,
    extra?: object,
  ) => object | undefined;
  __decorate?: (
    decorators: object[],
    target: object,
    key?: string,
    descriptor?: PropertyDescriptor,
  ) => object | PropertyDescriptor | undefined;
};

function isPrivateBag(state: object): state is PrivateBag {
  return 'has' in state && typeof state.has === 'function';
}

function isAccessorFn(value: object | undefined): value is AccessorFn {
  return typeof value === 'function';
}

function hasReflectDecorate(value: typeof Reflect): value is ReflectWithDecorate {
  return 'decorate' in value && typeof value.decorate === 'function';
}

const globals: HelperGlobals = globalThis;

globals.__classPrivateFieldSet ??= function (
  receiver: object,
  state: object,
  value: object | undefined,
  kind: string,
  extra?: object,
) {
  if (kind === 'm') throw new TypeError('Private method is not writable');
  if (kind === 'a' && !extra) throw new TypeError('Private accessor was defined without a setter');
  if (typeof state === 'function' ? receiver !== state || !extra : !isPrivateBag(state) || !state.has(receiver)) {
    throw new TypeError('Cannot write private member to an object whose class did not declare it');
  }
  if (kind === 'a' && isAccessorFn(extra)) return extra.call(receiver, value);
  if (extra && 'value' in extra) {
    extra.value = value;
    return value;
  }
  if (isPrivateBag(state)) state.set(receiver, value);
  return value;
};

globals.__classPrivateFieldGet ??= function (
  receiver: object,
  state: object,
  kind: string,
  extra?: object,
) {
  if (kind === 'a' && !extra) throw new TypeError('Private accessor was defined without a getter');
  if (typeof state === 'function' ? receiver !== state || !extra : !isPrivateBag(state) || !state.has(receiver)) {
    throw new TypeError('Cannot read private member from an object whose class did not declare it');
  }
  if (kind === 'm') return extra;
  if (kind === 'a' && isAccessorFn(extra)) return extra.call(receiver);
  if (extra && 'value' in extra) return extra.value;
  return isPrivateBag(state) ? state.get(receiver) : undefined;
};

globals.__decorate ??= function (
  decorators: object[],
  target: object,
  key?: string,
  descriptor?: PropertyDescriptor,
) {
  const argumentCount = arguments.length;
  let result: object | PropertyDescriptor | undefined =
    argumentCount < 3 ? target : descriptor === null ? (descriptor = Object.getOwnPropertyDescriptor(target, key ?? '')) : descriptor;
  const reflect = Reflect;
  if (hasReflectDecorate(reflect)) {
    result = reflect.decorate(decorators, target, key, descriptor);
  } else {
    for (let index = decorators.length - 1; index >= 0; index--) {
      const decorator = decorators[index];
      if (typeof decorator === 'function') {
        result =
          (argumentCount < 3
            ? decorator(result)
            : argumentCount > 3
              ? decorator(target, key, result)
              : decorator(target, key)) || result;
      }
    }
  }
  if (argumentCount > 3 && result && key) Object.defineProperty(target, key, result);
  return result;
};
