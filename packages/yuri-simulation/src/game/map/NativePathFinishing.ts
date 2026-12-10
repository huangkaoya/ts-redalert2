import { multiplyChopped } from '../../util/math';
import type { NativePathCell, NativePathThreat } from './NativeThreatPath';

interface FinishingMap {
  canEnter(from: NativePathCell, to: NativePathCell, height: number): boolean;
  getHeight(cell: NativePathCell, incomingHeight: number): number;
  getTunnelExit?(cell: NativePathCell): NativePathCell | undefined;
}

const delta = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const packed = (value: number) => (value << 16) >> 16;
const plus = (cell: NativePathCell, direction: number): NativePathCell => ({
  rx: packed(cell.rx + delta[direction & 7][0]),
  ry: packed(cell.ry + delta[direction & 7][1]),
});
const minus = (a: NativePathCell, b: NativePathCell): NativePathCell => ({ rx: packed(a.rx - b.rx), ry: packed(a.ry - b.ry) });
const size = (cell: NativePathCell) => Math.max(Math.abs(cell.rx), Math.abs(cell.ry));
const zero = { rx: 0, ry: 0 };

export function pathDirection(from: NativePathCell, to: NativePathCell): number {
  const { rx, ry } = minus(to, from);
  return delta.findIndex(([dx, dy]) => dx === rx && dy === ry);
}

export function pathCellInDirection(from: NativePathCell, direction: number): NativePathCell {
  return plus(from, direction);
}

/** 0x0042B210. Corner replacement tests threat at the origin of the shortcut. */
function smoothCorners(
  start: NativePathCell, dirs: number[], heights: number[], map: FinishingMap,
  threat: NativePathThreat,
): void {
  const follow = (cell: NativePathCell, direction: number) =>
    direction === 8 ? map.getTunnelExit?.(cell) ?? zero : plus(cell, direction);
  let base = 0;
  let anchor = -1;
  let run = 0;
  let zigDirection = -1;
  let zigStart = 0;
  let zigLength = 0;
  let inZig = false;
  let position = start;
  let basePosition = start;

  function replaceCorner(): number {
    const first = dirs[base];
    const second = dirs[base + run];
    const middle = Math.abs(first - second) === 2 ? (first + second) >> 1 : 0;
    const pairs = Math.min(run, zigLength);
    let origin = basePosition;
    for (let i = 0; i < run - pairs; i++) origin = follow(origin, dirs[base + i]);
    for (let count = pairs; count > 0; count--) {
      const prefix = run - count;
      let height = heights[base + prefix];
      let from = origin;
      let step = 0;
      for (; step < count * 2; step++) {
        const to = plus(from, middle);
        if (!map.canEnter(from, to, height) || multiplyChopped(threat.at(origin), threat.coefficient) >= 1) break;
        from = to;
        height = map.getHeight(plus(from, middle), height);
      }
      if (step === count * 2) {
        dirs.fill(middle, base + prefix, base + prefix + count * 2);
        for (let i = 0; i < prefix; i++) basePosition = follow(basePosition, dirs[base + i]);
        return prefix;
      }
      origin = plus(origin, first);
    }
    for (let i = 0; i < run; i++) basePosition = plus(basePosition, dirs[base + i]);
    return run;
  }

  while (zigStart + zigLength < dirs.length && base + run < dirs.length) {
    if (inZig) {
      if (dirs[zigStart + zigLength] === zigDirection) zigLength++;
      else {
        base += replaceCorner();
        run = 1;
        inZig = false;
        anchor = dirs[base];
        position = plus(basePosition, anchor);
      }
    } else {
      const index = base + run;
      const direction = dirs[index];
      const difference = (direction - anchor) & 7;
      if (direction === anchor) run++;
      else if ((difference === 2 || difference === 6) && anchor !== -1 && anchor !== 8 && direction !== 8) {
        inZig = true;
        zigLength = 1;
        zigStart = index;
        zigDirection = direction;
      } else {
        run = 1;
        anchor = direction & 1 ? direction : -1;
        basePosition = position;
        base = index;
      }
      position = follow(position, direction);
    }
  }
  if (inZig) replaceCorner();
}

