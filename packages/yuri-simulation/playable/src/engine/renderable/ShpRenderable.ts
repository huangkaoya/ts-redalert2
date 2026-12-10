import { Coords } from '../../game/Coords';
import { ShadowRenderable } from './ShadowRenderable';
import { ShpBuilder } from './builder/ShpBuilder';
import type { Palette } from '../../data/Palette';
import type { ShpRenderSource } from '../../data/ShpFrameSource';
import type { ShpSpriteBuilder, ShpSpriteCamera, ShpSpriteMesh, ShpSpritePoint, ShpSpriteSize } from './builder/ShpBuilderTypes';
import type { WorldShpFrameResidency } from './builder/WorldShpFrameResidency';

interface ShpRenderableGroup extends ThreeObject3DLike {
  add(object: ShpSpriteMesh): void;
}

interface ShpRenderableThreeRuntime {
  Object3D: new () => ShpRenderableGroup;
}

const ThreeRuntime = THREE as never as ShpRenderableThreeRuntime;

export class ShpRenderable {
  private builder: ShpSpriteBuilder;
  private shadowRenderable: ShadowRenderable | undefined;
  private zShapeFixBuilder: ShpSpriteBuilder | undefined;
  private target: ShpSpriteMesh | ShpRenderableGroup | undefined;
  private shapeMesh: ShpSpriteMesh | undefined;
  private shadowMesh: ShpSpriteMesh | undefined;

  static factory(
    file: ShpRenderSource,
    palette: Palette,
    camera: ShpSpriteCamera,
    offset: ShpSpritePoint,
    withShadow = false,
    shadowHeightTileAdjust = 0,
    depth = false,
    depthOffset = 0,
    zShapeFix = false,
  ): ShpRenderable {
    const shadowRenderable = withShadow ? new ShadowRenderable(file, camera, offset, shadowHeightTileAdjust) : undefined;
    const builder = new ShpBuilder(file, palette, camera, Coords.ISO_WORLD_SCALE, depth, depthOffset);
    builder.setOffset(offset);
    let zShapeFixBuilder: ShpSpriteBuilder | undefined;
    if (zShapeFix) {
      zShapeFixBuilder = new ShpBuilder(file, palette, camera, Coords.ISO_WORLD_SCALE, depth, depthOffset);
      zShapeFixBuilder.setOffset(offset);
      zShapeFixBuilder.flat = true;
    }
    return new ShpRenderable(builder, shadowRenderable, zShapeFixBuilder);
  }

  constructor(builder: ShpSpriteBuilder, shadowRenderable?: ShadowRenderable, zShapeFixBuilder?: ShpSpriteBuilder) {
    this.builder = builder;
    this.shadowRenderable = shadowRenderable;
    this.zShapeFixBuilder = zShapeFixBuilder;
  }

  get3DObject(): ShpSpriteMesh | ShpRenderableGroup | undefined { return this.target; }
  setWorldFrameResidency(residency: WorldShpFrameResidency): void {
    if (this.target) throw new Error('World SHP frame residency must be configured before create3DObject()');
    this.builder.setWorldFrameResidency(residency);
    this.zShapeFixBuilder?.setWorldFrameResidency(residency);
    this.shadowRenderable?.setWorldFrameResidency(residency);
  }
  setBatched(batched: boolean): void { this.builder.setBatched(batched); this.zShapeFixBuilder?.setBatched(batched); this.shadowRenderable?.setBatched(batched); }
  setBatchPalettes(palettes: Palette[]): void { this.builder.setBatchPalettes(palettes); this.zShapeFixBuilder?.setBatchPalettes(palettes); }
  setSize(size: ShpSpriteSize): void { this.builder.setSize(size); this.zShapeFixBuilder?.setSize(size); this.shadowRenderable?.setSize(size); }
  getFlat(): boolean { return this.builder.flat; }
  setFlat(flat: boolean): void { this.builder.flat = flat; }
  setFrame(frame: number): void {
    if (this.builder.getFrame() !== frame) { this.builder.setFrame(frame); this.zShapeFixBuilder?.setFrame(frame); this.shadowRenderable?.setBaseFrame(frame); }
  }
  setFrameOffset(frameOffset: number): void { this.builder.setFrameOffset(frameOffset); this.zShapeFixBuilder?.setFrameOffset(frameOffset); this.shadowRenderable?.setFrameOffset(frameOffset); }
  setPalette(palette: Palette): void { this.builder.setPalette(palette); this.zShapeFixBuilder?.setPalette(palette); }
  setExtraLight(extraLight: ThreeVector3Like): void { this.builder.setExtraLight(extraLight); this.zShapeFixBuilder?.setExtraLight(extraLight); }
  setColorAddWord(word: number): void { this.builder.setColorAddWord(word); this.zShapeFixBuilder?.setColorAddWord(word); }
  setOpacity(opacity: number): void { this.builder.setOpacity(opacity); this.zShapeFixBuilder?.setOpacity(opacity); }
  setForceTransparent(forceTransparent: boolean): void { this.builder.setForceTransparent(forceTransparent); this.zShapeFixBuilder?.setForceTransparent(forceTransparent); }
  get frameCount(): number { return this.shadowRenderable ? this.builder.frameCount / 2 : this.builder.frameCount; }
  getShapeMesh(): ShpSpriteMesh | undefined { return this.shapeMesh; }
  getShadowMesh(): ShpSpriteMesh | undefined { return this.shadowMesh; }
  setShadowVisible(visible: boolean): void { this.shadowRenderable?.setVisible(visible); }

  create3DObject(): void {
    if (this.target) return;
    const shapeMesh = (this.shapeMesh = this.builder.build());
    if (this.shadowRenderable || this.zShapeFixBuilder) {
      const target = new ThreeRuntime.Object3D();
      target.matrixAutoUpdate = false;
      target.add(shapeMesh);
      if (this.shadowRenderable) { this.shadowRenderable.create3DObject(); const shadowMesh = (this.shadowMesh = this.shadowRenderable.get3DObject()!); target.add(shadowMesh); }
      if (this.zShapeFixBuilder) target.add(this.zShapeFixBuilder.build());
      this.target = target;
    } else this.target = shapeMesh;
  }

  update(_time: number, _delta: number): void {}
  dispose(): void { this.builder.dispose(); this.zShapeFixBuilder?.dispose(); this.shadowRenderable?.dispose(); }
}
