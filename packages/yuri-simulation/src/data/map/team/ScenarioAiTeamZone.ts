import { MovementZone } from '../../../game/type/MovementZone';
import { SpeedType } from '../../../game/type/SpeedType';
import { getNativeMovementPassability, nativeMovementPassability } from '../../../game/map/NativeMovementZones';

// The ordered rows of gamemd.exe's reduced terrain passability table
// (0x0082A594). 0x005889F0 folds the members of a TaskForce by retaining the
// first row that admits the most terrain common to both input rows.
export function combineScenarioAiTeamZones(first: MovementZone | undefined, second: MovementZone): MovementZone | undefined {
  if (first === undefined) return undefined;
  const common = getNativeMovementPassability(first) & getNativeMovementPassability(second);
  let best: MovementZone | undefined;
  let bestScore = 0;
  for (const [zone, row] of nativeMovementPassability) {
    if ((row & common) !== row) continue;
    let score = 0;
    for (let bits = row; bits; bits &= bits - 1) score++;
    if (score > bestScore) {
      best = zone;
      bestScore = score;
    }
  }
  return best;
}

/** Web terrain graphs are indexed by speed class and blocker permissions. */
export function getScenarioAiTeamZoneGraph(zone: MovementZone): [SpeedType, boolean, boolean] {
  switch (zone) {
    case MovementZone.Fly: return [SpeedType.Winged, false, true];
    case MovementZone.Water: return [SpeedType.Float, false, false];
    case MovementZone.WaterBeach: return [SpeedType.FloatBeach, false, false];
    case MovementZone.Amphibious: return [SpeedType.Amphibious, false, false];
    case MovementZone.AmphibiousCrusher: return [SpeedType.Hover, false, false];
    case MovementZone.AmphibiousDestroyer: return [SpeedType.Hover, true, true];
    case MovementZone.Crusher: return [SpeedType.Track, false, false];
    case MovementZone.Subterranean:
    case MovementZone.Destroyer:
    case MovementZone.CrusherAll: return [SpeedType.Track, false, true];
    case MovementZone.Infantry: return [SpeedType.Foot, true, false];
    case MovementZone.InfantryDestroyer: return [SpeedType.Foot, true, true];
    default: return [SpeedType.Foot, false, false];
  }
}
