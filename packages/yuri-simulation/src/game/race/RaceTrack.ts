import { base64StringToUint8Array } from "../../util/string";
import { rampHeights } from "../theater/rampHeights";
import type { RaceLandKind } from "./RaceSession";
import type { RaceRepairDepot, RaceSurface } from "./RaceTypes";

export type RaceMapData = typeof import("./maps/arctic.json");

export interface RaceTrackCell {
  rx: number;
  ry: number;
  kind: RaceLandKind;
  height: number;
  groundHeight: number;
  ramp: number;
  terrain: number;
  color: number;
  tileNum: number;
  subTile: number;
  sourceZ: number;
  bridge: boolean;
  bridgeAxis: number;
  outside: boolean;
  obstacleHeight: number;
}
export interface RaceTrackPoint {
  rx: number;
  ry: number;
  facing: number;
}
export interface RaceScenery {
  rx: number;
  ry: number;
  name: string;
  kind: "tree" | "rock" | "building";
  width: number;
  depth: number;
}
export interface RaceTrackDefinition {
  dispose(): void;
  id: string;
  fileName: string;
  title: string;
  titleKey: string;
  sourceFile: string;
  sourceSha256: string;
  lapsToWin: number;
  maxPlayers: number;
  mapWidth: number;
  mapHeight: number;
  theater: "TEMPERATE" | "SNOW";
  cells: ReadonlyMap<string, RaceTrackCell>;
  objects: RaceScenery[];
  starts: RaceTrackPoint[];
  checkpoints: RaceTrackPoint[];
  routes: RaceTrackPoint[][];
  itemSpawns: RaceTrackPoint[];
  repairDepots: RaceRepairDepot[];
}
export const RACE_HEIGHT_SCALE = Math.SQRT2 / Math.sqrt(3) / 2;
export const raceCellKey = (rx: number, ry: number): string => `${rx},${ry}`;

export function enumerateIsoCells(
  mapWidth: number,
  mapHeight: number,
): Array<{ rx: number; ry: number; dx: number; dy: number }> {
  const cells = [];
  for (let y = 0; y < mapHeight; y++)
    for (let x = 0; x < 2 * mapWidth - 1; x++) {
      const dy = 2 * y + (x % 2);
      const rx = (x + dy) / 2 + 1;
      cells.push({ rx, ry: dy - rx + mapWidth + 1, dx: x, dy });
    }
  return cells;
}
export function landAtTrack(
  track: RaceTrackDefinition,
  x: number,
  y: number,
  scale = 256,
): RaceLandKind {
  return (
    track.cells.get(raceCellKey(Math.floor(x / scale), Math.floor(y / scale)))
      ?.kind ?? "blocked"
  );
}
export function cellHeight(
  cell: RaceTrackCell,
  x: number,
  y: number,
  ground = false,
): number {
  if (cell.bridge && !ground) return cell.height;
  const r = rampHeights[cell.ramp];
  return (
    cell.groundHeight +
    (r[1] * (1 - x) * (1 - y) +
      r[2] * x * (1 - y) +
      r[0] * (1 - x) * y +
      r[3] * x * y) *
      RACE_HEIGHT_SCALE
  );
}
export function heightAtTrack(
  track: RaceTrackDefinition,
  x: number,
  y: number,
  scale = 256,
): number {
  const tx = x / scale,
    ty = y / scale;
  const cell = track.cells.get(raceCellKey(Math.floor(tx), Math.floor(ty)));
  return cell ? cellHeight(cell, tx - cell.rx, ty - cell.ry) : 0;
}

