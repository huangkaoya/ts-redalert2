import { IniFile } from '../../data/IniFile';
import type { IniSection } from '../../data/IniSection';

const catalogDirectoryNames = ['TaskForces', 'ScriptTypes', 'TeamTypes'] as const;
const aiTriggerDirectoryName = 'AITriggerTypes';

type CatalogDirectoryName = typeof catalogDirectoryNames[number];

/**
 * Merges a traditional Mod ai.ini over the verified RA2 campaign ai.ini.
 *
 * IniFile.mergeWith cannot be used for the three numeric catalog directories:
 * it appends every numeric entry and therefore duplicates same-id definitions.
 * Campaign AI needs identity semantics instead: the original order is retained,
 * a Mod definition with the same id replaces the original definition, and
 * Mod-only ids are appended in their source order.  Indexed ChangeScript and
 * ChangeTeam operands in Mod scripts are rebased to that deterministic union.
 */
export function mergeLegacyCampaignAi(base: IniFile, mod: IniFile): IniFile {
  const result = base.clone();
  const mergedDirectories = new Map<CatalogDirectoryName, string[]>();
  const modDirectoryIds = new Map<CatalogDirectoryName, string[]>();

  for (const directoryName of catalogDirectoryNames) {
    const baseIds = readListedIds(base.getSection(directoryName));
    const modIds = readListedIds(mod.getSection(directoryName));
    modDirectoryIds.set(directoryName, modIds);
    const mergedIds = mergeIds(baseIds, modIds);
    mergedDirectories.set(directoryName, mergedIds);
    replaceNumericDirectory(result, directoryName, mergedIds);
  }

  const catalogDefinitionIds = new Set(
    [...modDirectoryIds.values()].flat().map(normalizeId),
  );
  for (const [sectionName, section] of mod.sections) {
    if (catalogDirectoryNames.includes(sectionName as CatalogDirectoryName)) continue;
    if (sectionName === aiTriggerDirectoryName) {
      mergeKeyedDirectory(result, sectionName, section);
      continue;
    }
    if (catalogDefinitionIds.has(normalizeId(sectionName))) {
      const replacement = section.clone();
      if (modDirectoryIds.get('ScriptTypes')?.some((id) => normalizeId(id) === normalizeId(sectionName))) {
        rebaseIndexedScriptActions(replacement, modDirectoryIds, mergedDirectories);
      }
      replaceSectionCaseInsensitive(result, sectionName, replacement);
      continue;
    }
    getOrCreateSectionCaseInsensitive(result, sectionName).mergeWith(section);
  }

  return result;
}

function readListedIds(section?: IniSection): string[] {
  return section
    ? [...section.entries]
      .filter(([key, value]) => Number.isFinite(Number(key)) && typeof value === 'string')
      .sort(([first], [second]) => Number(first) - Number(second))
      .map(([, value]) => value as string)
    : [];
}

function mergeIds(baseIds: readonly string[], modIds: readonly string[]): string[] {
  const result = [...baseIds];
  const indexes = new Map(result.map((id, index) => [normalizeId(id), index]));
  for (const id of modIds) {
    const normalized = normalizeId(id);
    const existingIndex = indexes.get(normalized);
    if (existingIndex === undefined) {
      indexes.set(normalized, result.length);
      result.push(id);
    } else {
      // Preserve the original slot while accepting the Mod's spelling/case.
      result[existingIndex] = id;
    }
  }
  return result;
}

function replaceNumericDirectory(result: IniFile, name: string, ids: readonly string[]): void {
  const section = getOrCreateSectionCaseInsensitive(result, name);
  section.entries.clear();
  ids.forEach((id, index) => section.set(String(index), id));
}

function mergeKeyedDirectory(result: IniFile, name: string, source: IniSection): void {
  const target = getOrCreateSectionCaseInsensitive(result, name);
  for (const [key, value] of source.entries) {
    const existingKey = findKeyCaseInsensitive(target.entries, key);
    if (existingKey !== undefined && existingKey !== key) target.entries.delete(existingKey);
    target.set(key, Array.isArray(value) ? [...value] : value);
  }
}

function replaceSectionCaseInsensitive(result: IniFile, name: string, section: IniSection): void {
  const existingName = findKeyCaseInsensitive(result.sections, name);
  if (existingName !== undefined && existingName !== name) result.sections.delete(existingName);
  result.sections.set(name, section);
}

function getOrCreateSectionCaseInsensitive(result: IniFile, name: string): IniSection {
  const existingName = findKeyCaseInsensitive(result.sections, name);
  return existingName === undefined ? result.getOrCreateSection(name) : result.sections.get(existingName)!;
}

function findKeyCaseInsensitive<T>(values: ReadonlyMap<string, T>, key: string): string | undefined {
  const normalized = normalizeId(key);
  return [...values.keys()].find((candidate) => normalizeId(candidate) === normalized);
}

function normalizeId(value: string): string {
  return value.trim().toLowerCase();
}

function rebaseIndexedScriptActions(
  script: IniSection,
  modDirectories: ReadonlyMap<CatalogDirectoryName, readonly string[]>,
  mergedDirectories: ReadonlyMap<CatalogDirectoryName, readonly string[]>,
): void {
  for (const [line, rawValue] of script.entries) {
    if (!Number.isFinite(Number(line)) || typeof rawValue !== 'string') continue;
    const fields = rawValue.split(',');
    const actionType = Number(fields[0]);
    const sourceIndex = Number(fields[1]);
    const directoryName = actionType === 17 ? 'ScriptTypes' : actionType === 18 ? 'TeamTypes' : undefined;
    if (!directoryName || !Number.isInteger(sourceIndex)) continue;
    const targetId = modDirectories.get(directoryName)?.[sourceIndex];
    if (!targetId) continue;
    const mergedIndex = mergedDirectories.get(directoryName)
      ?.findIndex((candidate) => normalizeId(candidate) === normalizeId(targetId));
    if (mergedIndex === undefined || mergedIndex < 0 || mergedIndex === sourceIndex) continue;
    fields[1] = String(mergedIndex);
    script.set(line, fields.join(','));
  }
}
