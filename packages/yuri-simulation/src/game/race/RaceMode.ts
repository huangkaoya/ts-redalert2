export const RACE_MAP_FILTER = "race";
export const RACE_GAME_MODE_ID = 11;

export function isRaceGameModeId(gameMode: number | undefined): boolean {
  return gameMode === RACE_GAME_MODE_ID;
}
