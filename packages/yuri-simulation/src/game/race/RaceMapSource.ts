import type { CancellationToken } from "@puzzl/core/lib/async/cancellation";
import { VirtualFile } from "../../data/vfs/VirtualFile";
import type { DataStream } from "../../data/DataStream";
import type { ResourceProgressHandler } from "../../engine/ResourceLoader";
import type { MapAppResourceLoader } from "../../gui/screen/game/MapFileLoader";
import { findRaceMap } from "./RaceMapCatalog";
import { encodeRaceMapFile } from "./RaceMapFile";
import { deriveRaceTrack, type RaceMapData, type RaceTrackDefinition } from "./RaceTrack";

/** The caller owns the decoded terrain. No module or VFS cache retains it. */
export class RaceMapSource extends VirtualFile {
  constructor(stream: DataStream, fileName: string, readonly track: RaceTrackDefinition) {
    super(stream, fileName);
  }

  static async load(name: string, loader: MapAppResourceLoader, cancel?: CancellationToken, progress?: ResourceProgressHandler): Promise<RaceMapSource> {
    const map = findRaceMap(name);
    if (!map) throw new Error(`Unknown race map ${name}`);
    const terrainUrls: Record<string, string> = {
      arctic: new URL("./maps/arctic.json", import.meta.url).href,
      long_march: new URL("./maps/long_march.json", import.meta.url).href,
    };
    const bytes = await loader.fetchResource(terrainUrls[map.id], cancel, progress);
    const data: RaceMapData = JSON.parse(new TextDecoder().decode(bytes));
    if (data.id !== map.id) throw new Error(`Race terrain identity mismatch: ${name}`);
    const track = deriveRaceTrack(data);
    const file = VirtualFile.fromBytes(new TextEncoder().encode(encodeRaceMapFile(track)), map.fileName);
    return new RaceMapSource(file.stream, map.fileName, track);
  }
}
