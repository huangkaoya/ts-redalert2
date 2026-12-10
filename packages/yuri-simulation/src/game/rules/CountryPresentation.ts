import type { IniFile } from '../../data/IniFile';

const loadingScreenFields = {
  'LoadScreenText.Name': 'name',
  'LoadScreenText.Brief': 'brief',
  'LoadScreenText.SpecialName': 'specialName',
} as const;
export const loadingScreenFieldsByKey = new Map(
  Object.entries(loadingScreenFields).map(([key, field]) => [key.toLowerCase(), field]),
);
const presentationKeys = new Map(
  ['UIName', 'MenuText.Status', 'UITooltip', ...Object.keys(loadingScreenFields)]
    .map(key => [key.toLowerCase(), key]),
);

/** Apply authored display fields for countries already defined by the loaded rules. */
export function applyModCountryPresentation(rules: IniFile, modRules: IniFile): void {
  const modSections = new Map(modRules.getOrderedSections().map(section => [section.name.toLowerCase(), section]));
  for (const [id, countryName] of rules.getSection('Countries')?.entries ?? []) {
    if (Number.isNaN(Number(id)) || typeof countryName !== 'string') continue;
    const country = rules.getSection(countryName);
    const modCountry = modSections.get(countryName.toLowerCase());
    if (!country || !modCountry) continue;
    const displayFields = new Map<string, string>();
    for (const [key, value] of modCountry.entries) {
      const field = presentationKeys.get(key.toLowerCase());
      if (field && typeof value === 'string' && value.trim()) displayFields.set(field, value);
    }
    for (const [field, value] of displayFields) {
      // Country loading keys also accept noncanonical casing in base rules.
      for (const key of country.entries.keys()) {
        if (key.toLowerCase() === field.toLowerCase()) country.entries.delete(key);
      }
      country.set(field, value);
    }
  }
}
