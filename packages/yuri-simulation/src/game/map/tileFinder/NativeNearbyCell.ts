import { Coords } from '../../Coords';

interface Cell {
  rx: number;
  ry: number;
  z: number;
}

type CellAddress = Pick<Cell, 'rx' | 'ry'>;

interface NearbyCellQuery<Tile extends Cell> {
  cellAt(rx: number, ry: number): Tile | undefined;
  admits(tile: Tile): boolean;
  target?: CellAddress;
  footprint?: {
    width: number;
    height: number;
    admits(tile: Tile | undefined): boolean;
  };
  hasBridgeForwardSide(tile: Tile): boolean;
  bridgeHeight(tile: Tile): number | undefined;
  radiusCap: number;
}

export interface NearbyCellBridgeObject<Tile extends Cell> {
  tile: Tile;
  tileElevation: number;
  isOverlay(): boolean;
  isHighBridge?(): boolean;
  isXBridge?(): boolean;
}

export function readNearbyCellBridge<Tile extends Cell>(
  tile: Tile, cellAt: NearbyCellQuery<Tile>['cellAt'], objectsAt: (tile: Tile) => readonly NearbyCellBridgeObject<Tile>[],
): { height?: number; forward: boolean } {
  // The marked high-bridge deck starts before the authored overlay; its
  // forward projection bit reaches one cell beyond the structural span.
  const stamps: Array<{ x: number; y: number; height: number; offset: number }> = [];
  for (const [dx, dy] of [[0, 1], [1, 0]]) {
    for (let offset = -2; offset <= 2; offset++) {
      const anchor = cellAt(tile.rx + dx * offset, tile.ry + dy * offset);
      if (!anchor) continue;
      const overlay = objectsAt(anchor).find(object => object.tile === anchor &&
        object.isOverlay() && object.isHighBridge?.() && object.isXBridge?.() === !!dy);
      if (overlay) stamps.push({ x: anchor.rx + dx, y: anchor.ry + dy, height: anchor.z + overlay.tileElevation, offset });
    }
  }
  const facts: { height?: number; forward: boolean } = { forward: false };
  for (const stamp of stamps.sort((a, b) => a.y - b.y || a.x - b.x)) {
    facts.forward = stamp.offset !== -2;
    if (stamp.offset !== 2) facts.height = stamp.height;
  }
  return facts;
}

/** MapClass::Find_Nearby_Passable_Cell 0x56DC20. */
export function findNearbyPassableCell<Tile extends Cell>(origin: CellAddress, frame: number, query: NearbyCellQuery<Tile>): Tile | undefined {
  const direct: Tile[] = [];
  const indirect: Tile[] = [];
  for (let radius = 0; radius < Math.min(query.radiusCap, 32); radius++) {
    for (const [rx, ry] of ringCells(origin, radius)) {
      const tile = query.cellAt(rx, ry);
      if (!tile || !query.admits(tile) || !fitsFootprint(tile, query)) continue;
      (isDirectCell(tile, query) ? direct : indirect).push(tile);
      if (direct.length + indirect.length === 24) break;
    }
    if (direct.length || indirect.length === 24) break;
  }
  const candidates = direct.length ? direct : indirect;
  const target = query.target;
  if (target && (target.rx || target.ry)) {
    // 0x56E6F0 ranks the height-projected pool by distance to the supplied
    // target. Equal distances keep the earlier cell in the native ring walk.
    let nearest: Tile | undefined;
    let distance = Infinity;
    for (const tile of candidates) {
      const candidateDistance = (tile.rx - target.rx) ** 2 + (tile.ry - target.ry) ** 2;
      if (candidateDistance >= distance) continue;
      distance = candidateDistance;
      nearest = tile;
    }
    return nearest;
  }
  return candidates.length ? candidates[frame % candidates.length] : undefined;
}

// The candidate cell is the CellRect's north-west anchor. A 3×3 scan must
// not shift the returned target to its center, nor clip its secondary cells
// against the anchor's playfield boundary.
function fitsFootprint<Tile extends Cell>(anchor: Tile, { footprint, cellAt }: NearbyCellQuery<Tile>): boolean {
  if (!footprint) return true;
  for (let dx = 0; dx < footprint.width; dx++) {
    for (let dy = 0; dy < footprint.height; dy++) {
      if (!footprint.admits(cellAt(anchor.rx + dx, anchor.ry + dy))) return false;
    }
  }
  return true;
}

function* ringCells({ rx, ry }: CellAddress, radius: number): Generator<[number, number]> {
  for (let dx = -radius; dx <= radius; dx++) {
    yield [rx + dx, ry - radius];
    yield [rx + dx, ry + radius];
  }
  for (let dy = 1 - radius; dy < radius; dy++) {
    yield [rx - radius, ry + dy];
    yield [rx + radius, ry + dy];
  }
}

// 0x6D6410 projects the candidate along the terrain height ray. An indirect
// cell can be used only when there are no direct cells in the search pool.
function isDirectCell<Tile extends Cell>(tile: Tile, query: NearbyCellQuery<Tile>): boolean {
  const size = Coords.LEPTONS_PER_TILE;
  const usesDeck = query.hasBridgeForwardSide(tile);
  for (let offset = 0x678; ; offset -= 8) {
    const x = tile.rx * size + offset;
    const y = tile.ry * size + offset;
    const rx = Math.trunc(x / size);
    const ry = Math.trunc(y / size);
    if (rx === tile.rx && ry === tile.ry) return true;
    const probe = query.cellAt(rx, ry);
    const height = (probe && usesDeck ? query.bridgeHeight(probe) : undefined) ?? probe?.z ?? 0;
    const shift = (height - tile.z) * (size / 2);
    if (Math.trunc((x - shift) / size) <= tile.rx && Math.trunc((y - shift) / size) <= tile.ry) return false;
  }
}
