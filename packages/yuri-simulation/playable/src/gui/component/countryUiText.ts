type CountryTextLookup = StringLookup & { has?(key: string): boolean };

export function hasCountryTextLabel(strings: CountryTextLookup, label: string | undefined): label is string {
  return Boolean(label && (/^NOSTR:/i.test(label) || strings.has?.(label) !== false));
}

export function getCountryUiText(
  strings: CountryTextLookup,
  country: string,
  uiName: string | undefined,
): string {
  if (hasCountryTextLabel(strings, uiName)) return strings.get(uiName);
  const stockKey = `Name:${country}`;
  return strings.has?.(stockKey) ? strings.get(stockKey) : strings.get(country);
}
