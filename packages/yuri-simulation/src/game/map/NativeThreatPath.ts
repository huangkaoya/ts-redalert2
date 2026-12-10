import { multiplyChopped, storeChoppedFloat32 } from '../../util/math';
import { NodeHeap } from './pathFinder/NodeHeap';
import type { MovementZone } from '../type/MovementZone';

export interface NativePathCell {
  rx: number;
  ry: number;
}

export interface NativePathThreat {
  coefficient: number;
  at(cell: NativePathCell): number;
  snapshot?: { owner: object; revision: number };
}

export interface NativePathGeometry {
  getRevision?(): number;
  getBaseZone(cell: NativePathCell): number | undefined;
  getTerrainClass(cell: NativePathCell): number | undefined;
  getZoneId?(cell: NativePathCell, movementZone: MovementZone, checkBridge: boolean): number | undefined;
  getBridgeLinks?(): Iterable<readonly [NativePathCell, NativePathCell]>;
}

interface MapCell extends NativePathCell {
  z: number;
}

interface HierarchyCell {
  tile: MapCell;
  index: number;
  base: number;
  terrainClass: number;
}

type Level = 0 | 1 | 2;
type ZoneRoutes = [number[], number[], number[]];
type ExcludedEdges = [Set<string>, Set<string>, Set<string>];

interface ZoneEdge {
  to: number;
  fringe: boolean;
}

interface Zone {
  seed: NativePathCell;
  parent: number;
  terrainClass: number;
  edges: ZoneEdge[];
}

interface ZoneLevel {
  ids: Uint32Array;
  zones: Zone[];
}

interface ZoneState {
  id: number;
  parent?: ZoneState;
  fScore: number;
  heapIndex: number;
}

const activeLevels = [2, 1, 0] as const;
const baseCost = [1, 0, 0, 1, 1, 0, 1, 1];
const startSamples = [[0, 1], [1, 1], [1, 3], [3, 3], [2, 3], [2, 2], [0, 2], [0, 0]];
const endSamples = [[2, 3], [2, 2], [0, 2], [0, 0], [0, 1], [1, 1], [1, 3], [3, 3]];
const key = ({ rx, ry }: NativePathCell) => ry * 65536 + rx;
const edgeKey = (a: number, b: number) => a + ':' + b;
const excludedEdgeKey = (a: number, b: number) => edgeKey(Math.min(a, b), Math.max(a, b));
const packedWord = (value: number) => (value << 16) >> 16;
const seedSlot = ({ rx, ry }: NativePathCell): NativePathCell => ({
  rx: Math.trunc(rx / 4) * 4,
  ry: Math.trunc(ry / 4) * 4,
});
const startOfCoarseSlot = (value: number) => packedWord(value - Number((value / 4) % 2 !== 0));

/** 0x00585F40. Level 0 never reads the House grid. */
export function nativePathZoneThreat(
  level: number, from: NativePathCell, to: NativePathCell, read: NativePathThreat['at'],
): number {
  if (level === 0 || level > 2) return 0;
  const toSeed = seedSlot(to);
  if (level === 1) return read(toSeed);
  const fromSeed = seedSlot(from);
  const fromCorner = { rx: startOfCoarseSlot(fromSeed.rx), ry: startOfCoarseSlot(fromSeed.ry) };
  const toCorner = { rx: startOfCoarseSlot(toSeed.rx), ry: startOfCoarseSlot(toSeed.ry) };
  const dx = Math.sign(toCorner.rx - fromCorner.rx);
  const dy = Math.sign(toCorner.ry - fromCorner.ry);
  if (!dx && !dy) return (read(toSeed) + read(fromSeed)) >> 1;
  const direction = dx === 0 ? (dy < 0 ? 0 : 4)
    : dx > 0 ? (dy === 0 ? 2 : dy < 0 ? 1 : 3) : (dy === 0 ? 6 : dy < 0 ? 7 : 5);
  const sample = (cell: NativePathCell, corner: number) => read({
    rx: packedWord(cell.rx + (corner & 1) * 4),
    ry: packedWord(cell.ry + (corner >> 1) * 4),
  });
  const [a, b] = startSamples[direction];
  const [c, d] = endSamples[direction];
  return (Math.min(sample(fromCorner, a), sample(fromCorner, b)) +
    Math.min(sample(toCorner, c), sample(toCorner, d))) >> 1;
}

