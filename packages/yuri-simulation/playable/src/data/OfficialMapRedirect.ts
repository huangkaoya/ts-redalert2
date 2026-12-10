export const OFFICIAL_MAP_REDIRECT_URL = '/official-map-redirect.json';

export const RA2WEB_OFFICIAL_MAP_FILES = [
  'ra2web_rhino_nuclear_2.map',
  'ra2web_one_land_ore.map',
  'ra2web_land_chain.map',
  'ra2web_one_land_classic.map',
  'ra2web_arctic_transport.map',
  'ra2web_dual_roles.map',
  'ra2web_close_combat.map',
  'ra2web_crate_sprint.map',
  'ra2web_bayonet_3v3.map',
  'ra2web_taiwan_strait.map',
  'ra2web_highland_crates_classic.map',
  'ra2web_highland_crates_compact.map',
  'ra2web_highland_crates_expanded.map',
  'ra2web_one_land_highland.map',
  'ra2web_one_land_highland_expanded.map',
  'ra2web_one_land_highland_classic.map',
  'ra2web_fortress_guard.map',
];

export type TitleMatchOp = 'and' | 'or';

export interface OfficialMapRedirectRule {
  include: string[];
  includeOp: TitleMatchOp;
  exclude: string[];
  excludeOp: TitleMatchOp;
  officialMap: string;
}

export interface OfficialMapRedirectMatchInput {
  displayTitle: string;
  official: boolean;
  activeMod: string | undefined;
  rules: OfficialMapRedirectRule[];
}

export interface OfficialMapRedirectLookup {
  fileName: string;
  gameModes: Array<{ id: number }>;
}

type JsonObject = { [key: string]: JsonValue };
type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

const officialMapFileSet = new Set(RA2WEB_OFFICIAL_MAP_FILES);

export function isRa2webOfficialMapFile(fileName: string): boolean {
  return officialMapFileSet.has(officialMapFileKey(fileName));
}

export function officialMapRedirectMessage(fromTitle: string, toTitle: string): string {
  return `已将「${fromTitle}」换成官方图「${toTitle}」`;
}

export function officialMapModExclusiveMessage(): string {
  return '此地图为原版专属，加载 MOD 后无法使用。';
}

export function userMapSupportMessage(
  fileName: string | undefined,
  activeMod: string | undefined,
  rejectionMessage: string,
): string {
  if (activeMod && fileName && isRa2webOfficialMapFile(fileName)) {
    return officialMapModExclusiveMessage();
  }
  return rejectionMessage;
}

function officialMapFileKey(fileName: string): string {
  const slash = Math.max(fileName.lastIndexOf('/'), fileName.lastIndexOf('\\'));
  return fileName.slice(slash + 1).toLowerCase();
}

export function parseOfficialMapRedirectJson(text: string): OfficialMapRedirectRule[] {
  const parsed = parseJsonValue(text);
  if (!isJsonObject(parsed)) return [];
  const rulesValue = parsed.rules;
  if (!Array.isArray(rulesValue)) return [];
  const rules: OfficialMapRedirectRule[] = [];
  for (const entry of rulesValue) {
    const rule = parseRedirectRule(entry);
    if (rule) rules.push(rule);
  }
  return rules;
}

export function resolveOfficialMapRedirect(input: OfficialMapRedirectMatchInput): OfficialMapRedirectRule | undefined {
  if (input.official || input.activeMod) return undefined;
  const title = input.displayTitle.toLowerCase();
  for (const rule of input.rules) {
    if (ruleMatchesTitle(rule, title)) return rule;
  }
  return undefined;
}

export async function loadOfficialMapRedirectRules(): Promise<OfficialMapRedirectRule[]> {
  try {
    const response = await fetch(OFFICIAL_MAP_REDIRECT_URL, { cache: 'no-store' });
    if (!response.ok) return [];
    return parseOfficialMapRedirectJson(await response.text());
  } catch {
    return [];
  }
}

export async function pickOfficialMapRedirect(
  displayTitle: string,
  official: boolean,
  activeMod: string | undefined,
  getByName: (fileName: string) => OfficialMapRedirectLookup | undefined,
  gameModeId: number | undefined,
): Promise<string | undefined> {
  const match = resolveOfficialMapRedirect({
    displayTitle,
    official,
    activeMod,
    rules: await loadOfficialMapRedirectRules(),
  });
  if (!match) return undefined;
  const target = getByName(match.officialMap);
  if (!target) return undefined;
  if (gameModeId !== undefined && !target.gameModes.some((mode) => mode.id === gameModeId)) return undefined;
  return target.fileName;
}

function ruleMatchesTitle(rule: OfficialMapRedirectRule, title: string): boolean {
  if (!rule.include.length) return false;
  if (!matchTexts(rule.include, rule.includeOp, title)) return false;
  if (rule.exclude.length && matchTexts(rule.exclude, rule.excludeOp, title)) return false;
  return true;
}

function matchTexts(texts: string[], op: TitleMatchOp, title: string): boolean {
  if (op === 'and') return texts.every((text) => title.includes(text.toLowerCase()));
  return texts.some((text) => title.includes(text.toLowerCase()));
}

function parseRedirectRule(value: JsonValue): OfficialMapRedirectRule | undefined {
  if (!isJsonObject(value)) return undefined;
  const include = readStringArray(value.include);
  const exclude = readStringArray(value.exclude);
  const includeOp = readMatchOp(value.includeOp);
  const excludeOp = readMatchOp(value.excludeOp);
  const officialMap = typeof value.officialMap === 'string' ? value.officialMap.trim() : '';
  if (!include || !exclude || !includeOp || !excludeOp) return undefined;
  if (!isRa2webOfficialMapFile(officialMap)) return undefined;
  return { include, includeOp, exclude, excludeOp, officialMap };
}

function readStringArray(value: JsonValue | undefined): string[] | undefined {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return undefined;
  const texts: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return undefined;
    const trimmed = item.trim();
    if (trimmed) texts.push(trimmed);
  }
  return texts;
}

function readMatchOp(value: JsonValue | undefined): TitleMatchOp | undefined {
  if (value === undefined) return 'or';
  if (value === 'and' || value === 'or') return value;
  return undefined;
}

function parseJsonValue(text: string): JsonValue | undefined {
  try {
    const parsed: JsonValue = JSON.parse(text);
    return parsed;
  } catch {
    return undefined;
  }
}

function isJsonObject(value: JsonValue | undefined): value is JsonObject {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
