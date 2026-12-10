import type { IniSection } from '../../../data/IniSection';
import { ObjectType } from '../../../engine/type/ObjectType';

export interface StockSecretProduction {
  type: ObjectType;
  name: string;
}

export interface StockSecretLab {
  id: number;
  rules?: { ini?: Pick<IniSection, 'getBool' | 'getString'> };
  stockSecretProduction?: StockSecretProduction;
}

const keys = [
  { type: ObjectType.Infantry, fixed: 'SecretInfantry', list: 'SecretInfantry' },
  { type: ObjectType.Vehicle, fixed: 'SecretUnit', list: 'SecretUnits' },
  { type: ObjectType.Building, fixed: 'SecretBuilding', list: 'SecretBuildings' },
] as const;

export function getStockSecretProduction(
  lab: Pick<StockSecretLab, 'rules' | 'stockSecretProduction'>, hasType: (name: string, type: ObjectType) => boolean,
): StockSecretProduction | undefined {
  const ini = lab.rules?.ini;
  if (!ini?.getBool('SecretLab')) return undefined;
  for (const { type, fixed } of keys) {
    const name = ini.getString(fixed).toUpperCase();
    if (name && hasType(name, type)) return { type, name };
  }
  return lab.stockSecretProduction;
}

/** AssignSecretLabProduction at 0x0068C050, in the fresh noncampaign map pass. */
export function assignStockSecretProduction(
  buildings: readonly StockSecretLab[], general: Pick<IniSection, 'getArray'> | undefined,
  hasType: (name: string, type: ObjectType) => boolean, draw: (min: number, max: number) => number,
): void {
  const labs = buildings.filter(building => building.rules?.ini?.getBool('SecretLab')).sort((a, b) => a.id - b.id);
  if (!labs.length) return;
  const choices = keys.flatMap(({ type, list }) => (general?.getArray(list) ?? [])
    .map(name => name.toUpperCase()).filter(name => hasType(name, type)).map(name => ({ type, name })));
  if (choices.length < labs.length) return;
  // The retail lookup indexes the original type arrays by the drawn position
  // in a shrinking range. Authored overrides still consume a startup draw.
  labs.forEach((lab, index) => { lab.stockSecretProduction = choices[draw(0, choices.length - 1 - index)]; });
}
