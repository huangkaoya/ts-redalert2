import { Coords } from '../../../../game/Coords';
import { isNotNullOrUndefined } from '../../../../util/typeGuard';
import { ImageFinder } from '../../../ImageFinder';
import { BatchShpBuilder } from '../../builder/BatchShpBuilder';
import { ShpAggregator, type AggregatedShp } from '../../builder/ShpAggregator';
import { MapSpriteTranslation } from '../../MapSpriteTranslation';
import { ShadowRenderable } from '../../ShadowRenderable';
import type { MapLayerCamera } from './MapLayerTypes';
import type {
  MapSpriteBatchArtSource,
  MapSpriteBatchBuilder,
  MapSpriteBatchImageFinder,
  MapSpriteBatchLighting,
  MapSpriteBatchObject,
  MapSpriteBatchObject3D,
  MapSpriteBatchRules,
  MapSpriteBatchSpec,
  MapSpriteBatchTextureCache,
  MapSpriteBatchTheater,
  MapSpriteBatchThreeRuntime,
} from './MapSpriteBatchLayerTypes';

const ThreeRuntime = THREE as never as MapSpriteBatchThreeRuntime;

export class MapSpriteBatchLayer {
  private readonly textureCache: MapSpriteBatchTextureCache = new Map();
  private readonly batchShpSpecsByObject = new Map<MapSpriteBatchObject, { main: MapSpriteBatchSpec; shadow: MapSpriteBatchSpec | undefined }>();
  private readonly batchShpBuilders = new Map<string, MapSpriteBatchBuilder[]>();
  private readonly shadowBatchShpBuilders: MapSpriteBatchBuilder[] = [];
  private readonly batchedObjectRules: Set<MapSpriteBatchRules>;
  private readonly aggregatedImageData: AggregatedShp;
  private target: MapSpriteBatchObject3D | undefined;

  constructor(
    private label: string,
    rules: Iterable<MapSpriteBatchRules>,
    private spriteUseDepth: (object: MapSpriteBatchObject) => boolean,
    private theater: MapSpriteBatchTheater,
    private art: MapSpriteBatchArtSource,
    private imageFinder: MapSpriteBatchImageFinder,
    private camera: MapLayerCamera,
    private lighting: MapSpriteBatchLighting,
    private shpAggregator: InstanceType<typeof ShpAggregator>,
    private memoryCompression = false,
  ) {
    // In the experimental path each resident entity uses its original SHP.
    // A theater-wide aggregate would decode offscreen art before any entity lease.
    this.batchedObjectRules = new Set(memoryCompression ? [] : rules);
    this.aggregatedImageData = this.createAggregatedShpFile(`agg_${label}.shp`);
  }

  get3DObject(): MapSpriteBatchObject3D | undefined { return this.target; }

  create3DObject(): void {
    if (!this.target) {
      const target = this.target = new ThreeRuntime.Object3D();
      target.name = this.label;
      target.matrixAutoUpdate = false;
    }
  }

  private createAggregatedShpFile(name: string): AggregatedShp {
    const frames = [...this.batchedObjectRules].map((rule) => {
      const art = this.art.getObject(rule.name, rule.type);
      try {
        return ShpAggregator.getShpFrameInfo(this.imageFinder.findByObjectArt(art), art.hasShadow);
      } catch (error) {
        if (error instanceof ImageFinder.MissingImageError) return;
        throw error;
      }
    }).filter(isNotNullOrUndefined);
    return this.shpAggregator.aggregate(frames, name);
  }

  update(_time: number): void {}

  updateLighting(): void {
    this.batchShpSpecsByObject.forEach((specs, object) => specs.main.lightMult?.copy(this.lighting.compute(object.art.lightingType, object.tile)));
    [...this.batchShpBuilders.values()].flat().forEach((builder) => builder.updateLighting());
  }

  shouldBeBatched(object: MapSpriteBatchObject): boolean { return this.batchedObjectRules.has(object.rules); }
  getBatchKey(object: MapSpriteBatchObject): string { return object.art.paletteType + '_' + object.art.customPaletteName; }

  addObject(object: MapSpriteBatchObject): void {
    const key = this.getBatchKey(object);
    let builders = this.batchShpBuilders.get(key);
    if (!builders) {
      builders = [];
      this.batchShpBuilders.set(key, builders);
    }
    let builder = builders.find((candidate) => !candidate.isFull());
    if (!builder) {
      if (!this.target) throw new Error('Not implemented');
      builder = new BatchShpBuilder(
        this.aggregatedImageData.file,
        this.theater.getPalette(object.art.paletteType, object.art.customPaletteName),
        this.camera,
        this.textureCache,
        undefined,
        undefined,
        this.memoryCompression ? 512 : 10000,
        Coords.ISO_WORLD_SCALE,
      );
      builders.push(builder);
      this.target.add(builder.build());
    }
    const main = this.buildBatchShpSpec(object, this.aggregatedImageData);
    builder.add(main);
    let shadow: MapSpriteBatchSpec | undefined;
    if (object.art.hasShadow) {
      let shadowBuilder = this.shadowBatchShpBuilders.find((candidate) => !candidate.isFull());
      if (!shadowBuilder) {
        if (!this.target) throw new Error('Not implemented');
        shadowBuilder = new BatchShpBuilder(
          this.aggregatedImageData.file,
          ShadowRenderable.getOrCreateShadowPalette(),
          this.camera,
          this.textureCache,
          .5,
          true,
          this.memoryCompression ? 512 : 10000,
          Coords.ISO_WORLD_SCALE,
        );
        this.shadowBatchShpBuilders.push(shadowBuilder);
        this.target.add(shadowBuilder.build());
      }
      shadow = this.buildShadowBatchShpSpec(main, this.aggregatedImageData);
      shadowBuilder.add(shadow);
    }
    this.batchShpSpecsByObject.set(object, { main, shadow });
  }

