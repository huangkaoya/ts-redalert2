import { ModelQuality } from "../../../../engine/renderable/entity/unit/ModelQuality";
import { ShadowQuality } from "../../../../engine/renderable/entity/unit/ShadowQuality";

export function raceModelDetail(quality: ModelQuality): boolean {
  return quality === ModelQuality.High;
}
export function raceShadowSize(quality: ShadowQuality): number {
  switch (quality) {
    case ShadowQuality.Off:
      return 0;
    case ShadowQuality.Low:
      return 512;
    case ShadowQuality.Medium:
      return 1024;
    case ShadowQuality.High:
      return 2048;
    default:
      throw new Error(`Unknown race shadow quality: ${quality}`);
  }
}
