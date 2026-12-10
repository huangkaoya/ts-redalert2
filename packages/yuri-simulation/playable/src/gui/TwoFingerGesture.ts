export const TWO_FINGER_MOVE_PX = 28;
export const PINCH_OVER_PAN_RATIO = 1.5;

export interface TwoFingerPoint {
  readonly x: number;
  readonly y: number;
}

export type TwoFingerMotion = 'pinch' | 'pan' | 'undecided';

export function pairMoveThreshold(scaleX?: number, scaleY?: number, screenPx = TWO_FINGER_MOVE_PX): number {
  const x = typeof scaleX === 'number' && scaleX > 0 ? scaleX : 1;
  const y = typeof scaleY === 'number' && scaleY > 0 ? scaleY : 1;
  return screenPx * Math.max(x, y);
}

export function classifyTwoFingerMotion(
  primaryFrom: TwoFingerPoint,
  primaryTo: TwoFingerPoint,
  secondaryFrom: TwoFingerPoint,
  secondaryTo: TwoFingerPoint,
  threshold = TWO_FINGER_MOVE_PX,
  ratio = PINCH_OVER_PAN_RATIO,
): TwoFingerMotion {
  const distanceDelta = Math.abs(distance(primaryFrom, secondaryFrom) - distance(primaryTo, secondaryTo));
  const centroidDelta = distance(midpoint(primaryFrom, secondaryFrom), midpoint(primaryTo, secondaryTo));
  if (distanceDelta >= threshold && distanceDelta >= ratio * centroidDelta) return 'pinch';
  if (centroidDelta >= threshold && distanceDelta < ratio * centroidDelta) return 'pan';
  return 'undecided';
}

function midpoint(left: TwoFingerPoint, right: TwoFingerPoint): TwoFingerPoint {
  return { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
}

function distance(left: TwoFingerPoint, right: TwoFingerPoint): number {
  return Math.hypot(right.x - left.x, right.y - left.y);
}
