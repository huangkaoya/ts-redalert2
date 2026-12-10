import { TheaterType } from './TheaterType';
import type { ClientIncidentDetails, MapIncidentReport } from '../util/ClientIncidentReporter';

/** Beyond this the bytes stop being worth the storage; the reason code and the
 * scalar fields below already identify most rejections without the file. */
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;

/** The subset of a parsed map that explains a rejection. Every field is a scalar so
 * it can be read directly off the Sentry issue without downloading anything. */
type ParsedMapLike = {
  iniFormat?: number;
  maxOverlayId?: number;
  maxTileNum?: number;
  startingLocations?: { length: number };
  theaterType?: number;
  unknownActionTypes?: { size: number };
  unknownEventTypes?: { size: number };
};

export type MapIncidentSource = {
  engine?: string | number;
  fileSize?: number;
  mapName?: string;
  mod?: string;
};

export function describeMapFile(map: ParsedMapLike | undefined): ClientIncidentDetails {
  if (!map) return {};
  return compact({
    iniFormat: map.iniFormat,
    maxOverlayId: map.maxOverlayId,
    maxTileNum: map.maxTileNum,
    startingLocations: map.startingLocations?.length,
    theater: map.theaterType === undefined ? undefined : TheaterType[map.theaterType],
    unknownActionTypes: map.unknownActionTypes?.size,
    unknownEventTypes: map.unknownEventTypes?.size,
  });
}

export function describeMapSource(source: MapIncidentSource): ClientIncidentDetails {
  return compact({
    engine: source.engine === undefined ? undefined : String(source.engine),
    fileSize: source.fileSize,
    mapName: source.mapName,
    mod: source.mod,
  });
}

export function reportMapIncident(report: MapIncidentReport): void {
  if (typeof window === 'undefined') return;
  window.__ra2webClientIncidentReporter?.reportMapIncident?.(report);
}

/** Only parse failures carry bytes: a rule-based rejection is fully explained by its
 * reason code, so shipping a few hundred KiB for it would be pure cost. Returns
 * undefined when the file is absent or too large; `fileSize` in the details already
 * records how big it was. */
export function buildMapAttachment(
  filename: string | undefined,
  readBytes: (() => Uint8Array) | undefined,
): { data: Uint8Array; filename: string } | undefined {
  if (!filename || !readBytes) return undefined;
  try {
    const data = readBytes();
    return data.byteLength > MAX_ATTACHMENT_BYTES ? undefined : { data, filename };
  } catch {
    // The map failed to parse; its bytes may be unreadable too. The reason code and
    // the scalar details still stand on their own.
    return undefined;
  }
}

function compact(input: Record<string, unknown>): ClientIncidentDetails {
  const output: ClientIncidentDetails = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== null && value !== '') output[key] = value;
  }
  return output;
}
