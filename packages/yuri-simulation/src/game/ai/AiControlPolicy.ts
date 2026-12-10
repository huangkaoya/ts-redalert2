import type { NativeAiDifficulty } from '../gameopts/GameOpts';

/** Who may issue orders for one House (a Player slot). Same House cannot belong to two families. */
export type AiFamily = 'engineVision' | 'scenarioScript' | 'none';

export interface HouseAiFamilyFields {
  isAi: boolean;
  isNeutral: boolean;
  isObserver: boolean;
  hasScenarioHouseName: boolean;
  isCampaignSession: boolean;
  aiTriggerDifficulty?: NativeAiDifficulty;
}

export interface HouseAiFamilyPlayer {
  name?: string;
  isAi: boolean;
  isNeutral: boolean;
  isObserver: boolean;
  scenarioHouseName?: string;
  aiFamily?: AiFamily;
  aiTriggerDifficulty?: NativeAiDifficulty;
}

export interface HouseAiFamilyHolder {
  name?: string;
  aiFamily?: AiFamily;
}

const REQUIRED_HOUSE_AI_FAMILY_FIELDS: readonly (keyof HouseAiFamilyFields)[] = [
  'isAi',
  'isNeutral',
  'isObserver',
  'hasScenarioHouseName',
  'isCampaignSession',
];

export function isScenarioSessionFromGameOpts(gameOpts: { campaignId?: string; gameMode?: number }): boolean {
  return (
    (typeof gameOpts.campaignId === 'string' && gameOpts.campaignId.length > 0) ||
    gameOpts.gameMode === 10
  );
}

export function isCampaignSessionFromGameOpts(gameOpts: { campaignId?: string; gameMode?: number }): boolean {
  return isScenarioSessionFromGameOpts(gameOpts);
}

export function hasScenarioHouseName(player: { scenarioHouseName?: string }): boolean {
  return typeof player.scenarioHouseName === 'string' && player.scenarioHouseName.length > 0;
}

export function resolveHouseAiFamily(fields: HouseAiFamilyFields): AiFamily {
  assertHouseAiFamilyFields(fields);
  if (fields.isNeutral || fields.isObserver) return 'none';
  if (fields.isCampaignSession) {
    if (fields.isAi && fields.hasScenarioHouseName) return 'scenarioScript';
    if (!fields.isAi && fields.hasScenarioHouseName) return 'none';
    throw new Error(
      fields.isAi
        ? 'Campaign AI house is missing scenarioHouseName'
        : 'Campaign human house is missing scenarioHouseName',
    );
  }
  if (fields.isAi && fields.aiTriggerDifficulty !== undefined) return 'scenarioScript';
  if (fields.isAi && fields.hasScenarioHouseName) {
    throw new Error('Lobby AI house also has scenarioHouseName; dual command is undefined');
  }
  if (fields.isAi) return 'engineVision';
  return 'none';
}

export function assignHouseAiFamily(player: HouseAiFamilyPlayer, isCampaignSession: boolean): void {
  player.aiFamily = resolveHouseAiFamily({
    isAi: player.isAi,
    isNeutral: player.isNeutral,
    isObserver: player.isObserver,
    hasScenarioHouseName: hasScenarioHouseName(player),
    isCampaignSession,
    aiTriggerDifficulty: player.aiTriggerDifficulty,
  });
}

export function requireHouseAiFamily(player: HouseAiFamilyHolder): AiFamily {
  const family = player.aiFamily;
  if (family === 'engineVision' || family === 'scenarioScript' || family === 'none') {
    return family;
  }
  const label = typeof player.name === 'string' && player.name.length > 0 ? player.name : 'unknown';
  throw new Error(`House "${label}" is missing aiFamily`);
}

/** Production / Autocreate / AITrigger lists accept only scenarioScript. engineVision is dual command. */
export function canAbsorbScriptCommandHouse(family: AiFamily): boolean {
  if (family === 'engineVision') {
    throw new Error('engineVision house cannot join scenario script command lists');
  }
  if (family === 'scenarioScript') return true;
  if (family === 'none') return false;
  throw new Error('House AI family is required');
}

function assertHouseAiFamilyFields(fields: HouseAiFamilyFields): void {
  if (fields === undefined || fields === null || typeof fields !== 'object') {
    throw new Error('House AI family fields are required');
  }
  for (const field of REQUIRED_HOUSE_AI_FAMILY_FIELDS) {
    if (typeof fields[field] !== 'boolean') {
      throw new Error(`House AI family field "${field}" is required`);
    }
  }
}
