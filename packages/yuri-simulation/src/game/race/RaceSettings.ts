export interface RaceSettings {
  laps: number;
  respawnSeconds: number;
  crateSeconds: number;
}

export const DEFAULT_RACE_SETTINGS: Readonly<RaceSettings> = {
  laps: 3,
  respawnSeconds: 3,
  crateSeconds: 6,
};

/** Old rooms/replays use the original three-lap rules; malformed new settings fail explicitly. */
export function resolveRaceSettings(settings?: RaceSettings): RaceSettings {
  const value = { ...(settings ?? DEFAULT_RACE_SETTINGS) };
  for (const [key, min, max] of [
    ["laps", 1, 9],
    ["respawnSeconds", 2, 10],
    ["crateSeconds", 3, 30],
  ] as const) {
    if (!Number.isInteger(value[key]) || value[key] < min || value[key] > max)
      throw new Error(`Invalid race setting ${key}: ${value[key]}`);
  }
  return value;
}
