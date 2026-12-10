export interface AirstrikeDesignator {
  airstrikeTrait?: { getDesignationTick(): number | undefined };
}

/** The marked-building brightness pulse is anchored to the simulation designation tick. */
export function getAirstrikeTintScale(designator: AirstrikeDesignator | undefined, currentTick: number): number | undefined {
  const start = designator?.airstrikeTrait?.getDesignationTick();
  if (start === undefined) return undefined;
  const elapsed = Math.max(0, currentTick - start);
  // Native 0x0070E920 ramps up, holds, fades, then alternates 64-tick ramps.
  // The fade uses its nominal 20 ticks here so drawing never advances the simulation RNG.
  if (elapsed < 6) return 1 + elapsed / 6;
  if (elapsed < 10) return 2;
  if (elapsed < 30) return 1 + (30 - elapsed) / 20;
  const pulse = (elapsed - 30) % 128;
  return 2 - Math.abs(pulse - 64) / 64;
}
