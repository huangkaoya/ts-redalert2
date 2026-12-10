import { BatchShpBuilder } from '../engine/renderable/builder/BatchShpBuilder';
import { UiObject } from './UiObject';
import { HtmlContainer } from './HtmlContainer';
import { ShpFile } from '../data/ShpFile';
import type { ShpImage } from '../data/ShpImage';
import type { Palette } from '../data/Palette';
import type { ShpFileLike, ShpImageLike } from '../engine/gfx/ImageUtils';
import type { BatchShpBuilder as BatchShpBuilderInstance, BatchShpTexture } from '../engine/renderable/builder/BatchShpBuilderTypes';

export interface ShpSpriteBatchProps {
  image: string | ShpFileLike;
  palette: string | Palette;
  frame?: number;
  x?: number;
  y?: number;
  zIndex?: number;
}

interface AggregatedShpFile {
  file: ShpFile;
  imageIndexes: Map<ShpImageLike, number>;
}

export class ShpSpriteBatch extends UiObject {
  private textureCache = new Map<ShpFileLike, BatchShpTexture>();
  private batchShpBuilders: BatchShpBuilderInstance[] = [];

  constructor(
    private spriteProps: ShpSpriteBatchProps[],
    private getShpFile: (name: string) => ShpFileLike,
    private getPalette: (name: string) => Palette,
    private camera: ThreeOrthographicCameraLike,
  ) {
    super(new THREE.Object3D(), new HtmlContainer());
  }

  create3DObject(): void {
    super.create3DObject();
    const aggregated = this.createAggregatedShpFile();
    this.createObjects(this.get3DObject()!, aggregated);
  }

  private createAggregatedShpFile(): AggregatedShpFile {
    const file = new ShpFile();
    file.filename = 'agg_unnamed_spritebatch.shp';
    const imageIndexes = new Map<ShpImageLike, number>();
    let index = 0;
    for (const props of this.spriteProps) {
      const shpFile = typeof props.image === 'string' ? this.getShpFile(props.image) : props.image;
      const image = shpFile.getImage(props.frame ?? 0);
      if (!imageIndexes.has(image)) { file.addImage(image as ShpImage); imageIndexes.set(image, index++); }
    }
    return { file, imageIndexes };
  }

  private createObjects(target: ThreeObject3DLike, aggregated: AggregatedShpFile): void {
    const paletteGroups = new Map<number, ShpSpriteBatchProps[]>();
    for (const props of this.spriteProps) {
      const palette = typeof props.palette === 'string' ? this.getPalette(props.palette) : props.palette;
      paletteGroups.set(palette.hash, (paletteGroups.get(palette.hash) ?? []).concat(props));
    }
    for (const group of paletteGroups.values()) {
      const palette = typeof group[0].palette === 'string' ? this.getPalette(group[0].palette) : group[0].palette;
      const specs = [];
      for (const props of group) {
        const shpFile = typeof props.image === 'string' ? this.getShpFile(props.image) : props.image;
        const frameNo = aggregated.imageIndexes.get(shpFile.getImage(props.frame ?? 0));
        if (frameNo === undefined) throw new Error('Missing frame in aggregated sprite shp file');
        specs.push({
          position: new THREE.Vector3(props.x ?? 0, props.y ?? 0, UiObject.zIndexToWorld(props.zIndex ?? 0)),
          shpFile, depth: false, flat: false, frameNo,
          offset: { x: shpFile.width / 2, y: shpFile.height / 2 },
        });
      }
      if (specs.length) {
        const builder = new BatchShpBuilder(aggregated.file, palette, this.camera, this.textureCache, undefined, undefined, specs.length);
        specs.forEach((spec) => builder.add(spec));
        this.batchShpBuilders.push(builder);
        target.add(builder.build());
      }
    }
  }

  destroy(): void {
    super.destroy();
    this.batchShpBuilders.forEach((builder) => builder.dispose());
    [...this.textureCache.values()].forEach((texture) => texture.dispose());
    this.textureCache.clear();
  }
}
