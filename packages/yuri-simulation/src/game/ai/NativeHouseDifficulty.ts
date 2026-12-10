import type { IniFile } from '../../data/IniFile';
import type { IniSection } from '../../data/IniSection';
import { ObjectType } from '../../engine/type/ObjectType';
import type { NativeAiDifficulty } from '../gameopts/GameOpts';
import { BuildCat } from '../rules/TechnoRules';
import { multiplyChopped } from '../../util/math';
export { multiplyChopped } from '../../util/math';

type CategoryFactors = readonly [number, number, number, number, number];
type ScalarSection = Pick<IniSection, 'getString' | 'getBool'>;

export interface NativeHouseDifficultyProfile {
  readonly firepower: number;
  readonly groundSpeed: number;
  readonly airSpeed: number;
  readonly armor: number;
  readonly rof: number;
  readonly cost: number;
  readonly buildTime: number;
  readonly repairDelay: number;
  readonly buildDelay: number;
  readonly buildSlowdown: boolean;
  readonly destroyWalls: boolean;
  readonly contentScan: boolean;
  readonly categoryCost: CategoryFactors;
  readonly categoryArmor: CategoryFactors;
  readonly categoryBuildTime: CategoryFactors;
  readonly categorySpeed: readonly [number, number, number];
}

const difficultySection: Record<NativeAiDifficulty, string> = {
  // The section names address the player's perceived difficulty. Numeric AI
  // House rows 0 / 1 / 2 are Hard / Normal / Easy respectively.
  hard: 'Easy',
  medium: 'Normal',
  easy: 'Difficult',
};

/** ScenarioClass::Create_Houses boosts non-Hard computers by one step in multiplayer. */
export function effectiveNativeAiDifficulty(
  difficulty: NativeAiDifficulty, humanNodes: number, compEasyBonus: boolean,
): NativeAiDifficulty {
  if (!compEasyBonus || humanNodes <= 1 || difficulty === 'hard') return difficulty;
  return difficulty === 'easy' ? 'medium' : 'hard';
}

const floatBits = new DataView(new ArrayBuffer(4));

/** ReadDouble at 0x5284A0 widens sscanf("%f"), then applies the percent suffix. */
export function readNativeScalar(section: Pick<IniSection, 'getString'> | undefined, key: string, fallback = 1): number {
  const raw = section?.getString(key).trim();
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  const number = Math.fround(Number.isNaN(parsed) ? 0 : parsed);
  return raw.includes('%') ? multiplyChopped(number, .01) : number;
}

export function readNativeFloat(section: ScalarSection | undefined, key: string, fallback = 1): number {
  return roundNativeFloat(readNativeScalar(section, key, fallback));
}

export function roundNativeFloat(value: number): number {
  const rounded = Math.fround(value);
  if (Math.abs(rounded) <= Math.abs(value)) return rounded;
  floatBits.setFloat32(0, rounded);
  floatBits.setUint32(0, floatBits.getUint32(0) - 1);
  return floatBits.getFloat32(0);
}

function readNativeBool(section: ScalarSection, key: string, fallback: boolean): boolean {
  const first = section.getString(key).charAt(0).toUpperCase();
  if (first && '1TY'.includes(first)) return true;
  if (first && '0FN'.includes(first)) return false;
  return fallback;
}

export function readNativeCategoryFactors(country: ScalarSection | undefined, key: string): CategoryFactors {
  return [
    readNativeFloat(country, `${key}InfantryMult`), readNativeFloat(country, `${key}UnitsMult`),
    readNativeFloat(country, `${key}AircraftMult`), readNativeFloat(country, `${key}BuildingsMult`),
    readNativeFloat(country, `${key}DefensesMult`),
  ];
}

export function readNativeHouseDifficulty(
  rules: Pick<IniFile, 'getSection'>, countryName: string, difficulty: NativeAiDifficulty,
  difficultyLayers: readonly Pick<IniFile, 'getSection'>[] = [],
): NativeHouseDifficultyProfile {
  const sectionName = difficultySection[difficulty];
  // RulesClass::ReadDifficulty reloads the literal field defaults for each
  // present section. The last layer defining the row replaces the whole row.
  let row: IniSection | undefined;
  for (const layer of difficultyLayers) row = layer.getSection(sectionName) ?? row;
  row ??= rules.getSection(sectionName);
  const country = rules.getSection(countryName);
  const speed = readNativeScalar(rules.getSection('General'), 'GameSpeedBias');
  const fold = (key: string, gameSpeed = 1, countryKey = key) => multiplyChopped(
    multiplyChopped(readNativeScalar(row, key), gameSpeed), readNativeScalar(country, countryKey),
  );
  return {
    firepower: fold('FirePower', 1, 'Firepower'), groundSpeed: fold('Groundspeed', speed), airSpeed: fold('Airspeed', speed),
    armor: fold('Armor'), rof: fold('ROF'), cost: fold('Cost'), buildTime: fold('BuildTime', speed),
    repairDelay: readNativeScalar(row, 'RepairDelay', 0.02), buildDelay: readNativeScalar(row, 'BuildDelay', 0.03),
    buildSlowdown: row ? readNativeBool(row, 'BuildSlowdown', false) : true,
    destroyWalls: row ? readNativeBool(row, 'DestroyWalls', true) : false,
    contentScan: row ? readNativeBool(row, 'ContentScan', false) : true,
    categoryCost: readNativeCategoryFactors(country, 'Cost'), categoryArmor: readNativeCategoryFactors(country, 'Armor'),
    categoryBuildTime: readNativeCategoryFactors(country, 'BuildTime'),
    categorySpeed: [readNativeFloat(country, 'SpeedInfantryMult'),
      readNativeFloat(country, 'SpeedUnitsMult'), readNativeFloat(country, 'SpeedAircraftMult')],
  };
}

export function nativeHouseCategory(type: number | undefined, buildCat?: number): number {
  switch (type) {
    case ObjectType.Infantry: return 0;
    case ObjectType.Vehicle: return 1;
    case ObjectType.Aircraft: return 2;
    case ObjectType.Building: return buildCat === BuildCat.Combat ? 4 : 3;
    default: return -1;
  }
}
