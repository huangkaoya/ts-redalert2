export function findReverse<T>(
  values: readonly T[],
  predicate: (value: T, index: number, values: readonly T[]) => boolean,
): T | undefined {
  for (let index = values.length - 1; index >= 0; index--) if (predicate(values[index], index, values)) return values[index];
}

export function findIndexReverse<T>(
  values: readonly T[],
  predicate: (value: T, index: number, values: readonly T[]) => boolean,
): number {
  for (let index = values.length - 1; index >= 0; index--) if (predicate(values[index], index, values)) return index;
  return -1;
}

export function equals<T>(left: ArrayLike<T>, right: ArrayLike<T>): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0, length = left.length; index < length; index++) if (left[index] !== right[index]) return false;
  return true;
}