function splitAnchor(dirs: readonly number[], end: number, lower: number, endCell: NativePathCell) {
  let position = endCell;
  let offset = zero;
  let highWater = 0;
  let plateau = false;
  for (let i = end; i >= lower; i--) {
    if (dirs[i] === -2) continue;
    const backward = (dirs[i] - 4) & 7;
    offset = plus(offset, backward);
    position = plus(position, backward);
    if (size(offset) > highWater) {
      highWater = size(offset);
      if (plateau) return { split: i + 1, cell: plus(position, dirs[i]) };
    } else plateau = true;
  }
  return { split: lower, cell: position };
}

/** 0x0042BE20. The tail allows three threatening cells; the interior allows zero. */
function straighten(
  dirs: number[], startIndex: number, endIndex: number, start: NativePathCell,
  distance: NativePathCell, initialHeight: number, tail: boolean, map: FinishingMap, threat: NativePathThreat,
): void {
  const { rx, ry } = distance;
  const diagonal = rx < 0 ? (ry < 0 ? 7 : 5) : (ry < 0 ? 1 : 3);
  const cardinal = rx <= ry ? (rx + ry <= 0 ? 6 : 4) : (rx + ry <= 0 ? 0 : 2);
  const minor = Math.min(Math.abs(rx), Math.abs(ry));
  const major = size(distance) - minor;
  const readThreat = threat.coefficient > 0.00001;
  for (const [first, firstCount, second, secondCount] of [[diagonal, minor, cardinal, major], [cardinal, major, diagonal, minor]]) {
    if (!firstCount) continue;
    let position = start;
    let height = initialHeight;
    let threatening = 0;
    let steps = 0;
    const total = firstCount + secondCount;
    for (; steps < total; steps++) {
      const next = plus(position, steps < firstCount ? first : second);
      if (readThreat && multiplyChopped(threat.at(next), threat.coefficient) >= 0.01) threatening++;
      if (!map.canEnter(position, next, height) || threatening >= (tail ? 4 : 1)) break;
      position = next;
      height = map.getHeight(next, height);
    }
    if (steps === total) {
      dirs.fill(first, startIndex, startIndex + firstCount);
      dirs.fill(second, startIndex + firstCount, startIndex + total);
      dirs.fill(-2, startIndex + total, endIndex);
      return;
    }
  }
}

/** 0x0042B7F0. Optimization considers twenty input slots, then compacts all slots. */
export function finishNativeDirections(
  start: NativePathCell, dirs: number[], heights: number[], map: FinishingMap, threat: NativePathThreat,
): number[] {
  smoothCorners(start, dirs, heights, map, threat);
  let position = start;
  let index = 0;
  let anchor: NativePathCell | undefined;
  let anchorIndex = 0;
  let lower = 0;
  let segment = zero;
  let total = zero;
  let maxX = 0;
  let maxY = 0;
  let highWater = 0;
  while (index < dirs.length && index < 20) {
    const direction = dirs[index];
    if (direction === 8) {
      position = plus(position, 0);
      index++;
      anchor = undefined;
      anchorIndex = lower = index;
      segment = total = zero;
      maxX = maxY = highWater = 0;
      continue;
    }
    if (direction === -2) {
      index++;
      continue;
    }
    const nextSegment = plus(segment, direction);
    const nextTotal = plus(total, direction);
    const x = Math.abs(nextSegment.rx);
    const y = Math.abs(nextSegment.ry);
    if (x < maxX || y < maxY) {
      if (anchor) {
        lower = anchorIndex;
        total = minus(anchor, position);
        highWater = size(total);
      }
      anchor = size(position) ? position : undefined;
      anchorIndex = index;
      segment = zero;
      maxX = maxY = 0;
      continue;
    }
    segment = nextSegment;
    position = plus(position, direction);
    const distance = size(nextTotal);
    if (distance <= highWater) {
      const { split, cell } = splitAnchor(dirs, index, lower, position);
      straighten(dirs, split, index + 1, cell, minus(position, cell), heights[split], false, map, threat);
    } else highWater = distance;
    total = nextTotal;
    maxX = x;
    maxY = y;
    index++;
  }
  if (anchor && size(minus(position, anchor)) < index - anchorIndex - 1) {
    const { split, cell } = splitAnchor(dirs, index - 1, anchorIndex, position);
    straighten(dirs, split, index, cell, minus(position, cell), heights[split], true, map, threat);
  }
  return dirs.filter(direction => direction !== -2);
}
