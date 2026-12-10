import {
  aiEnglishNames,
  aiUiNames,
} from '../../../../game/gameopts/constants';
import type { AiDifficulty } from '../../../../game/gameopts/GameOpts';
import type {
  SpLoadingScreenPlayer,
  SpLoadingScreenStrings,
} from './SpLoadingScreenApiTypes';

export function getLoadingPlayerDisplayName(
  player: SpLoadingScreenPlayer,
  strings: SpLoadingScreenStrings,
): string {
  if (!player.isAi) return player.name;
  if (player.displayName) return player.displayName;
  const uiName =
    player.aiDifficulty === undefined
      ? undefined
      : aiUiNames.get(player.aiDifficulty as AiDifficulty);
  return uiName
    ? strings.get(uiName)
    : aiEnglishNames.get(player.aiDifficulty ?? -1) ?? 'AI';
}
