import { ObjectType } from '../../engine/type/ObjectType';
import type { NativeAiDifficulty } from '../gameopts/GameOpts';
import type { Rules as RulesConstructor } from '../rules/Rules';
import type { TechnoRules as TechnoRulesConstructor } from '../rules/TechnoRules';

type Rules = InstanceType<typeof RulesConstructor>;
type TechnoRules = InstanceType<typeof TechnoRulesConstructor>;

const difficultyIndex = { hard: 0, medium: 1, easy: 2 } satisfies Record<NativeAiDifficulty, number>;
const defenseCountKey = ['AlliedBaseDefenseCounts', 'SovietBaseDefenseCounts', 'ThirdBaseDefenseCounts'];
const defenseTypesKey = ['AlliedBaseDefenses', 'SovietBaseDefenses', 'ThirdBaseDefenses'];
const prerequisiteFamilies = {
  POWER: 'buildPower',
  FACTORY: 'buildWeapons',
  BARRACKS: 'buildBarracks',
  RADAR: 'buildRadar',
  TECH: 'buildTech',
  PROC: 'buildRefinery',
} as const;

interface BuildHouse {
  name: string;
  side: number;
}

export interface NativePlanNode {
  rule?: TechnoRules;
  defense: boolean;
}

export function nativeDifficultyValue(table: readonly number[], difficulty: NativeAiDifficulty, fallback = 0): number {
  return table[difficultyIndex[difficulty]] ?? fallback;
}

export function hasNativeOwner(rule: TechnoRules, house: BuildHouse, rules: Rules): boolean {
  const parent = rules.ini.getSection(house.name)?.getString('ParentCountry');
  return rule.hasOwner(parent ? { name: parent } : house);
}

export function canPlanBuilding(rule: TechnoRules, house: BuildHouse, superWeapons: boolean, rules: Rules): boolean {
  const side = rule.ini.getNumber('AIBasePlanningSide', -1);
  return (side === -1 || side === house.side) &&
    hasNativeOwner(rule, house, rules) && rule.isAvailableTo(house) &&
    (superWeapons || !rule.superWeapon || rules.ai.buildTech?.includes(rule.name) ||
      rules.hasSuperWeapon(rule.superWeapon) && !rules.getSuperWeapon(rule.superWeapon).disableableFromShell);
}

/** HouseClass 0x505360 resolves each prerequisite against a BuildingType list. */
export function hasNativePlanPrerequisites(rules: Rules, rule: TechnoRules, present: ReadonlySet<string>): boolean {
  return rule.prerequisite.every(prerequisite => {
    const name = prerequisite.toUpperCase();
    const family = prerequisiteFamilies[name as keyof typeof prerequisiteFamilies];
    return family ? !!rules.ai[family]?.some(candidate => present.has(candidate.toUpperCase())) : present.has(name);
  });
}

export function buildNativeSkirmishPlan(
  rules: Rules,
  house: BuildHouse,
  techLevel: number,
  difficulty: NativeAiDifficulty,
  superWeapons: boolean,
  draw: (low: number, high: number) => number,
): NativePlanNode[] {
  const ai = rules.ini.getSection('AI');
  const general = rules.ini.getSection('General');
  const family = (key: string) => ai?.getArray(key) ?? [];
  const firstBuildable = (key: string) => family(key)
    .map((name) => rules.buildingRules.get(name))
    .find((rule) => rule && canPlanBuilding(rule, house, superWeapons, rules));
  const yard = firstBuildable('BuildConst');
  const power = firstBuildable('BuildPower');
  const eligible = [...rules.buildingRules.values()].filter((rule) =>
    rule.techLevel <= techLevel && rule.ini.getBool('AIBuildThis') && canPlanBuilding(rule, house, superWeapons, rules));
  const selected = new Set<TechnoRules>();

  // HouseClass::AI_RecalcBuildOptions (0x005054B0). Preserve rules order
  // within each round of prerequisite resolution, with barracks and war
  // factory inspected first. A building can unlock the following round.
  const order: TechnoRules[] = [];
  if (yard && eligible.includes(yard)) {
    order.push(yard);
    selected.add(yard);
  }
  if (power) order.push(power);
  for (const [index, key] of ['BuildBarracks', 'BuildWeapons'].entries()) {
    const seed = firstBuildable(key);
    const from = seed ? eligible.indexOf(seed) : -1;
    if (from >= 0 && index < eligible.length) [eligible[index], eligible[from]] = [eligible[from], eligible[index]];
  }
  let remaining = eligible.length - 1;
  while (remaining > 0) {
    const planned = new Set(order.map((rule) => rule.name.toUpperCase()));
    const unselected = eligible.filter(rule => !selected.has(rule));
    const next = unselected.filter(rule => rule.name !== 'GAPLUG' && hasNativePlanPrerequisites(rules, rule, planned));
    if (!next.length) {
      const gapGenerator = unselected.find((rule) => rule.name === 'GAPLUG');
      if (!gapGenerator) break;
      next.push(gapGenerator);
    }
    order.push(...next);
    for (const rule of next) selected.add(rule);
    remaining -= next.length;
  }

  const refinery = firstBuildable('BuildRefinery');
  const refineryIndex = refinery ? order.indexOf(refinery) : -1;
  const hasHarvester = rules.general.harvesterUnit.some((name) =>
    rules.hasObject(name, ObjectType.Vehicle) && hasNativeOwner(rules.getObject(name, ObjectType.Vehicle), house, rules));
  const extraRefineries = hasHarvester
    ? nativeDifficultyValue(general?.getNumberArray('AIExtraRefineries', undefined, [2, 1, 0]) ?? [], difficulty)
    : nativeDifficultyValue(general?.getNumberArray('AISlaveMinerNumber', undefined, [4, 3, 2]) ?? [], difficulty) - 1;
  if (refinery && refineryIndex >= 0 && refineryIndex < order.length - 1) {
    for (let count = 0; count < Math.min(256, extraRefineries); count++) {
      order.splice(draw(refineryIndex, order.length - 1) + 1, 0, refinery);
    }
  }
  const plan: NativePlanNode[] = order.map((rule) => ({ rule, defense: false }));
  const defenses = defenseCountKey[house.side];
  const defenseCount = defenses && family(defenseTypesKey[house.side]).length
    ? nativeDifficultyValue(general?.getNumberArray(defenses) ?? [], difficulty) : 0;
  for (let count = 0; count < Math.min(256, defenseCount); count++) {
    const from = Math.min(3, plan.length - 1);
    plan.splice(from < 0 ? 0 : draw(from, plan.length - 1) + 1, 0, { defense: true });
  }
  return plan;
}

export function getNativeDefenseTypes(rules: Rules, side: number): string[] {
  return rules.ini.getSection('AI')?.getArray(defenseTypesKey[side] ?? defenseTypesKey[2]) ?? [];
}

/** Insertion order produced by HouseClass::AI_BuildWalls after one protected BaseNode. */
export function getNativeWallPerimeter(x: number, y: number, width: number, height: number): Array<[number, number]> {
  const left = x - 1;
  const top = y - 1;
  const right = x + width;
  const bottom = y + height;
  const cells: Array<[number, number]> = [];
  for (let column = x; column < right; column++) cells.push([column, top], [column, bottom]);
  for (let row = y; row < bottom; row++) cells.push([left, row], [right, row]);
  cells.push([left, top], [right, top], [left, bottom], [right, bottom]);
  return cells.reverse();
}