/** Heights in simulation leptons. Water is the visible surface, not the seabed. */
export function surfaceAtTrack(
  track: RaceTrackDefinition,
  x: number,
  y: number,
): RaceSurface {
  const tx = x / 256,
    ty = y / 256;
  const cell = track.cells.get(raceCellKey(Math.floor(tx), Math.floor(ty)));
  if (!cell)
    return {
      height: 0,
      water: false,
      landable: false,
      boundary: true,
      obstacleTop: undefined,
    };
  const height =
    cell.terrain === 9 && !cell.bridge
      ? cell.groundHeight + 0.045
      : cellHeight(cell, tx - cell.rx, ty - cell.ry);
  return {
    height: height * 256,
    water: cell.terrain === 9 && !cell.bridge,
    // RTS cliff tiles forbid pathfinding, but their rendered horizontal tops
    // still support a vehicle. Only the height drop makes it leave the ground.
    landable:
      !cell.outside &&
      !cell.obstacleHeight &&
      (cell.terrain !== 9 || cell.bridge),
    boundary: cell.outside,
    obstacleTop: cell.obstacleHeight
      ? (height + cell.obstacleHeight) * 256
      : undefined,
  };
}
/** The swept circle and visible mesh share the same surface, including bridge decks. */
export function canMoveOnTrack(
  track: RaceTrackDefinition,
  x: number,
  y: number,
  toX: number,
  toY: number,
  radius = 96,
): boolean {
  const before = heightAtTrack(track, x, y);
  const center = heightAtTrack(track, toX, toY);
  if (Math.abs(center - before) > 0.46) return false;
  for (const [dx, dy] of [
    [0, 0],
    [radius, 0],
    [-radius, 0],
    [0, radius],
    [0, -radius],
    [radius * 0.707, radius * 0.707],
    [-radius * 0.707, radius * 0.707],
    [radius * 0.707, -radius * 0.707],
    [-radius * 0.707, -radius * 0.707],
  ]) {
    if (landAtTrack(track, toX + dx, toY + dy) === "blocked") return false;
    if (Math.abs(heightAtTrack(track, toX + dx, toY + dy) - center) > 0.46)
      return false;
  }
  return true;
}
function navigable(
  from: RaceTrackCell,
  to: RaceTrackCell | undefined,
  allowForest: boolean,
): to is RaceTrackCell {
  return (
    !!to &&
    to.kind !== "blocked" &&
    (allowForest || to.kind !== "forest") &&
    Math.abs(cellHeight(from, 0.5, 0.5) - cellHeight(to, 0.5, 0.5)) < 0.62
  );
}
/** Four-neighbour BFS cannot cut diagonally through solid obstacles or bridge corners. */
export function findTrackPath(
  track: Pick<RaceTrackDefinition, "cells">,
  start: RaceTrackPoint,
  end: RaceTrackPoint,
  allowForest = true,
): RaceTrackPoint[] {
  const path = tryFindTrackPath(track, start, end, allowForest);
  if (!path) throw new Error(`Race route is disconnected: ${start.rx},${start.ry} to ${end.rx},${end.ry}`);
  return path;
}