/** Hierarchical Dijkstra 0x0042C290. A finer pass inherits the coarser corridor. */
export function selectNativePathZoneRoute(
  zones: readonly Zone[], level: Level, start: number, goal: number, canEnter: (terrainClass: number) => boolean,
  threat: NativePathThreat, parentRoute: ReadonlySet<number> | undefined, excluded: ReadonlySet<string>,
): number[] | undefined {
  if (!zones[start] || !zones[goal]) return;
  if (start === goal) return [start];
  const heap = new NodeHeap<ZoneState>();
  const readsThreat = threat.coefficient > 0.00001 && level !== 0;
  const costs = new Map([[start, 0]]);
  heap.push({ id: start, fScore: 0, heapIndex: -1 });
  while (heap.length) {
    const current = heap.pop()!;
    if (current.id === goal) {
      const route: number[] = [];
      for (let state: ZoneState | undefined = current; state; state = state.parent) route.push(state.id);
      return route.reverse();
    }
    const zone = zones[current.id];
    for (const { to, fringe } of zone.edges) {
      const neighbor = zones[to];
      const weighted = readsThreat
        ? Math.trunc(multiplyChopped(nativePathZoneThreat(level, zone.seed, neighbor.seed, threat.at), threat.coefficient)) | 0
        : 0;
      const cost = storeChoppedFloat32(current.fScore + baseCost[neighbor.terrainClass] + weighted + (fringe ? 0.001 : 0));
      if (cost >= (costs.get(to) ?? Infinity)) continue;
      if (parentRoute && neighbor.terrainClass !== 1 && !parentRoute.has(neighbor.parent)) continue;
      if (!canEnter(neighbor.terrainClass) || excluded.has(excludedEdgeKey(current.id, to))) continue;
      costs.set(to, cost);
      if (heap.length < 9999) heap.push({ id: to, parent: current, fScore: cost, heapIndex: -1 });
    }
  }
}

/** The reusable terrain hierarchy stores geometry only. Threat is read per search. */
export class NativeThreatPath {
  private readonly cells = new Map<number, HierarchyCell>();
  private readonly levels: [ZoneLevel, ZoneLevel, ZoneLevel];
  private readonly bridges: ReadonlyArray<readonly [NativePathCell, NativePathCell]>;
  private readonly memo = new WeakMap<object, { revision: number; routes: Map<string, ZoneRoutes | null> }>();

  constructor(tiles: MapCell[], geometry: NativePathGeometry, isInBounds: (tile: MapCell) => boolean) {
    tiles.sort((a, b) => a.ry - b.ry || a.rx - b.rx);
    for (const tile of tiles) {
      if (!isInBounds(tile)) continue;
      const terrainClass = geometry.getTerrainClass(tile);
      const base = geometry.getBaseZone(tile);
      if (terrainClass === undefined || terrainClass === 7 || base === undefined) continue;
      this.cells.set(key(tile), { tile, terrainClass, base, index: this.cells.size });
    }
    this.bridges = [...geometry.getBridgeLinks?.() ?? []];
    const coarse = this.buildLevel(8, undefined);
    const middle = this.buildLevel(4, coarse);
    this.levels = [this.buildLevel(2, middle), middle, coarse];
  }

