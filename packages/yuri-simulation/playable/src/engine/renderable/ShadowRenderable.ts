import { Palette } from '../../data/Palette';
import { Coords } from '../../game/Coords';
import { IsoCoords } from '../IsoCoords';
import { MAGIC_OFFSET } from './entity/map/MapSurface';
import { ShpBuilder } from './builder/ShpBuilder';
import type { WorldShpFrameResidency } from './builder/WorldShpFrameResidency';
import { requireEagerShpFile, requireShpFrameSource, type ShpRenderSource } from '../../data/ShpFrameSource';
import type {
  ShpSpriteBuilder,
  ShpSpriteCamera,
  ShpSpriteMesh,
  ShpSpritePoint,
  ShpSpriteSize,
} from './builder/ShpBuilderTypes';

const MagicOffset = MAGIC_OFFSET;

export class ShadowRenderable {
  private static shadowPalette: Palette | undefined;

  private shpFile: ShpRenderSource;
  private camera: ShpSpriteCamera;
  private shadowHeightTileAdjust: number;
  private baseFrameNo = 0;
  private frameOffset = 0;
  private visible = true;
  private useBatching = false;
  private drawOffset: ShpSpritePoint;
  private shpSize: ShpSpriteSize | undefined;
  private builder: ShpSpriteBuilder | undefined;
  private object3d: ShpSpriteMesh | undefined;
  private worldFrameResidency: WorldShpFrameResidency | undefined;

  setWorldFrameResidency(residency: WorldShpFrameResidency): void {
    if (this.object3d) throw new Error('World SHP shadow residency must be configured before create3DObject()');
    this.worldFrameResidency = residency;
  }

  static getOrCreateShadowPalette(): Palette {
    let palette = ShadowRenderable.shadowPalette;
    if (!palette) {
      palette = new Palette(new Array(768).fill(0));
      ShadowRenderable.shadowPalette = palette;
    }
    return palette;
  }

  constructor(
    shpFile: ShpRenderSource,
    camera: ShpSpriteCamera,
    drawOffset: ShpSpritePoint,
    shadowHeightTileAdjust = 0,
  ) {
    this.shpFile = shpFile;
    this.camera = camera;
    this.shadowHeightTileAdjust = shadowHeightTileAdjust;
    this.drawOffset = { ...drawOffset };
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (this.object3d) {
      const frame = this.computeShadowFrameNo(this.baseFrameNo);
      this.object3d.visible = visible && this.frameHasShadowData(frame);
    }
  }

  setSize(size: ShpSpriteSize): void {
    this.shpSize = size;
    this.builder?.setSize(size);
  }

  setBatched(batched: boolean): void {
    this.useBatching = batched;
    this.builder?.setBatched(batched);
  }

  setBaseFrame(frame: number): void {
    this.baseFrameNo = frame;
    if (this.builder) {
      const shadowFrame = this.computeShadowFrameNo(frame);
      this.builder.setFrame(shadowFrame);
      this.object3d!.visible = this.visible && this.frameHasShadowData(shadowFrame);
    }
  }

  setFrameOffset(frameOffset: number): void {
    this.frameOffset = frameOffset;
    if (this.builder) this.builder.setFrameOffset(frameOffset);
  }

  computeShadowFrameNo(frame: number): number {
    return frame < this.shpFile.numImages ? this.shpFile.numImages / 2 + frame : 1;
  }

  create3DObject(): void {
    if (this.object3d) return;
    const palette = ShadowRenderable.getOrCreateShadowPalette();
    const builder = new ShpBuilder(this.shpFile, palette, this.camera, Coords.ISO_WORLD_SCALE);
    if (this.worldFrameResidency) builder.setWorldFrameResidency(this.worldFrameResidency);
    if (this.shpSize) builder.setSize(this.shpSize);
    builder.setFrameOffset(this.frameOffset);
    builder.setBatched(this.useBatching);
    if (this.useBatching) builder.setBatchPalettes([palette]);
    builder.flat = true;
    const frame = this.computeShadowFrameNo(this.baseFrameNo);
    builder.setFrame(frame);
    if (this.shadowHeightTileAdjust) {
      const screenHeight = IsoCoords.tileHeightToScreen(this.shadowHeightTileAdjust);
      this.drawOffset.y += -screenHeight;
    }
    builder.setOffset(this.drawOffset);
    builder.setOpacity(0.5);
    const object3d = builder.build();
    if (this.shadowHeightTileAdjust) {
      object3d.position.y += Coords.tileHeightToWorld(-this.shadowHeightTileAdjust);
      object3d.updateMatrix();
    }
    object3d.visible = this.visible && this.frameHasShadowData(frame);
    object3d.position.y += MagicOffset / 5;
    object3d.updateMatrix();
    this.builder = builder;
    this.object3d = object3d;
  }

  frameHasShadowData(frame: number): boolean {
    return this.worldFrameResidency
      ? requireShpFrameSource(this.shpFile).getFrameMetadata(this.frameOffset + frame).pixelByteLength !== 0
      : requireEagerShpFile(this.shpFile).getImage(this.frameOffset + frame).imageData.length !== 0;
  }

  get3DObject(): ShpSpriteMesh | undefined {
    return this.object3d;
  }

  update(_time: number, _delta: number): void {}

  dispose(): void {
    this.builder?.dispose();
  }
}
