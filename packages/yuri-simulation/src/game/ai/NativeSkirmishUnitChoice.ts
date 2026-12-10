import { multiplyChopped } from './NativeHouseDifficulty';

export interface NativeUnitNeed<T> {
  type: T;
  count: number;
  createdTick: number;
}

const unitRollMaximum = 0x7fff_fffe;
const unitRollScale = 1 / unitRollMaximum;

/** The type-array pass and two draw paths of HouseClass::AI_Choose_Unit. */
export function chooseNativeUnit<T>(
  candidates: Iterable<NativeUnitNeed<T>>,
  fillEarliestPercent: number,
  draw: (min: number, max: number) => number,
): T | undefined {
  let earliest: NativeUnitNeed<T> | undefined;
  let largestNeed = 0;
  const choices: T[] = [];
  for (const candidate of candidates) {
    if (candidate.count > largestNeed) {
      largestNeed = candidate.count;
      choices.length = 0;
    }
    // The indexed native loop appends even after a lower count. Only a
    // strictly larger count clears choices from earlier registry entries.
    choices.push(candidate.type);
    if (!earliest || candidate.createdTick < earliest.createdTick) earliest = candidate;
  }
  const roll = draw(0, unitRollMaximum);
  const probability = multiplyChopped(Math.trunc(fillEarliestPercent), 0.01);
  if (probability >= 1 || probability > 0 && multiplyChopped(roll, unitRollScale) < probability) return earliest?.type;
  if (!choices.length) return undefined;
  return choices[draw(0, choices.length - 1)];
}
