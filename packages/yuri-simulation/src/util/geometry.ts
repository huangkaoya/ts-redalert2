import { isBetween } from './math';

export interface PointLike {
  x: number;
  y: number;
}

export interface RectLike extends PointLike {
  width: number;
  height: number;
}

export interface CircleLike {
  center: PointLike;
  radius: number;
}

interface Vector2Like extends PointLike {}

export function pointEquals(left?: PointLike, right?: PointLike): boolean {
  return (!!left && !!right && left.x === right.x && left.y === right.y) || (!left && !right);
}

export function rectIntersect(left: RectLike, right: RectLike): boolean {
  return (
    left.x <= right.x + right.width &&
    right.x <= left.x + left.width &&
    left.y <= right.y + right.height &&
    right.y <= left.y + left.height
  );
}

export function rectEquals(left: RectLike, right: RectLike): boolean {
  return left.x === right.x && left.y === right.y && left.width === right.width && left.height === right.height;
}

export function circleIntersect(left: CircleLike, right: CircleLike): boolean {
  const leftCenter = left.center;
  const rightCenter = right.center;
  return isBetween(
    (leftCenter.x - rightCenter.x) * (leftCenter.x - rightCenter.x) +
      (leftCenter.y - rightCenter.y) * (leftCenter.y - rightCenter.y),
    (left.radius - right.radius) * (left.radius - right.radius),
    (left.radius + right.radius) * (left.radius + right.radius),
  );
}

export function circleContainsPoint(circle: CircleLike, point: PointLike): boolean {
  const center = circle.center;
  return (center.x - point.x) * (center.x - point.x) + (center.y - point.y) * (center.y - point.y) <= circle.radius * circle.radius;
}

export function rectContainsPoint(rect: RectLike, point: PointLike): boolean {
  const box = new THREE.Box2(new THREE.Vector2(rect.x, rect.y), new THREE.Vector2(rect.x + rect.width, rect.y + rect.height));
  return box.containsPoint(new THREE.Vector2(point.x, point.y));
}

export function rectContainsRect(outer: RectLike, inner: RectLike): boolean {
  const outerBox = new THREE.Box2(new THREE.Vector2(outer.x, outer.y), new THREE.Vector2(outer.x + outer.width, outer.y + outer.height));
  const innerBox = new THREE.Box2(new THREE.Vector2(inner.x, inner.y), new THREE.Vector2(inner.x + inner.width, inner.y + inner.height));
  return outerBox.containsBox(innerBox);
}

export function rectClampPoint(rect: RectLike, point: PointLike): Vector2Like {
  const box = new THREE.Box2(new THREE.Vector2(rect.x, rect.y), new THREE.Vector2(rect.x + rect.width, rect.y + rect.height));
  return box.clampPoint(new THREE.Vector2(point.x, point.y), new THREE.Vector2());
}

export function octileDistance(left: PointLike, right: PointLike): number {
  const dx = Math.abs(left.x - right.x);
  const dy = Math.abs(left.y - right.y);
  return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
}