  private buildLevel(span: number, parent: ZoneLevel | undefined): ZoneLevel {
    const ids = new Uint32Array(this.cells.size);
    const zones: Zone[] = [{ seed: { rx: 0, ry: 0 }, parent: 0, terrainClass: 7, edges: [] }];
    const buckets = Array.from({ length: 256 }, () => new Map<string, { from: number; to: number; fringe: boolean }>());
    const cellAt = (rx: number, ry: number) => this.cells.get(ry * 65536 + rx);
    const idAt = (cell: HierarchyCell | undefined) => cell ? ids[cell.index] : 0;
    const offer = (from: number, to: number, fringe: boolean) => {
      const bucket = buckets[((from & 15) << 4) | (to & 15)];
      const name = edgeKey(from, to);
      if (!bucket.has(name)) bucket.set(name, { from, to, fringe });
    };
    const nearHeight = (a: HierarchyCell, b: HierarchyCell) => Math.abs(a.tile.z - b.tile.z) < 2;
    for (const origin of this.cells.values()) {
      if (idAt(origin)) continue;
      const id = zones.length;
      zones.push({ seed: origin.tile, parent: parent?.ids[origin.index] ?? 0, terrainClass: origin.terrainClass, edges: [] });
      const minX = origin.tile.rx & ~(span - 1);
      const minY = origin.tile.ry & ~(span - 1);
      const maxX = minX + span - 1;
      const maxY = minY + span - 1;
      const scan = (seed: HierarchyCell) => {
        const { rx, ry } = seed.tile;
        let previous = seed;
        let left = rx;
        let right = rx;
        let lastNeighbor = 0;
        const boundary = (x: number, y: number, against: HierarchyCell, fringe: boolean) => {
          const neighbor = cellAt(x, y);
          const other = idAt(neighbor);
          if (neighbor && other && other !== id && other !== lastNeighbor && nearHeight(neighbor, against)) {
            offer(other, id, fringe);
            lastNeighbor = other;
          }
        };
        for (; left >= minX; left--) {
          const next = cellAt(left, ry);
          if (!next || next.base !== seed.base || !nearHeight(next, previous)) break;
          ids[next.index] = id;
          previous = next;
        }
        boundary(left, ry, previous, false);
        previous = seed;
        for (; right <= maxX; right++) {
          const next = cellAt(right, ry);
          if (!next || next.base !== seed.base || !nearHeight(next, previous)) break;
          ids[next.index] = id;
          previous = next;
        }
        boundary(right, ry, previous, false);
        for (const y of [ry - 1, ry + 1]) {
          for (let x = left; x <= right; x++) {
            const next = cellAt(x, y);
            const reference = cellAt(Math.max(left + 1, Math.min(x, right - 1)), ry)!;
            if (next && !idAt(next) && x >= minX && x <= maxX && y >= minY && y <= maxY &&
              next.base === seed.base && nearHeight(next, reference)) scan(next);
            boundary(x, y, reference, x < minX || x > maxX);
          }
        }
      };
      scan(origin);
    }
    for (const [a, b] of this.bridges) {
      const alongX = a.ry === b.ry;
      for (const shift of alongX ? [0, -1, 1] : [0, 1, -1]) {
        const lane = ({ rx, ry }: NativePathCell) => key({ rx: rx + (alongX ? 0 : shift), ry: ry + (alongX ? shift : 0) });
        offer(idAt(this.cells.get(lane(a))), idAt(this.cells.get(lane(b))), false);
      }
    }
    for (const bucket of buckets) {
      for (const { from, to, fringe } of bucket.values()) {
        zones[from].edges.push({ to, fringe });
        zones[to].edges.push({ to: from, fringe });
      }
    }
    return { ids, zones };
  }

  zoneAt(level: Level, position: NativePathCell): number {
    const cell = this.cells.get(key(position));
    return cell ? this.levels[level].ids[cell.index] : 0;
  }

  /** An active high bridge projects to the near end on the same lane. */
  projectBridgePathCell(cell: NativePathCell): NativePathCell {
    for (const [a, b] of this.bridges) {
      if (a.ry === b.ry && cell.rx >= Math.min(a.rx, b.rx) && cell.rx <= Math.max(a.rx, b.rx) &&
        Math.abs(cell.ry - a.ry) <= 2) {
        return { rx: Math.abs(cell.rx - a.rx) < Math.abs(cell.rx - b.rx) ? a.rx : b.rx, ry: cell.ry };
      }
      if (a.rx === b.rx && cell.ry >= Math.min(a.ry, b.ry) && cell.ry <= Math.max(a.ry, b.ry) &&
        Math.abs(cell.rx - a.rx) <= 2) {
        return { rx: cell.rx, ry: Math.abs(cell.ry - a.ry) < Math.abs(cell.ry - b.ry) ? a.ry : b.ry };
      }
    }
    return cell;
  }

