export interface MissileFlightRules {
  acceleration: number;
  altitude: number;
  bodyLength: number;
  lazyCurve: boolean;
}

export type MissileFamily = 'v3Rocket' | 'dMisl' | 'cMisl';

export function findMissileFamily<T extends { type: string }>(
  rules: Partial<Record<MissileFamily, T>>,
  name: string | undefined,
): MissileFamily | undefined {
  const type = name?.toUpperCase();
  if (!type) return undefined;
  return (['v3Rocket', 'dMisl', 'cMisl'] as const).find(family => rules[family]?.type.toUpperCase() === type);
}

export interface MissileWarheadRules {
  v3Warhead?: string;
  v3EliteWarhead?: string;
  dMislWarhead?: string;
  dMislEliteWarhead?: string;
  cMislWarhead?: string;
  cMislEliteWarhead?: string;
}

export function getMissileWarhead(rules: MissileWarheadRules, family: MissileFamily, elite: boolean): string {
  const prefix = family === 'v3Rocket' ? 'v3' : family;
  const name = (elite && rules[`${prefix}EliteWarhead`]) || rules[`${prefix}Warhead`];
  if (!name) throw new Error(`Missing impact warhead for missile family "${family}"`);
  return name;
}

let __export_MissileRules: typeof i;
class i {}
__export_MissileRules = i;
export { __export_MissileRules as MissileRules };
