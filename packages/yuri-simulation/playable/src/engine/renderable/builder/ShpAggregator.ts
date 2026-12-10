import { ShpFile } from '../../../data/ShpFile';
import { ShpImage } from '../../../data/ShpImage';
import type { ShpImageLike } from '../../gfx/ImageUtils';
import { requireEagerShpFile, requireShpFrameSource, type ShpRenderSource, type ShpFrameSource } from '../../../data/ShpFrameSource';
import { LeasedShpFile } from '../../../data/LeasedShpFile';
import { memoryCompressionResourceBudget as budget } from '../../../util/MemoryResourceBudget';

export interface ShpFrameInfo {
  file: ShpRenderSource;
  hasShadow: boolean;
  frameCount: number;
}

export interface AggregatedShp<File extends ShpRenderSource = ShpFile> {
  file: File;
  imageIndexes: Map<ShpRenderSource, number>;
}

let __export_ShpAggregator: typeof i;
class i {
  static getShpFrameInfo(file: ShpRenderSource, hasShadow: boolean): ShpFrameInfo {
    return {
      file,
      hasShadow,
      frameCount: Math.floor(file.numImages * (hasShadow ? 0.5 : 1)),
    };
  }

  aggregate(frameInfos: Iterable<ShpFrameInfo>, filename: string): AggregatedShp {
    const file = new ShpFile();
    file.filename = filename;
    const shadowImages: ShpImageLike[] = [];
    const imageIndexes = new Map<ShpRenderSource, number>();
    let imageIndex = 0;
    for (const { file: sourceFile, hasShadow, frameCount } of frameInfos)
      if (!imageIndexes.has(sourceFile)) {
        imageIndexes.set(sourceFile, imageIndex);
        for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
          file.addImage(requireEagerShpFile(sourceFile).getImage(frameIndex));
          shadowImages.push(hasShadow ? requireEagerShpFile(sourceFile).getImage(frameCount + frameIndex) : new ShpImage());
          imageIndex++;
        }
      }

    shadowImages.forEach((image) => file.addImage(image));
    return {
      file,
      imageIndexes,
    };
  }
}
__export_ShpAggregator = i;
export { __export_ShpAggregator as ShpAggregator };

export class WorldShpAggregator {
  aggregate(frameInfos: Iterable<ShpFrameInfo>, filename: string): AggregatedShp<ShpFrameSource> {
    const ordered = new Map<ShpRenderSource, ShpFrameInfo>();
    let count = 0;
    for (const info of frameInfos) if (!ordered.has(info.file)) {
      requireShpFrameSource(info.file);
      ordered.set(info.file, info); count += info.frameCount * 2;
    }
    const admission = budget.reserveNow(LeasedShpFile.aggregateMetadataBytes(count),
      { label: `SHP metadata ${filename}`, stage: 'decode' });
    try {
      const references: Parameters<typeof LeasedShpFile.aggregate>[0][number][] = [];
      const shadows: typeof references = [];
      const imageIndexes = new Map<ShpRenderSource, number>();
      for (const { file, hasShadow, frameCount } of ordered.values()) {
        const source = requireShpFrameSource(file);
        imageIndexes.set(file, references.length);
        for (let frame = 0; frame < frameCount; frame++) {
          references.push({ source, index: frame });
          shadows.push(hasShadow ? { source, index: frameCount + frame } : undefined);
        }
      }
      return { file: LeasedShpFile.aggregate(references.concat(shadows), filename, admission), imageIndexes };
    } finally { admission.release(); }
  }
}
