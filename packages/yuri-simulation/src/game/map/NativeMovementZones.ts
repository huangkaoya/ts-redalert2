import { MovementZone } from '../type/MovementZone';

export interface NativeZoneCellPosition { rx: number; ry: number }

/** Map56D100, using caller-supplied playfield and raw zone queries. */
export function canReachNativeMovementZone(
  size: { width: number; height: number }, source: NativeZoneCellPosition, destination: NativeZoneCellPosition,
  movementZone: MovementZone, sourceBridge: boolean, destinationBridge: boolean, allowDestinationFringe: boolean,
  isInPlayfield: (cell: NativeZoneCellPosition) => boolean,
  readZone: (cell: NativeZoneCellPosition, zone: MovementZone, bridge: boolean) => number | undefined,
): boolean {
  if (Number(movementZone) === -1) return true;
  const sourceInPlayfield = isInPlayfield(source);
  if (!sourceInPlayfield && isWithinNativeMapSize(size, source)) return true;
  const destinationInPlayfield = isInPlayfield(destination);
  if (allowDestinationFringe && sourceInPlayfield && !destinationInPlayfield && isWithinNativeMapSize(size, destination)) return true;
  const targetZone = readZone(destination, movementZone, destinationBridge);
  const sourceZone = readZone(source, movementZone, sourceBridge);
  return sourceZone !== undefined && targetZone === sourceZone;
}

export enum NativeTerrainClass {
  Ground, Crushable, Wall, Beach, Water, Building, Impassable, Outside,
}

export interface NativeZoneCell extends NativeZoneCellPosition {
  reducedClass: NativeTerrainClass;
  level: number;
  structuralBridge?: boolean;
  highBridgeLand?: boolean;
}

export interface NativeBridgeRecord {
  start: NativeZoneCellPosition;
  end: NativeZoneCellPosition;
  high: boolean;
  active: boolean;
}

/** MapClass::FindBridgeRecord compares the stored endpoints in order. */
export function matchesNativeHighBridge({ start, end, high }: NativeBridgeRecord,
  { rx, ry }: NativeZoneCellPosition, tolerance: number): boolean {
  return high && (start.rx === end.rx
    ? ry >= start.ry && ry <= end.ry && Math.abs(rx - start.rx) <= tolerance
    : rx >= start.rx && rx <= end.rx && Math.abs(ry - start.ry) <= tolerance);
}

// Retail's 13 × 8 table at 0x0082A594, represented by the admitted columns.
export const nativeMovementPassability: ReadonlyArray<readonly [MovementZone, number]> = [
  [MovementZone.Normal, 0x01], [MovementZone.Crusher, 0x03], [MovementZone.Destroyer, 0x07],
  [MovementZone.AmphibiousDestroyer, 0x3f], [MovementZone.AmphibiousCrusher, 0x1b], [MovementZone.Amphibious, 0x19],
  [MovementZone.Subterranean, 0x47], [MovementZone.Infantry, 0x21], [MovementZone.InfantryDestroyer, 0x27],
  [MovementZone.Fly, 0x7f], [MovementZone.Water, 0x10], [MovementZone.WaterBeach, 0x18], [MovementZone.CrusherAll, 0x07],
];
export const nativeMovementRows = nativeMovementPassability.map(([zone]) => zone);
const movementMask = new Map(nativeMovementPassability);

export function getNativeMovementPassability(movementZone: MovementZone): number {
  return movementMask.get(movementZone) ?? 0;
}

export function isNativeZonePassable(movementZone: MovementZone, reducedClass: number): boolean {
  return reducedClass >= 0 && reducedClass < 8 && !!(getNativeMovementPassability(movementZone) & (1 << reducedClass));
}

export const nativeNoBridgeRecord = 0xffffffff;
const rawOutsideZone = 0xffff;

/** Native Size diamond, independent of the currently playable LocalSize. */
export function isWithinNativeMapSize(size: { width: number; height: number }, cell: NativeZoneCellPosition): boolean {
  const x = (cell.rx << 16) >> 16;
  const y = (cell.ry << 16) >> 16;
  return size.width < x + y && x + y <= size.width + 2 * size.height && Math.abs(x - y) < size.width;
}

interface ScanlineRun {
  seedX: number;
  y: number;
  left: number;
  right: number;
  x: number;
  below: boolean;
}

