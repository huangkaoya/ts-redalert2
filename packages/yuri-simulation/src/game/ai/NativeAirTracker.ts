import { fnv32a } from '../../util/math';

type Cell = { rx: number; ry: number };
type Extent = { width: number; height: number };

const side = 20;

function bucketFor(cell: Cell, span: Extent): number {
  const x = Math.min(side - 1, Math.max(0, Math.trunc(cell.rx / span.width)));
  const y = Math.min(side - 1, Math.max(0, Math.trunc(cell.ry / span.height)));
  return x + y * side;
}

function bucketSpan(extent: Extent): Extent {
  return { width: Math.max(1, Math.trunc(extent.width / side)), height: Math.max(1, Math.trunc(extent.height / side)) };
}

/** AircraftTracker::FetchTargetsAt 0x00412B40 copies complete buckets in this order. */
export function* nativeAirBucketOrder(cell: Cell, radius: number, extent: Extent): IterableIterator<number> {
  const span = bucketSpan(extent);
  const center = bucketFor(cell, span);
  const bound = Math.max(1, Math.trunc(radius));
  const cardinal = (dx: number, dy: number) => bucketFor({ rx: cell.rx + bound * dx, ry: cell.ry + bound * dy }, span);
  const east = cardinal(1, 0) - center;
  const north = (center - cardinal(0, -1)) / side;
  const south = (cardinal(0, 1) - center) / side;
  const west = center - cardinal(-1, 0);
  yield center;
  for (const [count, step] of [[east, 1], [north, -side], [south, side], [west, -1]]) {
    for (let offset = count; offset > 0; offset--) yield center + offset * step;
  }
  for (const [nx, ny, dx, dy] of [[west, north, -1, -side], [west, south, -1, side],
    [east, north, 1, -side], [east, south, 1, side]]) {
    for (let step = 1; step <= Math.min(nx, ny); step++) yield center + step * (dx + dy);
    if (nx > 1 && ny > 1) {
      yield center + 2 * dx + dy;
      yield center + dx + 2 * dy;
    }
  }
}

export class NativeAirTracker<Member extends { id: number; tile: Cell }> {
  private readonly membership = new Map<Member, number>();
  private readonly buckets = new Map<number, Set<Member>>();
  private readonly span: Extent;

  constructor(private readonly extent: Extent) {
    this.span = bucketSpan(extent);
  }

  track(member: Member): void {
    const next = bucketFor(member.tile, this.span);
    if (this.membership.get(member) === next) return;
    this.remove(member);
    let bucket = this.buckets.get(next);
    if (!bucket) this.buckets.set(next, bucket = new Set());
    bucket.add(member);
    this.membership.set(member, next);
  }

  remove(member: Member): void {
    const key = this.membership.get(member);
    if (key === undefined) return;
    const bucket = this.buckets.get(key)!;
    bucket.delete(member);
    if (!bucket.size) this.buckets.delete(key);
    this.membership.delete(member);
  }

  *query(cell: Cell, radius: number): IterableIterator<Member> {
    for (const key of nativeAirBucketOrder(cell, radius, this.extent)) {
      const bucket = this.buckets.get(key);
      if (bucket) yield* bucket;
    }
  }

  getHash(): number {
    return this.membership.size ? fnv32a([...this.buckets].sort(([a], [b]) => a - b).flatMap(([bucket, members]) =>
      [bucket, ...[...members].map(member => member.id), -1])) : 0;
  }

  clear(): void {
    this.membership.clear();
    this.buckets.clear();
  }
}
