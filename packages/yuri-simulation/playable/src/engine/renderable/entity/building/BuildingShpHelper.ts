import { AnimProps } from '../../../AnimProps';
import { ImageFinder } from '../../../ImageFinder';
import { ShpAggregator } from '../../builder/ShpAggregator';
import type { IniSection } from '../../../../data/IniSection';
import type { ShpRenderSource } from '../../../../data/ShpFrameSource';
import type { ShpFrameInfo } from '../../builder/ShpAggregator';

interface BuildingArt {
  hasShadow: boolean;
  useTheaterExtension: boolean;
}

interface BuildingAnimation {
  art: IniSection;
  image: string;
}

interface BuildingAnimationProps {
  getAll(): Map<unknown, BuildingAnimation[]>;
}

interface BuildingImageFinder {
  find(image: string, useTheaterExtension: boolean): ShpRenderSource;
}

/** Building animations alone preserve the renderer's optional missing-image policy. */
export function collectBuildingAnimationResources<Resource>(
  animations: BuildingAnimationProps,
  art: Pick<BuildingArt, 'useTheaterExtension'>,
  resolve: (image: string, useTheaterExtension: boolean) => Resource,
  reportMissing: (message: string) => void,
): Map<BuildingAnimation, Resource> {
  const resources = new Map<BuildingAnimation, Resource>();
  for (const values of animations.getAll().values()) {
    for (const animation of values) {
      try {
        resources.set(animation, resolve(animation.image, art.useTheaterExtension));
      } catch (error) {
        if (!(error instanceof ImageFinder.MissingImageError)) throw error;
        reportMissing(error.message);
      }
    }
  }
  return resources;
}

let __export_BuildingShpHelper: typeof i;
class i {
  imageFinder: BuildingImageFinder;

  constructor(e: BuildingImageFinder) {
    this.imageFinder = e;
  }
  getShpFrameInfos(
    e: BuildingArt,
    t: ShpRenderSource | undefined,
    i: ShpRenderSource | undefined,
    r: Map<BuildingAnimation, ShpRenderSource>,
  ): Map<ShpRenderSource, ShpFrameInfo> {
    const s = new Map<ShpRenderSource, ShpFrameInfo>();
    (t && s.set(t, ShpAggregator.getShpFrameInfo(t, e.hasShadow)),
      i && s.set(i, ShpAggregator.getShpFrameInfo(i, e.hasShadow)));
    for (var [a, n] of r) {
      const animProps = new AnimProps(a.art, n);
      const frameInfo = ShpAggregator.getShpFrameInfo(n, animProps.shadow);
      s.set(n, frameInfo);
    }
    return s;
  }
  collectAnimShpFiles(e: BuildingAnimationProps, r: BuildingArt): Map<BuildingAnimation, ShpRenderSource> {
    return collectBuildingAnimationResources(
      e,
      r,
      (image, extension) => this.imageFinder.find(image, extension),
      (message) => console.warn(message),
    );
  }
}
__export_BuildingShpHelper = i;
export { __export_BuildingShpHelper as BuildingShpHelper };
