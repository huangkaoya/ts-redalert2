import { PipColor } from '../type/PipColor';

/**
 * CCINIClass::ReadPip (0x004748A0): name → pips.shp frame.
 * Default occupy pip is PersonGreen (frame 7); empty garrison slots use frame 6.
 */
const PIP_NAME_TO_FRAME: ReadonlyArray<readonly [string, number]> = [
  ['green', 1],
  ['yellow', 2],
  ['white', 3],
  ['red', 4],
  ['blue', 5],
  ['persongreen', 7],
  ['personyellow', 8],
  ['personwhite', 9],
  ['personred', 10],
  ['personblue', 11],
  ['personpurple', 12],
];

/** Empty garrison pip slot (native DrawPipScalePips OccupyPip arm). */
export const OCCUPY_PIP_EMPTY_FRAME = 6;

/** InfantryType constructor default for OccupyPip. */
export const OCCUPY_PIP_DEFAULT_FRAME = 7;

/**
 * Empty passenger/absorber slot on buildings (native DrawPipScalePips @709A90).
 * Same outline as health-bar empty pips — the retail “格子” form for YAPOWR.
 */
export const PASSENGER_PIP_EMPTY_FRAME = 0;

/** Building absorber Unit RTTI frame (709DD4..9E43). */
export const ABSORBER_UNIT_PIP_FRAME = 4;

/**
 * Parse a Pip=/OccupyPip= value to a pips.shp frame index.
 * Unknown names map to frame 1 (green), matching ReadPip.
 */
export function parsePipFrame(raw: string | undefined, defaultFrame: number): number {
  const name = (raw ?? '').trim();
  if (!name) return defaultFrame;
  const matched = PIP_NAME_TO_FRAME.find(([candidate]) => candidate === name.toLowerCase());
  return matched?.[1] ?? 1;
}

/**
 * PipColor enum → pips.shp frame used by Building passenger/absorber draws
 * (InfantryType Pip=, same table as ReadPip green..blue).
 */
export function pipColorToFrame(color: PipColor): number {
  switch (color) {
    case PipColor.Yellow:
      return 2;
    case PipColor.White:
      return 3;
    case PipColor.Red:
      return 4;
    case PipColor.Blue:
      return 5;
    case PipColor.Green:
    default:
      return 1;
  }
}
