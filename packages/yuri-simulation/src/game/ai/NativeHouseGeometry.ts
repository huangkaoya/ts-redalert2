import type { Game } from '../Game';
import type { GameBuildingObject } from '../GameContracts';
import { SpeedType } from '../type/SpeedType';
import { LandType } from '../type/LandType';

type HouseMap = InstanceType<typeof Game>['map'];
type HouseOwner = ReturnType<InstanceType<typeof Game>['getAllPlayers']>[number];
type HouseTile = NonNullable<ReturnType<HouseMap['tiles']['getByMapCoords']>>;
export interface NativeHouseCell { rx: number; ry: number }
type LeptonCoords = readonly [number, number, number];

export interface NativeBaseBuilding {
  cost: number;
  coords: LeptonCoords;
}

export interface NativeBaseProjection {
  primary?: NativeHouseCell;
  radius: number;
}

export function projectNativeHouseBuildings(
  map: HouseMap, owner: HouseOwner, alternate: NativeHouseCell | undefined, frame: number,
): NativeBaseProjection {
  const buildings = [...owner.buildings] as unknown as GameBuildingObject[];
  const live = buildings.filter((building) => building.isSpawned && !building.isDestroyed && building.healthTrait.health > 0);
  return projectNativeHouseBase(map, buildings.length, live.map(({ rules, tile, art: { foundation } }) => ({
    cost: owner.production?.getObjectCost(rules, true) ?? rules.cost,
    coords: [tile.rx * 256 + foundation.width * 128, tile.ry * 256 + foundation.height * 128, tile.z * 104],
  })), alternate, frame);
}

/** The Find_Nearby_Passable_Cell path shared by House base and ground-rally promotion. */
export function findNativeHousePassableCell(
  map: HouseMap, seed: NativeHouseCell, footprint: number, frame: number,
  speed = SpeedType.Foot, admits?: (tile: HouseTile) => boolean,
): HouseTile | undefined {
  const direct: HouseTile[] = [];
  const screened: HouseTile[] = [];
  const mapSize = map.tiles.getMapSize();
  const cap = Math.min(32, mapSize.width + mapSize.height);
  const visit = (rx: number, ry: number): void => {
    if (direct.length + screened.length >= 24) return;
    const anchor = map.tiles.getByMapCoords(rx, ry);
    if (!anchor || !map.isWithinBounds(anchor) || (admits && !admits(anchor))) return;
    for (let x = 0; x < footprint; x++) for (let y = 0; y < footprint; y++) {
      const tile = map.tiles.getByMapCoords(rx + x, ry + y);
      if (!tile || tile.landType === LandType.Wall) return;
      const bridge = tile.onBridgeLandType !== undefined;
      if (!bridge && !map.terrain.getAllocatedTilePassableSpeed(tile, speed, speed === SpeedType.Foot, false)) return;
      if (map.getGroundObjectsOnTile(tile).some((object) => object.isUnit() && !!object.onBridge === bridge)) return;
    }
    (isDirectHouseCell(map, anchor) ? direct : screened).push(anchor);
  };

  // Square perimeters in native paired top/bottom and left/right order.
  for (let radius = 0; radius < cap; radius++) {
    for (let dx = -radius; dx <= radius; dx++) {
      visit(seed.rx + dx, seed.ry - radius);
      visit(seed.rx + dx, seed.ry + radius);
    }
    for (let dy = 1 - radius; dy < radius; dy++) {
      visit(seed.rx - radius, seed.ry + dy);
      visit(seed.rx + radius, seed.ry + dy);
    }
    if (direct.length || screened.length >= 24) break;
  }
  const pool = direct.length ? direct : screened;
  return pool.length ? pool[(frame >>> 0) % pool.length] : undefined;
}

