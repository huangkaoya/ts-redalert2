import { RACE_MAPS } from "./RaceMapCatalog";

export interface RaceMapList {
  addFromMapFile(file: { filename: string; readAsString(): string }): void;
  getByName(name: string): { uiName: string; fileName: string } | undefined;
}

export function installRaceMaps(mapList: RaceMapList): void {
  // Map-list registration needs only Basic and Waypoints. Terrain decoding and
  // route construction are deferred until a race map is actually opened.
  for (const map of RACE_MAPS) {
    mapList.addFromMapFile({
      filename: map.fileName,
      readAsString: () =>
        [
          "[Basic]",
          `Name=${map.title}`,
          "GameMode=race",
          "Official=yes",
          "[Waypoints]",
          ...map.starts.map(
            (point, index) => `${index}=${point.y * 1000 + point.x}`,
          ),
        ].join("\r\n"),
    });
    const manifest = mapList.getByName(map.fileName);
    if (!manifest)
      throw new Error(`Race map ${map.fileName} failed to register`);
    manifest.uiName = map.titleKey;
  }
}
