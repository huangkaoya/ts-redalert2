import { ObjectType } from '../../engine/type/ObjectType';
import type { GamePlayer } from '../GameContracts';
import type { TechnoRules } from '../rules/TechnoRules';
import type { NativeHouseCell } from './NativeSkirmishThreat';

type Techno = InstanceType<typeof TechnoRules>;
type DefenseValues = [air: number, armor: number, infantry: number];
type Draw = (low: number, high: number) => number;

export interface NativeDefenseBuilding {
  cell: NativeHouseCell;
  values: DefenseValues;
}

interface NativeDefenseType<Type> {
  rule: Type;
  values: DefenseValues;
}

export interface NativeDefenseChoice<Type> {
  rule: Type;
  quadrant: number;
  siteWeight(cell: NativeHouseCell): number;
}

const defenseKeys = ['AntiAirValue', 'AntiArmorValue', 'AntiInfantryValue'] as const;
const strongestEmptyFallback = [1, 2, 0] as const;
const floatBits = new DataView(new ArrayBuffer(4));
const slopeStep = Math.fround(0.024413354694843292);

function chopFloat32(value: number): number {
  floatBits.setFloat32(0, value);
  const nearest = floatBits.getFloat32(0);
  if (Math.abs(nearest) <= Math.abs(value)) return nearest;
  floatBits.setUint32(0, floatBits.getUint32(0) - 1);
  return floatBits.getFloat32(0);
}

export function readDefenseValues(rule: Pick<Techno, 'ini'>): DefenseValues {
  return defenseKeys.map((key) => rule.ini.getNumber(key)) as DefenseValues;
}

/** The active, on-map force totals tracked by Added/Removed_From_Game. */
export function getNativeForceValues(enemy?: GamePlayer): DefenseValues | undefined {
  if (!enemy) return undefined;
  const values: DefenseValues = [0, 0, 0];
  const prices = new Map<object, number>();
  for (const object of enemy.getOwnedObjects()) {
    if (!object.isSpawned || object.isDestroyed || !object.isUnit()) continue;
    const rule = object.rules as typeof object.rules & Pick<Techno, 'consideredAircraft' | 'spawns'>;
    const category = object.type === ObjectType.Aircraft || rule.consideredAircraft ||
      (object.type === ObjectType.Vehicle && rule.spawns) ? 0 : object.type === ObjectType.Infantry ? 2 : 1;
    let cost = prices.get(rule);
    if (cost === undefined) {
      cost = enemy.production?.getObjectCost(rule, true) ?? rule.cost;
      prices.set(rule, cost);
    }
    values[category] = (values[category] + cost) | 0;
  }
  return values;
}

/** Whole-body reconstruction of AI_UpdateEnemyThreatRatios (0x00508150). */
export function getNativeThreatRatios(force: DefenseValues | undefined, fudge: number, draw: Draw): DefenseValues {
  const thirds: DefenseValues = [Math.fround(0.33), Math.fround(0.33), Math.fround(0.33)];
  if (!force) return thirds;
  const values = force.map((value) => {
    const floored = (value + 3000) | 0;
    const range = Math.trunc(fudge * Math.fround(0.01) * floored) | 0;
    return (floored + draw(-range || 0, range)) | 0;
  });
  const total = (values[0] + values[1] + values[2]) | 0;
  return total > 0 ? values.map((value) => chopFloat32(value / total)) as DefenseValues : thirds;
}

export function nativeFacingWord(dx: number, dy: number): number {
  let angle: number;
  if (dx === 0) {
    angle = Math.sign(-dy) * Math.fround(Math.PI / 2);
  } else {
    // The executable quantizes the slope into its AtanFromTable input, then
    // applies the quadrant corrections. Quantization also affects diagonals.
    const index = Math.abs(Math.trunc(dy / dx / slopeStep));
    angle = Math.fround(index <= 4096 ? Math.atan(index * slopeStep) : Math.PI / 2);
    if (dx < 0) angle = Math.PI - angle;
    if (dy > 0) angle = -angle;
  }
  return Math.trunc((angle - Math.PI / 2) * (-65534 / (2 * Math.PI))) & 0xffff;
}

