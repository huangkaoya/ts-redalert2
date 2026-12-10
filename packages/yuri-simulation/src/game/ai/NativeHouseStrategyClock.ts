export function nextNativeHouseStrategyTick(tick: number, roll: (min: number, max: number) => number): number {
  return tick + 105 + roll(1, 7);
}
