import { ObjectArt } from '../../../../../game/art/ObjectArt';

/** The original sidebar selects from the complete, already prepared cameo sheet. */
export function resolveSidebarCameo(cameo: string, frames: ReadonlyMap<string, number>): {
  readonly filename: string;
  readonly frame: number;
} {
  let filename = cameo + '.shp';
  let frame = frames.get(filename);
  if (frame === undefined) {
    filename = ObjectArt.MISSING_CAMEO + '.shp';
    frame = frames.get(filename);
  }
  if (frame === undefined) throw new Error(`Missing cameo placeholder image "${ObjectArt.MISSING_CAMEO}.shp"`);
  return { filename, frame };
}
