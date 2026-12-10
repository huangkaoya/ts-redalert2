import { ObjectType } from '../engine/type/ObjectType';

export interface StartingUnitRules<Country = unknown> {
  name: string;
  cost: number;
  isAvailableTo(country: Country): boolean;
  hasOwner(country: Country): boolean;
}

export interface StartingUnit {
  name: string;
  type: ObjectType;
  count: number;
}

export interface NativeStartingUnitRules<Country> extends StartingUnitRules<Country> {
  type: ObjectType;
  techLevel: number;
  allowedToStartInMultiplayer: boolean;
}

let __export_StartingUnitsGenerator: typeof i;
class i {
  static getNativeStartingTypes<Country, Rules extends NativeStartingUnitRules<Country>>(
    rules: Rules[], baseUnits: readonly string[], techLevel: number,
  ): Rules[] {
    return rules.filter((rule) => rule.allowedToStartInMultiplayer && rule.techLevel <= techLevel &&
      (rule.type === ObjectType.Infantry || rule.type === ObjectType.Vehicle && !baseUnits.includes(rule.name)));
  }

  static getNativeBudget<Country>(unitCount: number, rules: NativeStartingUnitRules<Country>[], countries: Country[]): number {
    if (unitCount <= 0) return 0;
    const owned = rules.filter((rule) => countries.some((country) => rule.hasOwner(country)));
    if (!owned.length) return 0;
    const total = owned.reduce((sum, rule) => (sum + rule.cost) | 0, 0);
    const average = Math.trunc(((owned.length >> 1) + total | 0) / owned.length);
    return Math.imul(average, unitCount);
  }

  /** The per-House callback at 0x005D70F0 debits only successfully unlimboed units. */
  static spawnNativeStartingUnits<Country, Rules extends NativeStartingUnitRules<Country>>(
    budget: number,
    candidates: Rules[],
    country: Country,
    draw: (min: number, max: number) => number,
    spawn: (rules: Rules) => boolean,
  ): number {
    if (budget <= 0) return 0;
    const owned = candidates.filter((rule) => rule.hasOwner(country));
    const vehicles = owned.filter((rule) => rule.type === ObjectType.Vehicle);
    const infantry = owned.filter((rule) => rule.type === ObjectType.Infantry);
    if (!owned.length) return 0;
    let remainder = budget;
    let failures = 0;
    const lastThird = Math.trunc(budget / 3);
    while (remainder > 0 && failures < 20) {
      const pool = remainder > lastThird && vehicles.length ? vehicles : infantry;
      if (!pool.length) break;
      const rule = pool[draw(0, pool.length - 1)];
      if (spawn(rule)) remainder = (remainder - rule.cost) | 0;
      else failures++;
    }
    return Math.max(0, remainder);
  }

  static generate<Country>(unitCount: number, baseUnits: string[], unitRules: StartingUnitRules<Country>[], country: Country): StartingUnit[] {
    var unitRule: StartingUnitRules<Country>,
      averageCost = (unitRules.reduce((total, rules) => total + rules.cost, 0) / unitRules.length) * unitCount;
    let startingUnits: StartingUnit[] = [],
      remainingCredits = averageCost,
      availableBaseUnits = (unitRules = unitRules.filter((rules) => rules.isAvailableTo(country) && rules.hasOwner(country))).filter((rules) => baseUnits.includes(rules.name));
    for (unitRule of availableBaseUnits) {
      if (remainingCredits <= 0) break;
      var baseUnitShare = 2 / 3 / availableBaseUnits.length,
        count = Math.ceil((baseUnitShare * averageCost) / unitRule.cost);
      ((remainingCredits -= count * unitRule.cost),
        startingUnits.push({
          name: unitRule.name,
          type: ObjectType.Vehicle,
          count,
        }));
    }
    var remainingUnitRule,
      otherUnits = unitRules.filter((rules) => !availableBaseUnits.includes(rules)),
      creditsPerOtherUnit = remainingCredits / otherUnits.length;
    for (remainingUnitRule of otherUnits) {
      if (remainingCredits <= 0) break;
      var otherUnitCount = Math.ceil(creditsPerOtherUnit / remainingUnitRule.cost);
      ((remainingCredits -= otherUnitCount * remainingUnitRule.cost),
        startingUnits.push({
          name: remainingUnitRule.name,
          type: ObjectType.Infantry,
          count: otherUnitCount,
        }));
    }
    return startingUnits;
  }
};
__export_StartingUnitsGenerator = i;
export { __export_StartingUnitsGenerator as StartingUnitsGenerator };