  precheck(
    from: NativePathCell, to: NativePathCell, canEnter: (terrainClass: number) => boolean,
    threat: NativePathThreat, excluded: ExcludedEdges, movementRow: number,
  ): ZoneRoutes | undefined {
    const { snapshot } = threat;
    if (!snapshot || excluded.some(edges => edges.size)) return this.search(from, to, canEnter, threat, excluded);
    let memo = this.memo.get(snapshot.owner);
    if (!memo || memo.revision !== snapshot.revision) {
      memo = { revision: snapshot.revision, routes: new Map() };
      this.memo.set(snapshot.owner, memo);
    }
    const id = [movementRow, threat.coefficient, this.zoneAt(0, from), this.zoneAt(0, to)].join(':');
    const cached = memo.routes.get(id);
    if (cached !== undefined) return cached ?? undefined;
    const route = this.search(from, to, canEnter, threat, excluded);
    if (memo.routes.size >= 256) memo.routes.clear();
    memo.routes.set(id, route ?? null);
    return route;
  }

  private search(
    from: NativePathCell, to: NativePathCell, canEnter: (terrainClass: number) => boolean,
    threat: NativePathThreat, excluded: ExcludedEdges,
  ): ZoneRoutes | undefined {
    const routes: ZoneRoutes = [[], [], []];
    let parent: Set<number> | undefined;
    for (const level of activeLevels) {
      const start = this.zoneAt(level, from);
      const goal = this.zoneAt(level, to);
      if (!start || !goal) return;
      const route = selectNativePathZoneRoute(this.levels[level].zones, level, start, goal, canEnter, threat, parent, excluded[level]);
      if (!route) return;
      routes[level] = route;
      parent = new Set(route);
    }
    return routes;
  }

  /** 0x0042CCD0. Reject a fine crossing that a live flood can no longer reach. */
  updateEdges(
    progress: NativePathCell, routes: ZoneRoutes, excluded: ExcludedEdges,
    neighbors: (cell: NativePathCell) => Iterable<NativePathCell>, inBounds: (cell: NativePathCell) => boolean,
  ): boolean {
    for (const level of [0, 1, 2] as const) {
      const id = this.zoneAt(level, progress);
      const stack = [progress];
      const visited = new Set([key(progress)]);
      const reached = new Set<number>();
      while (stack.length) {
        for (const next of neighbors(stack.pop()!)) {
          const other = this.zoneAt(level, next);
          if (other === id && !visited.has(key(next))) {
            visited.add(key(next));
            stack.push(next);
          } else if (other !== id && other) reached.add(other);
        }
      }
      const mask = (1 << (level + 1)) - 1;
      const probe = { rx: progress.rx + (progress.rx & mask), ry: progress.ry + (progress.ry & mask) };
      const zones = this.levels[level].zones;
      if (inBounds(probe) && this.zoneAt(level, probe) === id && visited.size < (mask + 1) ** 2) {
        const route = routes[level];
        const index = route.indexOf(id);
        if (route.length < 2 || index === -1) return false;
        const from = route[Math.min(index, route.length - 2)];
        const to = route[Math.min(index + 1, route.length - 1)];
        excluded[level].add(excludedEdgeKey(from, to));
        const adjacent = new Set(zones[to].edges.map(edge => edge.to));
        for (const edge of zones[from].edges) {
          if (edge.to && edge.to !== from && adjacent.has(edge.to)) excluded[level].add(excludedEdgeKey(from, edge.to));
        }
      } else {
        for (const { to } of zones[id].edges) {
          if (to && to !== id && !reached.has(to)) excluded[level].add(excludedEdgeKey(id, to));
        }
      }
    }
    return true;
  }
}
