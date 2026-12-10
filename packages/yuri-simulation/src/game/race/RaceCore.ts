import { RaceMapSource } from "./RaceMapSource";
import { RaceTrait } from "./RaceTrait";
import { cellHeight, heightAtTrack } from "./RaceTrack";
import { EMPTY_RACE_INPUT } from "./RaceTypes";
import { prepareYuriRaceRules } from "./YuriRaceRules";

/** One lazy runtime API for both terrain loading and the race view.
 * Keep the API together rather than letting re-exports create shared chunks.
 * Lobby metadata and input codecs retain their lightweight direct imports.
 */
export const raceCore = Object.freeze({
  RaceMapSource, RaceTrait, cellHeight, heightAtTrack, EMPTY_RACE_INPUT, prepareYuriRaceRules,
});
export type * from "./RaceTrack";
export type * from "./RaceTypes";
