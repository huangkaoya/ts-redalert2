export const RACE_TICKS_PER_SECOND = 15;
export const RACE_COUNTDOWN_TICKS = 3 * RACE_TICKS_PER_SECOND;

/** Format a session tick as driving time, excluding the starting countdown. */
export function formatRaceTime(tick: number): string {
  const tenths = Math.round(
    (Math.max(0, tick - RACE_COUNTDOWN_TICKS) * 10) / RACE_TICKS_PER_SECOND,
  );
  const minutes = Math.floor(tenths / 600).toString().padStart(2, "0");
  const seconds = Math.floor((tenths % 600) / 10).toString().padStart(2, "0");
  return `${minutes}:${seconds}.${tenths % 10}`;
}
