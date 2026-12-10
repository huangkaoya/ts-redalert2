import type { ManualPlayerOptions } from '../../../../game/gameopts/SkirmishTestMode';
import type { AiPlayerOptions } from '../../../../network/gameopt/Parser';

export interface SkirmishLocalPreferences {
  repeatCapture: boolean;
  testMode: boolean;
  normalSettlement: boolean;
  testRoster?: {
    gameMode: number;
    aiPlayers: Array<AiPlayerOptions | undefined>;
    manualPlayers: Array<ManualPlayerOptions | undefined>;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSeat(value: unknown): value is Record<string, unknown> & ManualPlayerOptions {
  return isRecord(value) && ['countryId', 'colorId', 'startPos', 'teamId']
    .every(key => Number.isSafeInteger(value[key]));
}

function readTestRoster(value: unknown): SkirmishLocalPreferences['testRoster'] {
  if (!isRecord(value) || typeof value.gameMode !== 'number' || !Number.isSafeInteger(value.gameMode) ||
      !Array.isArray(value.aiPlayers) || !Array.isArray(value.manualPlayers)) return;

  const aiPlayers: Array<AiPlayerOptions | undefined> = new Array(8).fill(undefined);
  const manualPlayers: Array<ManualPlayerOptions | undefined> = new Array(8).fill(undefined);
  for (let slot = 1; slot < aiPlayers.length; ++slot) {
    const manual = value.manualPlayers[slot];
    const ai = value.aiPlayers[slot];
    if (isSeat(manual)) {
      manualPlayers[slot] = manual;
    } else if (isSeat(ai) && typeof ai.difficulty === 'number' && Number.isSafeInteger(ai.difficulty)) {
      aiPlayers[slot] = { ...ai, difficulty: ai.difficulty };
    }
  }
  return { gameMode: value.gameMode, aiPlayers, manualPlayers };
}

export function readSkirmishLocalPreferences(data: string | undefined): SkirmishLocalPreferences {
  let parsed: unknown;
  try {
    parsed = data ? JSON.parse(data) : undefined;
  } catch {
    parsed = undefined;
  }
  const value = isRecord(parsed) ? parsed : {};
  return {
    repeatCapture: value.repeatCapture === true,
    testMode: value.testMode === true,
    normalSettlement: value.normalSettlement === true,
    testRoster: readTestRoster(value.testRoster),
  };
}
