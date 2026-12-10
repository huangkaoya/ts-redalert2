import type { SkirmishTestModeOptions } from '../../game/gameopts/SkirmishTestMode';
import { OBS_COUNTRY_ID, RANDOM_COUNTRY_ID } from '../../game/gameopts/constants';
import type { GameOptions } from './Parser';

export const SKIRMISH_TEST_MODE_OPTION_PREFIX = 'RA2WEB_SKIRMISH_TEST=';

export function encodeSkirmishTestMode(mode: SkirmishTestModeOptions): string {
  const seats = mode.manualPlayers.flatMap((player, index) => player
    ? [`${index}/${player.countryId}/${player.colorId}/${player.startPos}/${player.teamId}`]
    : []);
  return SKIRMISH_TEST_MODE_OPTION_PREFIX + [mode.normalSettlement ? '1' : '0', ...seats].join(';');
}

export function decodeSkirmishTestMode(tag: string, options: Pick<GameOptions, 'aiPlayers' | 'maxSlots'>): SkirmishTestModeOptions {
  const [settlement, ...seats] = tag.slice(SKIRMISH_TEST_MODE_OPTION_PREFIX.length).split(';');
  if (settlement !== '0' && settlement !== '1') throw new Error('Invalid test mode settlement');
  const manualPlayers: SkirmishTestModeOptions['manualPlayers'] = [];
  for (const seat of seats) {
    if (!/^\d+(\/-?\d+){4}$/.test(seat)) throw new Error('Invalid test mode player data');
    const [slot, countryId, colorId, startPos, teamId] = seat.split('/').map(Number);
    if (![slot, countryId, colorId, startPos, teamId].every(Number.isSafeInteger) ||
        slot < 1 || slot >= Math.min(options.maxSlots, 8) || manualPlayers[slot] || options.aiPlayers[slot] ||
        countryId === OBS_COUNTRY_ID || (countryId !== RANDOM_COUNTRY_ID && countryId < 0)) {
      throw new Error('Invalid test mode player slot');
    }
    manualPlayers[slot] = { countryId, colorId, startPos, teamId };
  }
  return { normalSettlement: settlement === '1', manualPlayers };
}