export class NativeMovementZones {
  private readonly side: number;
  private readonly classes: Uint8Array;
  private readonly levels: Uint8Array;
  private readonly bridgeCells: Uint8Array;
  private readonly baseIds: Uint32Array;
  private bridgeRecords: readonly NativeBridgeRecord[];
  private readonly rows = new Map<MovementZone, Uint32Array>();
  private dirty = true;
  private revision = 0;

  constructor(size: { width: number; height: number }, cells: Iterable<NativeZoneCell>,
    bridgeRecords: readonly NativeBridgeRecord[] = [], private readonly signedLevels = false) {
    this.side = size.width + size.height + 1;
    const count = this.side * this.side;
    this.classes = new Uint8Array(count).fill(NativeTerrainClass.Outside);
    this.levels = new Uint8Array(count);
    this.bridgeCells = new Uint8Array(count);
    this.baseIds = new Uint32Array(count);
    this.bridgeRecords = bridgeRecords;
    for (const cell of cells) this.updateCell(cell);
  }

  updateCell(cell: NativeZoneCell): void {
    const index = this.index(cell.rx, cell.ry);
    if (index === undefined) return;
    const level = cell.level & 0xff;
    const flags = Number(!!cell.structuralBridge) | (Number(!!cell.highBridgeLand) << 1);
    if (this.bridgeCells[index] !== flags) {
      this.bridgeCells[index] = flags;
      this.revision++;
    }
    if (this.classes[index] === cell.reducedClass && this.levels[index] === level) return;
    this.classes[index] = cell.reducedClass;
    this.levels[index] = level;
    this.dirty = true;
    this.revision++;
  }

  setBridgeRecords(records: readonly NativeBridgeRecord[]): void {
    this.bridgeRecords = records;
    this.dirty = true;
    this.revision++;
  }

  getRevision(): number { return this.revision; }

  getBridgeLinks(): ReadonlyArray<readonly [NativeZoneCellPosition, NativeZoneCellPosition]> {
    return this.bridgeRecords.filter(({ active }) => active).map(record => [record.start, record.end] as const);
  }

  getBaseZone(cell: NativeZoneCellPosition): number {
    this.ensureBuilt();
    return this.baseIds[this.projectedIndex(cell)];
  }

  getTerrainClass(cell: NativeZoneCellPosition): NativeTerrainClass {
    const index = this.index(cell.rx, cell.ry);
    return index === undefined ? NativeTerrainClass.Outside : this.classes[index];
  }

  /** The raw return of MapClass::GetZoneID (0x0056D230). */
  getZoneId(cell: NativeZoneCellPosition, movementZone: MovementZone, checkBridge: boolean): number | undefined {
    if (!movementMask.has(movementZone)) return undefined;
    const selected = checkBridge ? this.resolveBridgeCell(cell) : cell;
    if (!selected) return nativeNoBridgeRecord;
    const base = this.getBaseZone(selected);
    return this.rows.get(movementZone)?.[base];
  }

  private index(x: number, y: number): number | undefined {
    return x >= 0 && y >= 0 && x < this.side && y < this.side ? x + y * this.side : undefined;
  }

  private projectedIndex(cell: NativeZoneCellPosition): number {
    const x = (cell.rx << 16) >> 16;
    const y = (cell.ry << 16) >> 16;
    return Math.max(0, Math.min(this.baseIds.length - 1, (Math.imul(y, this.side) + x) | 0));
  }

  private bridgeFlags(x: number, y: number): number {
    const index = this.index(x, y);
    return index === undefined ? 0 : this.bridgeCells[index];
  }

  private resolveBridgeCell({ rx, ry }: NativeZoneCellPosition): NativeZoneCellPosition | undefined {
    if (!(this.bridgeFlags(rx, ry) & 1)) return { rx, ry };
    // FindBridgeRecord uses array order and a one-cell perpendicular tolerance.
    const record = this.bridgeRecords.find(record => matchesNativeHighBridge(record, { rx, ry }, 1));
    if (!record || record.active) return record?.start;
    const vertical = record.start.rx === record.end.rx;
    while (this.bridgeFlags(rx, ry) & 1) {
      rx += Number(!vertical);
      ry += Number(vertical);
    }
    return this.bridgeFlags(rx, ry) & 2 ? record.end : record.start;
  }

  private levelGap(first: number, second: number): number {
    if (this.signedLevels) return Math.abs(((first << 24) >> 24) - ((second << 24) >> 24));
    return Math.abs(first - second);
  }

