import type { AiPlayerOptions, GameOptions, PlayerOptions } from '../../network/gameopt/Parser';
import { canUseRepeatCapture } from './RepeatCaptureOption';
import { LOCAL_SKIRMISH_GAME_ID, OBS_COUNTRY_ID } from './constants';

export type ManualPlayerOptions = Omit<PlayerOptions, 'name'>;

export interface SkirmishTestModeOptions {
  normalSettlement: boolean;
  /** Indexed by lobby slot, independent of the single real user's entry. */
  manualPlayers: Array<ManualPlayerOptions | undefined>;
}

type TestModeEligibility = Pick<GameOptions, 'humanPlayers' | 'ranked' | 'mapName' | 'campaignId' | 'gameMode'>;

export function canUseSkirmishTestMode(options: TestModeEligibility): boolean {
  return canUseRepeatCapture(options) && options.humanPlayers[0].countryId !== OBS_COUNTRY_ID;
}

export function getSkirmishTestMode(
  gameId: number | string,
  options: TestModeEligibility & Pick<GameOptions, 'testMode'>,
): SkirmishTestModeOptions | undefined {
  return String(gameId) === LOCAL_SKIRMISH_GAME_ID && options.testMode && canUseSkirmishTestMode(options)
    ? options.testMode
    : undefined;
}

type AdditionalSkirmishSlot =
  | { slot: number; options: AiPlayerOptions; manual: false }
  | { slot: number; options: ManualPlayerOptions; manual: true };

export function getSkirmishComputerSlots(
  options: Pick<GameOptions, 'aiPlayers'>,
  testMode?: SkirmishTestModeOptions,
): AdditionalSkirmishSlot[] {
  const manualPlayers = testMode?.manualPlayers;
  const result: AdditionalSkirmishSlot[] = [];
  const count = Math.max(options.aiPlayers.length, manualPlayers?.length ?? 0);
  for (let slot = 0; slot < count; ++slot) {
    const manual = manualPlayers?.[slot];
    const ai = options.aiPlayers[slot];
    if (manual) result.push({ slot, options: manual, manual: true });
    else if (ai) result.push({ slot, options: ai, manual: false });
  }
  return result;
}

export function getSkirmishManualPlayerName(slot: number): string {
  return `Player ${slot + 1}`;
}