  private buildBatchShpSpec(object: MapSpriteBatchObject, data: AggregatedShp): MapSpriteBatchSpec {
    const foundation = object.getFoundation();
    const translation = new MapSpriteTranslation(foundation.width, foundation.height);
    const position = object.position.worldPosition.clone();
    const computed = translation.compute();
    position.x += computed.anchorPointWorld.x;
    position.z += computed.anchorPointWorld.y;
    const file = this.imageFinder.findByObjectArt(object.art);
    const frameNo = data.imageIndexes.get(file);
    if (frameNo === undefined) throw new Error('SHP file not found in aggregated image data');
    return {
      shpFile: file,
      frameNo,
      depth: this.spriteUseDepth(object),
      flat: object.art.flat,
      position,
      offset: computed.spriteOffset.clone().add(object.art.getDrawOffset()),
      lightMult: this.lighting.compute(object.art.lightingType, object.tile),
    };
  }

  private buildShadowBatchShpSpec(spec: MapSpriteBatchSpec, data: AggregatedShp): MapSpriteBatchSpec {
    const index = data.imageIndexes.get(spec.shpFile);
    if (index === undefined) throw new Error('SHP file not found in aggregated image data');
    return {
      ...spec,
      position: spec.position.clone().add(new ThreeRuntime.Vector3(0, .1, 0)),
      flat: true,
      frameNo: index + data.file.numImages / 2,
      lightMult: undefined,
    };
  }

  removeObject(object: MapSpriteBatchObject): void {
    const specs = this.batchShpSpecsByObject.get(object);
    if (!specs) return;
    const builders = this.batchShpBuilders.get(this.getBatchKey(object));
    const builder = builders?.find((candidate) => candidate.has(specs.main));
    if (!builder) return;
    builder.remove(specs.main);
    if (builder.isEmpty() && (this.memoryCompression || builders!.length > 1)) {
      this.target?.remove(builder.build());
      builder.dispose();
      builders!.splice(builders!.indexOf(builder), 1);
    }
    if (specs.shadow) {
      const shadow = this.shadowBatchShpBuilders.find((candidate) => candidate.has(specs.shadow!));
      shadow?.remove(specs.shadow);
      if (shadow?.isEmpty() && (this.memoryCompression || this.shadowBatchShpBuilders.length > 1)) {
        this.target?.remove(shadow.build());
        shadow.dispose();
        this.shadowBatchShpBuilders.splice(this.shadowBatchShpBuilders.indexOf(shadow), 1);
      }
    }
    this.batchShpSpecsByObject.delete(object);
  }

  hasObject(object: MapSpriteBatchObject): boolean { return this.batchShpSpecsByObject.has(object); }

  getObjectFrameCount(object: MapSpriteBatchObject): number {
    const specs = this.batchShpSpecsByObject.get(object);
    if (!specs) throw new Error(`Batch SHP spec for object "${object.name}" not found`);
    return specs.main.shpFile.numImages * (specs.shadow ? 0.5 : 1);
  }

  setObjectFrame(object: MapSpriteBatchObject, frame: number): void {
    const specs = this.batchShpSpecsByObject.get(object);
    if (!specs) throw new Error(`Batch SHP spec for object "${object.name}" not found`);
    if (frame >= specs.main.shpFile.numImages * (specs.shadow ? 0.5 : 1)) return;
    const index = this.aggregatedImageData.imageIndexes.get(specs.main.shpFile)!;
    specs.main.frameNo = index + frame;
    if (specs.shadow) specs.shadow.frameNo = specs.main.frameNo + this.aggregatedImageData.file.numImages / 2;
    this.batchShpBuilders.get(this.getBatchKey(object))?.find((builder) => builder.has(specs.main))?.update(specs.main);
    if (specs.shadow) this.shadowBatchShpBuilders.find((builder) => builder.has(specs.shadow!))?.update(specs.shadow);
  }

  dispose(): void {
    [...this.batchShpBuilders.values(), this.shadowBatchShpBuilders].flat().forEach((builder) => builder.dispose());
    [...this.textureCache.values()].forEach((texture) => texture.dispose());
    this.textureCache.clear();
  }
}