  private ensureBuilt(): void {
    if (!this.dirty) return;
    this.baseIds.fill(0);
    const nodeClasses = [NativeTerrainClass.Outside];
    const neighbors: Set<number>[] = [new Set()];
    const connect = (a: number, b: number): void => {
      if (!a || !b || a === b) return;
      neighbors[a].add(b);
      neighbors[b].add(a);
    };
    // RebuildZoneConnectivity calls the scanline flood in increasing Ry/Rx
    // order. The two horizontal carries and both adjacent rows differ.
    const runs: ScanlineRun[] = [];
    for (let index = 0; index < this.baseIds.length; index++) {
      const terrainClass = this.classes[index];
      if (terrainClass === NativeTerrainClass.Outside || this.baseIds[index]) continue;
      const node = nodeClasses.length;
      nodeClasses.push(terrainClass);
      neighbors.push(new Set());
      const fillRun = (seedX: number, y: number): ScanlineRun => {
        const row = y * this.side;
        let carried = this.levels[row + seedX];
        const sweep = (step: -1 | 1, maxGap: number): number => {
          let x = seedX;
          for (; x >= 0 && x < this.side; x += step) {
            const at = row + x;
            if (this.classes[at] !== terrainClass || this.levelGap(carried, this.levels[at]) >= maxGap) break;
            this.baseIds[at] = node;
            carried = this.levels[at];
          }
          if (x >= 0 && x < this.side && (terrainClass === NativeTerrainClass.Impassable ||
            this.levelGap(this.levels[row + x], this.levels[row + x - step]) < 2)) {
            connect(this.baseIds[row + x], node);
          }
          return x;
        };
        const left = sweep(-1, 2);
        return { seedX, y, left, right: sweep(1, 4), x: left, below: false };
      };
      runs.push(fillRun(index % this.side, Math.floor(index / this.side)));
      while (runs.length) {
        const run = runs[runs.length - 1];
        if (run.x > run.right) {
          if (!run.below) {
            run.below = true;
            run.x = run.left;
          } else {
            runs.pop();
            const parent = runs[runs.length - 1];
            if (parent) parent.x += run.right - run.seedX - Number(parent.below);
          }
          continue;
        }
        const y = run.y + (run.below ? 1 : -1);
        const candidate = this.index(run.x, y);
        const reference = this.index(Math.min(run.x + 1, run.right - 1), run.y);
        if (candidate !== undefined && reference !== undefined) {
          const previous = this.baseIds[candidate];
          const nearLevel = this.levelGap(this.levels[candidate], this.levels[reference]) < 2;
          if (!previous && this.classes[candidate] === terrainClass && nearLevel) {
            runs.push(fillRun(run.x, y));
            continue;
          }
          if (nearLevel || terrainClass === NativeTerrainClass.Impassable) connect(previous, node);
        }
        run.x++;
      }
    }
    for (const { start, end, active } of this.bridgeRecords) {
      if (active) connect(this.baseIds[this.projectedIndex(start)], this.baseIds[this.projectedIndex(end)]);
    }
    // A base cluster may have been marked again by a horizontal carry. The
    // original reads the first surviving cell's class for each base ID.
    nodeClasses.fill(NativeTerrainClass.Outside);
    this.baseIds.forEach((base, index) => {
      if (base && nodeClasses[base] === NativeTerrainClass.Outside) nodeClasses[base] = this.classes[index];
    });
    this.rows.clear();
    const queue = new Uint32Array(nodeClasses.length);
    for (const movementZone of nativeMovementRows) {
      const row = new Uint32Array(nodeClasses.length);
      row[0] = rawOutsideZone;
      let label = 2;
      for (let node = 1; node < nodeClasses.length; node++) {
        if (row[node]) continue;
        if (!isNativeZonePassable(movementZone, nodeClasses[node])) {
          row[node] = 1;
          continue;
        }
        row[node] = label;
        queue[0] = node;
        let length = 1;
        for (let index = 0; index < length; index++) {
          for (const neighbor of neighbors[queue[index]]) {
            if (row[neighbor] || !isNativeZonePassable(movementZone, nodeClasses[neighbor])) continue;
            row[neighbor] = label;
            queue[length++] = neighbor;
          }
        }
        label++;
      }
      this.rows.set(movementZone, row);
    }
    this.dirty = false;
  }
}
