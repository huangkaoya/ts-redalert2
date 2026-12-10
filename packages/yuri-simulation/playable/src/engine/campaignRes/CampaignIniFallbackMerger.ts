import { IniFile } from '../../data/IniFile';
import type { IniSection } from '../../data/IniSection';

/**
 * Ordered ID directories consumed by Rules while constructing object catalogs.
 * A legacy Mod rules.ini remains authoritative; the official directory only
 * contributes IDs whose complete definition section is absent from the Mod.
 */
export const campaignRuleCatalogSections = [
  'AircraftTypes',
  'Animations',
  'BuildingTypes',
  'Countries',
  'InfantryTypes',
  'OverlayTypes',
  'ParticleSystems',
  'Particles',
  'SmudgeTypes',
  'SuperWeaponTypes',
  'TerrainTypes',
  'Tiberiums',
  'VehicleTypes',
  'VoxelAnims',
  'Warheads',
] as const;

/**
 * Adds section-level official fallbacks without filling individual keys in a
 * Mod section. This distinction is important for total conversions: omitting
 * a key from an existing section is an intentional override, while omitting a
 * complete campaign-only object section means an untouched official fallback
 * map could not otherwise be instantiated.
 */
export function mergeCampaignIniFallback(
  primary: IniFile,
  fallback: IniFile,
  catalogSectionNames: readonly string[] = [],
  catalogOrder: 'primary' | 'fallback' = 'primary',
): IniFile {
  const result = primary.clone();
  const resultSections = indexSections(result);

  for (const section of fallback.getOrderedSections()) {
    const key = section.name.toLowerCase();
    if (resultSections.has(key)) continue;
    const clone = section.clone();
    result.sections.set(clone.name, clone);
    resultSections.set(key, clone);
  }

  for (const catalogName of catalogSectionNames) {
    const target = resultSections.get(catalogName.toLowerCase());
    const source = findSection(fallback, catalogName);
    if (!target || !source) continue;
    if (catalogOrder === 'fallback') {
      const primaryCatalog = target.clone();
      replaceSectionContents(target, source);
      appendMissingCatalogIds(target, primaryCatalog);
    } else appendMissingCatalogIds(target, source);
  }
  return result;
}

function replaceSectionContents(target: IniSection, source: IniSection): void {
  target.entries.clear();
  for (const [key, value] of source.entries) {
    target.set(key, Array.isArray(value) ? [...value] : value);
  }
  target.sections.clear();
  for (const [key, section] of source.sections) target.sections.set(key, section.clone());
}

function indexSections(source: IniFile): Map<string, IniSection> {
  return new Map(source.getOrderedSections().map((section) => [section.name.toLowerCase(), section]));
}

function findSection(source: IniFile, name: string): IniSection | undefined {
  const normalized = name.toLowerCase();
  return source.getOrderedSections().find((section) => section.name.toLowerCase() === normalized);
}

function appendMissingCatalogIds(target: IniSection, source: IniSection): void {
  const existingIds = new Set(
    [...target.entries]
      .filter(([key, value]) => Number.isFinite(Number(key)) && typeof value === 'string')
      .map(([, value]) => (value as string).toLowerCase()),
  );
  let nextIndex = Math.max(
    -1,
    ...[...target.entries.keys()]
      .filter((key) => Number.isFinite(Number(key)))
      .map(Number),
  ) + 1;
  const fallbackEntries = [...source.entries]
    .filter(([key, value]) => Number.isFinite(Number(key)) && typeof value === 'string')
    .sort(([left], [right]) => Number(left) - Number(right));
  for (const [, value] of fallbackEntries) {
    const id = value as string;
    const normalized = id.toLowerCase();
    if (existingIds.has(normalized)) continue;
    target.set(String(nextIndex++), id);
    existingIds.add(normalized);
  }
}
