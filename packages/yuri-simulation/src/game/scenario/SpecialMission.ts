export const SPECIAL_MISSION_MAP_FILTER = 'specialmission';
export const SPECIAL_MISSION_GAME_MODE_ID = 10;

export type SpecialMissionIniSection = {
  entries?: { values(): Iterable<unknown> } & Iterable<[string, unknown]>;
  getArray(key: string, separator?: string | RegExp, defaultValue?: string[]): string[];
  getBool(key: string, defaultValue?: boolean): boolean;
  getString(key: string, defaultValue?: string): string;
};

export type SpecialMissionIniFile = {
  getSection(name: string): SpecialMissionIniSection | undefined;
};

export interface SpecialMissionLayout {
  playerHouseName: string | undefined;
  humanHouseNames: string[];
  countryName: string | undefined;
  briefing: string | undefined;
}

export function isSpecialMissionMapFilter(filter: string | undefined): boolean {
  return filter === SPECIAL_MISSION_MAP_FILTER;
}

export function isSpecialMissionGameModeId(gameMode: number | undefined): boolean {
  return gameMode === SPECIAL_MISSION_GAME_MODE_ID;
}

export function isSoloSpecialMissionSession(options: {
  gameMode?: number;
  humanPlayers?: Array<unknown>;
  singlePlayer?: boolean;
}): boolean {
  if (!isSpecialMissionGameModeId(options.gameMode)) return false;
  if (options.singlePlayer === true) return true;
  return (options.humanPlayers?.length ?? 0) === 1;
}

export function readMapGameModes(map: SpecialMissionIniFile): string[] {
  return map.getSection('Basic')?.getArray('GameMode', undefined, ['standard']) ?? ['standard'];
}

export function isSpecialMissionMap(map: { getSection?: SpecialMissionIniFile['getSection'] }): boolean {
  if (typeof map.getSection !== 'function') return false;
  return readMapGameModes(map as SpecialMissionIniFile).some((mode) => isSpecialMissionMapFilter(mode));
}

export function isScenarioSessionFromGameOpts(gameOpts: {
  campaignId?: string;
  gameMode?: number;
}): boolean {
  return (
    (typeof gameOpts.campaignId === 'string' && gameOpts.campaignId.length > 0) ||
    isSpecialMissionGameModeId(gameOpts.gameMode)
  );
}

export function readSpecialMissionLayout(map: SpecialMissionIniFile): SpecialMissionLayout {
  const basic = map.getSection('Basic');
  const playerHouseName = nonempty(basic?.getString('Player'));
  const listedHouses = readListedHouseNames(map.getSection('Houses'));
  const humanHouseNames = listedHouses.filter((houseName) => {
    if (houseName === playerHouseName) return true;
    return map.getSection(houseName)?.getBool('PlayerControl') === true;
  });
  if (playerHouseName && !humanHouseNames.includes(playerHouseName)) humanHouseNames.unshift(playerHouseName);
  const playerHouse = playerHouseName ? map.getSection(playerHouseName) : undefined;
  return {
    playerHouseName,
    humanHouseNames,
    countryName: nonempty(playerHouse?.getString('Country')),
    briefing: readBriefing(map, basic),
  };
}

export function resolveSpecialMissionBriefing(
  briefing: string | undefined,
  strings: { get(key: string): string },
): string | undefined {
  if (!briefing) return undefined;
  return strings.get(briefing);
}

function readListedHouseNames(section: SpecialMissionIniSection | undefined): string[] {
  if (!section?.entries) return [];
  return [...section.entries.values()].flatMap((value) => (typeof value === 'string' && value ? [value] : []));
}

function readBriefing(
  map: SpecialMissionIniFile,
  basic: SpecialMissionIniSection | undefined,
): string | undefined {
  const basicBriefing = nonempty(basic?.getString('Briefing'));
  if (basicBriefing) return basicBriefing;
  const briefingSection = map.getSection('Briefing');
  if (!briefingSection?.entries) return undefined;
  const lines: string[] = [];
  for (const entry of briefingSection.entries) {
    const value = Array.isArray(entry) ? entry[1] : entry;
    if (typeof value === 'string' && value) lines.push(value);
  }
  return lines.length ? lines.join('\n') : undefined;
}

function nonempty(value: string | undefined): string | undefined {
  return value && value.length > 0 ? value : undefined;
}
