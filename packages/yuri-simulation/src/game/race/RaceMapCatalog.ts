import catalog from "./maps/catalog.json";

/** Lobby metadata only. Terrain is loaded by RaceMapSource when selected. */
export const RACE_MAPS = catalog;

export function findRaceMap(fileName: string) {
  return RACE_MAPS.find(map => map.fileName.toLowerCase() === fileName.toLowerCase());
}
