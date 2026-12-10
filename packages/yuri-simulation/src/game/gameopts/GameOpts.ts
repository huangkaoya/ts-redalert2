export interface HumanPlayerInfo {
  name: string;
}

export function isHumanPlayerInfo(playerInfo: object): playerInfo is HumanPlayerInfo {
  return 'name' in playerInfo;
}

export enum AiDifficulty {
  // Original YR difficulty slots. WOL option IDs are encoded separately.
  NativeBrutal = 0,
  NativeMedium = 1,
  NativeEasy = 2,
  // IDs 8–10 are reserved for removed GameAPI controllers.
  GameApiTrainingDummy = 11,
}

export type BotLibraryId = 'dummy';

export function botLibraryIdForDifficulty(difficulty: unknown): BotLibraryId | undefined {
  return difficulty === AiDifficulty.GameApiTrainingDummy ? 'dummy' : undefined;
}

export type NativeAiDifficulty = 'easy' | 'medium' | 'hard';

export function getNativeAiDifficulty(difficulty: unknown): NativeAiDifficulty | undefined {
  switch (difficulty) {
    case AiDifficulty.NativeEasy:
      return 'easy';
    case AiDifficulty.NativeMedium:
      return 'medium';
    case AiDifficulty.NativeBrutal:
      return 'hard';
    default:
      return undefined;
  }
}

export function isSupportedAiDifficulty(difficulty: unknown): difficulty is AiDifficulty {
  return getNativeAiDifficulty(difficulty) !== undefined || difficulty === AiDifficulty.GameApiTrainingDummy;
}
