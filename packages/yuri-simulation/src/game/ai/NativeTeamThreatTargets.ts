import { nativeFacingWord } from './NativeSkirmishDefense';
import { nativeSqrtApprox } from '../../util/math';

type NativePoint = readonly [number, number];
type NativeCoordinate = readonly [number, number, number];

const stepDirections = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as const;

/** The whole-lepton Sqrt_Approx distance shared by the native team selectors. */
export function nativeTeamDistance(from: NativeCoordinate, to: NativeCoordinate): number {
  const dx = (to[0] - from[0]) | 0;
  const dy = (to[1] - from[1]) | 0;
  const dz = (to[2] - from[2]) | 0;
  return nativeSqrtApprox(dx * dx + dz * dz + dy * dy) | 0;
}

export function nativeTeamUnderStrength(total: number, desired: number): boolean {
  return desired > 2 ? total <= Math.trunc(desired / 3) : total < desired;
}

/** Foot4CBC40 checks only the side of each ring facing the team. */
export function nativeRetreatNearby<T>(
  source: NativePoint, target: NativePoint, minimum: number, maximum: number,
  admit: (x: number, y: number, fromX: number, fromY: number, direction: number) => T | undefined,
): T | undefined {
  const facing = nativeFacingWord(target[0] - source[0], target[1] - source[1]);
  const direction = (((facing >>> 12) + 1) >>> 1) & 7;
  const start = ((direction ^ 4) - 1) & 7;
  const [dx, dy] = stepDirections[start];
  const narrow = (value: number) => (value << 16) >> 16;
  for (let radius = minimum; radius < maximum; radius++) {
    let x = narrow(target[0] + radius * dx);
    let y = narrow(target[1] + radius * dy);
    const segments = start & 1 ? [[(start + 3) & 7, radius * 2]] :
      [[(start + 2) & 7, radius], [(start - 4) & 7, radius]];
    for (const [edge, count] of segments) {
      const [sx, sy] = stepDirections[edge];
      for (let step = 0; step < count; step++) {
        const previousX = x, previousY = y;
        x = narrow(x + sx);
        y = narrow(y + sy);
        const candidate = admit(x, y, previousX, previousY, edge);
        if (candidate !== undefined) return x || y ? candidate : undefined;
      }
    }
  }
}

export function nativeRetreatDestination<T, B>(
  source: NativeCoordinate, fallback: T, buildings: Iterable<B>,
  inspect: (building: B) => { point: NativeCoordinate; threat: number; repair: boolean } | undefined,
  nearby: (source: NativePoint, target: NativePoint) => T | undefined,
): T {
  const toCell = (point: NativeCoordinate): NativePoint => [Math.trunc(point[0] / 256), Math.trunc(point[1] / 256)];
  let destination = fallback;
  let best = 0x7fffffff;
  const from = toCell(source);
  for (const building of buildings) {
    const anchor = inspect(building);
    if (!anchor) continue;
    const distance = nativeTeamDistance(source, anchor.point);
    const weighted = Math.imul(distance, anchor.threat + 1);
    const score = anchor.repair ? Math.trunc(weighted / 2) : weighted;
    if (score >= best) continue;
    const target = nearby(from, toCell(anchor.point));
    if (target === undefined) continue;
    destination = target;
    best = score;
  }
  return destination;
}

/** The native FindOwnBuilding / Find_Best_Target_Building score families. */
export function nativeBuildingTargetScore(mode: number, threat: () => number, distance: () => number): number {
  switch (mode) {
    case 0: return (0x7fffffff - threat()) | 0;
    case 1: return threat();
    case 2: return (0x7fffffff - distance()) | 0;
    case 3: return distance();
    default: return -1;
  }
}

/** Actions 53/54, before finding the passable 3x3 formation area. */
export function nativeGatherSeed(
  own: NativePoint, enemy: NativePoint | undefined, leader: NativePoint, distance: number,
  regroup: boolean, draw: () => number,
): NativePoint | undefined {
  if (!regroup && (!enemy || (enemy[0] === 0 && enemy[1] === 0))) return;
  const center = regroup ? own : enemy!;
  const reference = regroup ? enemy : (own[0] || own[1] ? own : leader);
  const facing = reference
    ? nativeFacingWord(reference[0] - center[0], reference[1] - center[1])
    : (draw() & 0xff) << 8;
  const step = (distance << 8);
  const direction = ((facing << 16) >> 16) - 0x3fff;
  const units = Math.trunc(-direction * (75_560_166_591_041_506_239_877 / 2 ** 78));
  const tableIndex = Math.floor(units / 2) & 0x1fff;
  // Native Sin/CosFromTable rounds odd caller units up, except at the
  // last sample. Negative directions use signed truncation before folding.
  const index = units < 0 && units % 2 !== 0 ? (tableIndex + 1) & 0x1fff : tableIndex;
  const round = (units & 1) !== 0 && index < 0x1fff ? 1 : 0;
  const sample = (offset: number) => Math.fround(Math.sin((index + round + offset) * Math.PI / 4096));
  return [
    ((center[0] + step * sample(2048)) / 256) | 0,
    ((center[1] - step * sample(0)) / 256) | 0,
  ];
}