/** House501AC0 variant 0 consumes the clamped radius draw and one direction. */
export function nativeHouseReturnSeed(
  base: NativeHouseCell | undefined, radius: number, cellGridSide: number,
  draw: (min: number, max: number) => number,
): NativeHouseCell {
  const magnitude = draw(0, Math.min(2048, Math.max(768, radius)));
  const direction = draw(0, 255) * Math.PI / 128;
  const x = base ? base.rx * 256 + 128 : 0;
  const y = base ? base.ry * 256 + 128 : 0;
  const offsetX = Math.trunc(x + Math.fround(Math.sin(direction)) * magnitude);
  const offsetY = Math.trunc(y - Math.fround(Math.cos(direction)) * magnitude);
  const cellX = Math.trunc(offsetX / 256);
  const cellY = Math.trunc(offsetY / 256);
  if (cellX < 0 || cellX >= cellGridSide || cellY < 0 || cellY >= cellGridSide) return base ?? { rx: 0, ry: 0 };
  return {
    rx: Math.trunc((Math.floor(offsetX / 256) * 256 + 128) / 256) || 0,
    ry: Math.trunc((Math.floor(offsetY / 256) * 256 + 128) / 256) || 0,
  };
}

// The candidate is direct when the southeast screen projection returns to its
// own cell. It samples the terrain 8 leptons at a time, as in 0x006D6410.
function isDirectHouseCell(map: HouseMap, tile: HouseTile): boolean {
  for (let step = 0x678; step >= 0; step -= 8) {
    const x = tile.rx * 256 + step;
    const y = tile.ry * 256 + step;
    const rx = Math.trunc(x / 256);
    const ry = Math.trunc(y / 256);
    if (rx === tile.rx && ry === tile.ry) return true;
    const probe = map.tiles.getByMapCoords(rx, ry);
    const shift = ((probe?.z ?? 0) - tile.z) * 128;
    if (Math.trunc((x - shift) / 256) <= tile.rx && Math.trunc((y - shift) / 256) <= tile.ry) return false;
  }
  return true;
}

function nativeDistance(from: LeptonCoords, to: LeptonCoords): number {
  const x = (from[0] - to[0]) | 0;
  const y = (from[1] - to[1]) | 0;
  const z = (from[2] - to[2]) | 0;
  const squared = x * x + z * z + y * y;
  if (!squared) return 0;
  const exponent = Math.floor(Math.log2(squared));
  const floorExponent = exponent - (exponent & 1);
  const base = 2 ** floorExponent;
  // Sqrt_Approx indexes the top 13 fractional significand bits and
  // truncates the returned mantissa before the caller's integer conversion.
  const width = exponent & 1 ? 4096 : 8192;
  const significand = Math.floor(squared / base * width) / width;
  const mantissa = Math.floor(Math.sqrt(significand) * 8388608) / 8388608;
  return Math.trunc(mantissa * 2 ** (floorExponent / 2));
}

/** Reproduce HouseClass base geometry at 0x004FD150 using registered live buildings. */
export function projectNativeHouseBase(
  map: HouseMap, trackedCount: number, buildings: readonly NativeBaseBuilding[],
  alternate: NativeHouseCell | undefined, frame: number,
): NativeBaseProjection {
  if (trackedCount <= 0) return { radius: 0 };
  let wx = 0;
  let wy = 0;
  let weight = 0;
  for (const building of buildings) {
    const w = Math.trunc(building.cost / 1000) + 1;
    if (w <= 0) continue;
    weight = (weight + w) | 0;
    wx = (wx + Math.imul(building.coords[0], w)) | 0;
    wy = (wy + Math.imul(building.coords[1], w)) | 0;
  }
  const candidate = weight > 0 ? findNativeHousePassableCell(map, {
    rx: Math.trunc(wx / weight / 256), ry: Math.trunc(wy / weight / 256),
  }, 1, frame) : undefined;
  const primary = candidate && (candidate.rx || candidate.ry) ? candidate : undefined;
  if (weight <= 1) return { primary, radius: 512 };
  const origin = alternate ?? primary;
  const originTile = origin && map.tiles.getByMapCoords(origin.rx, origin.ry);
  const coords: LeptonCoords = origin
    ? [origin.rx * 256 + 128, origin.ry * 256 + 128, (originTile?.z ?? 0) * 104]
    : [0, 0, 0];
  const sum = buildings.reduce((total, building) => (total + nativeDistance(building.coords, coords)) | 0, 0);
  return { primary, radius: Math.max(512, Math.trunc(sum / weight)) };
}