/** A moving combat target may be airborne or on an unreachable ledge. */
export function tryFindTrackPath(
  track: Pick<RaceTrackDefinition, "cells">,
  start: RaceTrackPoint,
  end: RaceTrackPoint,
  allowForest = true,
): RaceTrackPoint[] | undefined {
  const source = track.cells.get(raceCellKey(start.rx, start.ry));
  if (!source || source.kind === "blocked")
    return;
  const destination = track.cells.get(raceCellKey(end.rx, end.ry));
  if (!destination || destination.kind === "blocked") return;
  const target = raceCellKey(end.rx, end.ry);
  const queue = [source];
  const parents = new Map<string, RaceTrackCell | undefined>([
    [raceCellKey(source.rx, source.ry), undefined],
  ]);
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const current = queue[cursor];
    const key = raceCellKey(current.rx, current.ry);
    if (key === target) {
      const path: RaceTrackPoint[] = [];
      for (
        let cell: RaceTrackCell | undefined = current;
        cell;
        cell = parents.get(raceCellKey(cell.rx, cell.ry))
      )
        path.push({ rx: cell.rx, ry: cell.ry, facing: 0 });
      return path.reverse();
    }
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const nextKey = raceCellKey(current.rx + dx, current.ry + dy);
      const next = track.cells.get(nextKey);
      if (!parents.has(nextKey) && navigable(current, next, allowForest)) {
        parents.set(nextKey, current);
        queue.push(next);
      }
    }
  }
}
export function deriveRaceTrack(source: RaceMapData): RaceTrackDefinition {
  if (source.theater !== "SNOW" && source.theater !== "TEMPERATE")
    throw new Error(`Unsupported race theater ${source.theater}`);
  const objects: RaceScenery[] = source.objects.map((object) => {
    if (
      object.kind !== "tree" &&
      object.kind !== "rock" &&
      object.kind !== "building"
    )
      throw new Error(`Unknown race scenery ${object.name}`);
    return { ...object, kind: object.kind };
  });
  const cells = new Map<string, RaceTrackCell>();
  for (const [
    rx,
    ry,
    z,
    terrain,
    ramp,
    color,
    tileNum,
    subTile,
    deck,
    axis,
  ] of decodeCells(source.packedCells)) {
    const bridge = deck >= 0;
    const blocked = [5, 7, 8, 9, 15].includes(terrain);
    const dx = rx - ry + source.width - 1;
    const dy = rx + ry - source.width - 1;
    const bounds = source.localSize;
    const outside =
      dx < bounds.x * 2 ||
      dx >= (bounds.x + bounds.width) * 2 ||
      dy < bounds.y * 2 ||
      dy >= (bounds.y + bounds.height) * 2;
    cells.set(raceCellKey(rx, ry), {
      rx,
      ry,
      sourceZ: z,
      tileNum,
      subTile,
      terrain,
      ramp,
      color,
      groundHeight: z * RACE_HEIGHT_SCALE - (terrain === 9 ? 0.35 : 0),
      height: (bridge ? deck : z) * RACE_HEIGHT_SCALE,
      bridge,
      bridgeAxis: axis,
      outside,
      obstacleHeight: [5, 7, 8].includes(terrain) ? 0.7 : 0,
      kind: outside
        ? "blocked"
        : bridge
          ? "track"
          : blocked
            ? "blocked"
            : [6, 11, 12].includes(terrain)
              ? "track"
              : terrain === 10
                ? "shoulder"
                : "off",
    });
  }
  for (const object of source.objects)
    for (let y = 0; y < object.depth; y++)
      for (let x = 0; x < object.width; x++) {
        const cell = cells.get(raceCellKey(object.rx + x, object.ry + y));
        if (cell && !cell.bridge) {
          if (object.kind === "tree") {
            // Vegetation slows cars, without filling the visible trunk gaps
            // with a solid cell. Never override underlying water/cliffs/rocks.
            if (cell.kind !== "blocked") cell.kind = "forest";
          } else {
            cell.kind = "blocked";
            cell.obstacleHeight = object.kind === "rock" ? 0.9 : 2;
          }
        }
      }
  // Keep the road layout and service areas in their existing clearings.
  const clearForRoad = (cell: RaceTrackCell): boolean =>
    cell.kind !== "blocked" && cell.kind !== "forest";
  const nearestOpen = (rx: number, ry: number): RaceTrackPoint => {
    for (let r = 0; r < 18; r++)
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue;
          const c = cells.get(raceCellKey(rx + x, ry + y));
          if (c && clearForRoad(c) && !c.bridge && !c.ramp)
            return { rx: c.rx, ry: c.ry, facing: 0 };
        }
    throw new Error(`No race grid near original start ${rx},${ry}`);
  };
  const original = source.starts.map((p) => nearestOpen(p.x, p.y));
  const cx = original.reduce((s, p) => s + p.rx, 0) / original.length;
  const cy = original.reduce((s, p) => s + p.ry, 0) / original.length;
  const ordered = [...original].sort(
    (a, b) =>
      Math.atan2(a.ry - cy, a.rx - cx) - Math.atan2(b.ry - cy, b.rx - cx),
  );
  const startIndex = ordered.indexOf(original[0]);
  const tour = [...ordered.slice(startIndex), ...ordered.slice(0, startIndex)];
  const checkpoints = [...tour.slice(1), tour[0]];
  const routes = checkpoints.map((end, index) =>
    findTrackPath(
      { cells },
      index === 0 ? tour[0] : checkpoints[index - 1],
      end,
      false,
    ),
  );
  for (const path of routes)
    for (const p of path)
      for (let y = -1; y <= 1; y++)
        for (let x = -1; x <= 1; x++) {
          const cell = cells.get(raceCellKey(p.rx + x, p.ry + y));
          if (cell && clearForRoad(cell)) cell.kind = "track";
        }
  const departure = routes[0][Math.min(6, routes[0].length - 1)];
  const facing =
    (Math.atan2(departure.ry - tour[0].ry, departure.rx - tour[0].rx) * 180) /
    Math.PI;
  const starts: RaceTrackPoint[] = [];
  const occupied = new Set<string>();
  for (let r = 0; starts.length < 8 && r < 12; r++)
    for (let y = -r; y <= r && starts.length < 8; y++)
      for (let x = -r; x <= r && starts.length < 8; x++) {
        const p = nearestOpen(tour[0].rx + x * 2, tour[0].ry + y * 2);
        const key = raceCellKey(p.rx, p.ry);
        if (!occupied.has(key)) {
          occupied.add(key);
          starts.push({ ...p, facing });
        }
      }
  if (starts.length !== 8)
    throw new Error("Race start grid must fit eight distinct cars");
  const itemSpawns = routes.flatMap((path) =>
    [0.25, 0.6, 0.85].map((t) => path[Math.floor((path.length - 1) * t)]),
  );
  for (let i = 0; i < checkpoints.length; i++) {
    const next = routes[(i + 1) % routes.length];
    const departure = next[Math.min(4, next.length - 1)];
    checkpoints[i].facing =
      (Math.atan2(
        departure.ry - checkpoints[i].ry,
        departure.rx - checkpoints[i].rx,
      ) *
        180) /
      Math.PI;
  }
  // Three drive-through 3x3 workshops alongside the route, with a level, unobstructed apron.
  const routeCells = new Set(routes.flat().map((p) => raceCellKey(p.rx, p.ry)));
  const repairDepots: RaceRepairDepot[] = [1, 4, 7].map((segment, id) => {
    const route = routes[segment];
    for (let delta = 0; delta < route.length; delta++) {
      const point =
        route[(Math.floor(route.length * 0.45) + delta) % route.length];
      for (const [dx, dy] of [
        [0, 3],
        [0, -3],
        [3, 0],
        [-3, 0],
      ]) {
        const rx = point.rx + dx,
          ry = point.ry + dy;
        const center = cells.get(raceCellKey(rx, ry));
        if (
          !center ||
          center.bridge ||
          center.ramp ||
          !clearForRoad(center)
        )
          continue;
        let clear = true;
        for (let y = -2; y <= 2; y++)
          for (let x = -2; x <= 2; x++) {
            const cell = cells.get(raceCellKey(rx + x, ry + y));
            if (
              !cell ||
              !clearForRoad(cell) ||
              cell.bridge ||
              cell.ramp ||
              cell.height !== center.height
            )
              clear = false;
          }
        if (!clear) continue;
        const depot = {
          id,
          x: (rx + 0.5) * 256,
          y: (ry + 0.5) * 256,
          facing: dx ? 0 : 90,
        };
        const a = (depot.facing * Math.PI) / 180;
        if (
          [
            [-0.62, 1.26],
            [0.9, 1.28],
          ].some(([u, v]) =>
            routeCells.has(
              raceCellKey(
                Math.floor(rx + 0.5 + Math.cos(a) * u - Math.sin(a) * v),
                Math.floor(ry + 0.5 + Math.sin(a) * u + Math.cos(a) * v),
              ),
            ),
          )
        )
          continue;
        if (
          starts.some((p) => Math.hypot(p.rx - rx, p.ry - ry) < 4) ||
          checkpoints.some((p) => Math.hypot(p.rx - rx, p.ry - ry) < 4)
        )
          continue;
        // Connect the apron to the road without changing any original terrain heights.
        for (let n = 0; n <= 3; n++) {
          const cell = cells.get(
            raceCellKey(point.rx + (dx * n) / 3, point.ry + (dy * n) / 3),
          );
          if (cell && clearForRoad(cell)) cell.kind = "track";
        }
        return depot;
      }
    }
    throw new Error(
      `No safe repair depot beside route ${segment} on ${source.id}`,
    );
  });
  for (const depot of repairDepots) {
    const a = (depot.facing * Math.PI) / 180;
    for (const [u, v] of [
      [-0.62, 1.26],
      [0.9, 1.28],
    ]) {
      const cell = cells.get(
        raceCellKey(
          Math.floor(depot.x / 256 + Math.cos(a) * u - Math.sin(a) * v),
          Math.floor(depot.y / 256 + Math.sin(a) * u + Math.cos(a) * v),
        ),
      );
      if (!cell) throw new Error("Repair depot support is outside the map");
      cell.kind = "blocked";
      cell.obstacleHeight = 0.9;
    }
  }
  return {
    id: source.id,
    fileName: `ra2web_race_${source.id}.map`,
    title: `${source.title} · 自由竞速`,
    titleKey:
      source.id === "arctic" ? "GUI:RaceMapArctic" : "GUI:RaceMapLongMarch",
    sourceFile: source.source,
    sourceSha256: source.sourceSha256,
    lapsToWin: 3,
    maxPlayers: 8,
    mapWidth: source.width,
    mapHeight: source.height,
    theater: source.theater,
    cells,
    objects,
    starts,
    checkpoints,
    routes,
    itemSpawns,
    repairDepots,
    dispose(): void {
      cells.clear();
      objects.length = 0;
      for (const route of routes) route.length = 0;
      routes.length = 0;
      itemSpawns.length = 0;
    },
  };
}
/** Reachable clear ground, shared by every client's seeded crate placement. */
export function raceCrateSpawnPool(track: RaceTrackDefinition): RaceTrackPoint[] {
  const start = track.cells.get(raceCellKey(track.starts[0].rx, track.starts[0].ry))!;
  const queue = [start], seen = new Set([raceCellKey(start.rx, start.ry)]), result: RaceTrackPoint[] = [];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    if (cell.kind !== "forest" && !cell.bridge && !cell.ramp && (cell.rx * 7 + cell.ry) % 3 === 0 &&
        canMoveOnTrack(track, (cell.rx + 0.5) * 256, (cell.ry + 0.5) * 256, (cell.rx + 0.5) * 256, (cell.ry + 0.5) * 256, 128))
      result.push({ rx: cell.rx, ry: cell.ry, facing: 0 });
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const key = raceCellKey(cell.rx + dx, cell.ry + dy), next = track.cells.get(key);
      if (!seen.has(key) && navigable(cell, next, true)) { seen.add(key); queue.push(next); }
    }
  }
  if (result.length < 24) throw new Error(`Race map ${track.id} has too few reachable crate positions`);
  return result;
}
function* decodeCells(
  encoded: string,
): Generator<
  readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ]
> {
  const bytes = base64StringToUint8Array(encoded);
  if (bytes.length % 16) throw new Error("Invalid packed race terrain");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  for (let offset = 0; offset < bytes.length; offset += 16)
    yield [
      view.getUint16(offset, true),
      view.getUint16(offset + 2, true),
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      view.getUint32(offset + 7, true),
      view.getUint16(offset + 11, true),
      bytes[offset + 13],
      view.getInt8(offset + 14),
      view.getInt8(offset + 15),
    ];
}
