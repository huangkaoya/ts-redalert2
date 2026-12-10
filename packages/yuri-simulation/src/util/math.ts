export function getRandomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max + 1 - min)) + min;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(value, min));
}

export function isBetween(value: number, min: number, max: number): boolean {
  return min <= value && value <= max;
}

export function lerp(start: number, end: number, weight: number): number {
  return (1 - weight) * start + weight * end;
}

export function truncToDecimals(value: number, decimals: number): number {
  if (!value) return value;
  const factor = 10 ** decimals;
  return 0 <= value ? Math.floor(value * factor) / factor : Math.ceil(value * factor) / factor;
}

export function roundToDecimals(value: number, decimals: number): number {
  if (!value) return value;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function floorTo(value: number, size: number): number {
  return Math.floor(value / size) * size;
}

export function fnv32a(bytes: ArrayLike<number>): number {
  let hash = 2166136261;
  for (let index = 0, length = bytes.length; index < length; ++index)
    hash ^= bytes[index], (hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24));
  return hash >>> 0;
}

const floatBits = new DataView(new ArrayBuffer(8));
const fractionMask = (1n << 52n) - 1n;

/** Store a native x87 value as binary32 using round-toward-zero. */
export function storeChoppedFloat32(value: number): number {
  floatBits.setFloat32(0, value);
  if (Math.abs(floatBits.getFloat32(0)) > Math.abs(value)) {
    floatBits.setUint32(0, floatBits.getUint32(0) - 1);
  }
  return floatBits.getFloat32(0);
}

/** 0x004CAC40 reads the upper mantissa bits of a chopped binary32 value. */
export function nativeSqrtApprox(value: number): number {
  if (!value) return 0;
  storeChoppedFloat32(Math.abs(value));
  const bits = floatBits.getUint32(0);
  const exponent = (bits >>> 23) - 127;
  const significand = 1 + ((bits & 0x7fffff) >>> 10) / 8192;
  const mantissa = Math.trunc((Math.sqrt(significand * (1 + (exponent & 1))) - 1) * 2 ** 23) / 2 ** 23;
  return (1 + mantissa) * 2 ** (exponent >> 1);
}

function getFloatParts(value: number) {
  floatBits.setFloat64(0, Math.abs(value));
  const bits = floatBits.getBigUint64(0);
  const exponent = Number(bits >> 52n);
  return { significand: (bits & fractionMask) | (exponent ? 1n << 52n : 0n), power: Math.max(1, exponent) - 1075 };
}

function oneFloatStepTowardZero(value: number): number {
  floatBits.setFloat64(0, value);
  floatBits.setBigUint64(0, floatBits.getBigUint64(0) - 1n);
  return floatBits.getFloat64(0);
}

/** Native PC53 addition with round-toward-zero. TwoSum recovers the rounding error. */
export function addChopped(left: number, right: number): number {
  const rounded = left + right;
  if (!Number.isFinite(rounded) || rounded === 0) return rounded;
  const rightRounded = rounded - left;
  const error = (left - (rounded - rightRounded)) + (right - rightRounded);
  return (rounded > 0 ? error < 0 : error > 0) ? oneFloatStepTowardZero(rounded) : rounded;
}

/** Signed integer division performed by x87 PC53 with round-toward-zero. */
export function divideChoppedIntegers(dividend: number, divisor: number): number {
  const rounded = dividend / divisor;
  if (!Number.isFinite(rounded) || rounded === 0 || Number.isInteger(rounded)) return rounded;
  const { significand, power } = getFloatParts(rounded);
  const product = significand * BigInt(Math.abs(divisor));
  const exact = BigInt(Math.abs(dividend));
  const roundedAboveExact = power >= 0 ? (product << BigInt(power)) > exact : product > (exact << BigInt(-power));
  return roundedAboveExact ? oneFloatStepTowardZero(rounded) : rounded;
}

/** Native x87 PC53 with round-toward-zero for the House's scalar stores. */
export function multiplyChopped(left: number, right: number): number {
  if (left === 1) return right;
  if (right === 1) return left;
  const rounded = left * right;
  if (!Number.isFinite(rounded) || rounded === 0) return rounded;
  const a = getFloatParts(left);
  const b = getFloatParts(right);
  const result = getFloatParts(rounded);
  const offset = result.power - a.power - b.power;
  const exact = a.significand * b.significand;
  const roundedAboveExact = offset >= 0
    ? (result.significand << BigInt(offset)) > exact
    : result.significand > (exact << BigInt(-offset));
  return roundedAboveExact ? oneFloatStepTowardZero(rounded) : rounded;
}