function defenseQuadrant(dx: number, dy: number): number {
  return (((nativeFacingWord(dx, dy) >> 13) + 1) >> 1) & 3;
}

export function getDefenseSiteWeight(cell: NativeHouseCell, center: NativeHouseCell, coverage: number, argument: number): number {
  if (argument === -1) return coverage << 7;
  const facing = nativeFacingWord(cell.rx - center.rx, cell.ry - center.ry);
  const direction = (((facing >> 7) + 1) >> 1) & 255;
  const turn = Math.abs(argument * 32 - direction);
  return (coverage << 7) + (turn >= 128 ? 255 - turn : turn);
}

/** Compute one Sqrt_Approx table entry rather than including a retail table. */
function coverageDistance(squared: number): number {
  if (squared <= 1) return 1;
  floatBits.setFloat32(0, squared);
  const bits = floatBits.getUint32(0);
  const exponent = (bits >>> 23) - 127;
  const fraction = ((bits & 0x7fffff) >>> 10) / 8192;
  const significand = 2 ** (exponent & 1) * (1 + fraction);
  return chopFloat32(Math.sqrt(significand)) * 2 ** (exponent >> 1);
}

// FindBaseBuildingSite ranks its perimeter by already-covered strength,
// direction from base centre and original perimeter order (0x00505FD0).
function coverageAt(building: NativeHouseCell, cell: NativeHouseCell, value: number): number {
  const dx = cell.rx - building.rx;
  const dy = cell.ry - building.ry;
  const squared = dx * dx + dy * dy;
  if (squared >= 36) return 0;
  const distance = coverageDistance(squared);
  return Math.trunc(Math.max(1, value) / ((distance - 1) * 0.1 + 1));
}

/** HouseClass::AI_ChooseNextProduction analysis before the map site search. */
export function chooseNativeDefense<Type>(
  center: NativeHouseCell,
  buildings: readonly NativeDefenseBuilding[],
  candidates: readonly NativeDefenseType<Type>[],
  enemy: DefenseValues | undefined,
  fudge: number,
  draw: Draw,
): NativeDefenseChoice<Type> | undefined {
  const coverage: DefenseValues[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const existing = buildings.filter(({ cell, values }) =>
    (cell.rx !== center.rx || cell.ry !== center.ry) && ((values[0] + values[1] + values[2]) | 0) > 0);
  for (const { cell, values } of existing) {
    const group = coverage[defenseQuadrant(cell.rx - center.rx, cell.ry - center.ry)];
    for (let category = 0; category < 3; category++) group[category] = (group[category] + values[category]) | 0;
  }

  let least = 999999;
  let quadrant = -1;
  for (let index = 0; index < 4; index++) {
    const [air, armor, infantry] = coverage[index];
    const total = (air + armor + infantry) | 0;
    if (total < least) {
      least = total;
      quadrant = index;
    }
  }
  const ratios = getNativeThreatRatios(enemy, fudge, draw);
  const gap = ratios.map((ratio, category) =>
    chopFloat32(ratio - (least && quadrant >= 0 ? coverage[quadrant][category] / chopFloat32(least) : 0)));
  const preferred = gap[0] > gap[1] && gap[0] > gap[2] ? 0 : gap[1] > gap[2] ? 1 : 2;
  for (const category of [preferred, ...strongestEmptyFallback]) {
    const list = candidates.filter(({ values }) => values[category] > 0).reverse();
    if (!list.length) continue;
    let picked = list[0];
    if (list.length > 1) {
      let remaining = draw(1, list.reduce((total, type) => total + type.values[category], 0));
      picked = list.find(({ values }) => (remaining -= values[category]) <= 0)!;
    }
    return {
      rule: picked.rule,
      quadrant,
      siteWeight: (cell) => {
        const influence = existing.reduce((total, building) => total + coverageAt(building.cell, cell, building.values[category]), 0);
        return getDefenseSiteWeight(cell, center, influence, quadrant * 2);
      },
    };
  }
}
