import { Palette } from '../../data/Palette';
import { Color } from '../../util/Color';
import { Coords } from '../../game/Coords';
import { ShpBuilder } from './builder/ShpBuilder';
import type { ShpFileLike } from '../gfx/ImageUtils';
import type {
  ShpSpriteBuilder,
  ShpSpriteCamera,
  ShpSpritePoint,
  ShpSpriteSize,
} from './builder/ShpBuilderTypes';

export class AlphaRenderable {
  private static alphaPalette: Palette | undefined;

  private shpFile: ShpFileLike;
  private camera: ShpSpriteCamera;
  private visible = true;
  private drawOffset: ShpSpritePoint;
  private shpSize: ShpSpriteSize | undefined;
  private builder: ShpSpriteBuilder | undefined;
  private object3d: ReturnType<ShpSpriteBuilder['build']> | undefined;

  static getOrCreateAlphaPalette(): Palette {
    let palette = AlphaRenderable.alphaPalette;
    if (!palette) {
      palette = new Palette(new Array(768).fill(0));
      const colors: Color[] = [];
      for (let index = 0; index < 256; index++) {
        const value = 127 < index ? 2 * (index - 127) : 0;
        colors.push(new Color(value, value, value));
      }
      palette.setColors(colors);
      AlphaRenderable.alphaPalette = palette;
    }
    return palette;
  }

  constructor(shpFile: ShpFileLike, camera: ShpSpriteCamera, drawOffset: ShpSpritePoint) {
    this.shpFile = shpFile;
    this.camera = camera;
    this.drawOffset = { ...drawOffset };
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (this.object3d) this.object3d.visible = visible;
  }

  setSize(size: ShpSpriteSize): void {
    this.shpSize = size;
    this.builder?.setSize(size);
  }

  create3DObject(): void {
    if (this.object3d) return;
    const palette = AlphaRenderable.getOrCreateAlphaPalette();
    const builder = new ShpBuilder(this.shpFile, palette, this.camera, Coords.ISO_WORLD_SCALE);
    if (this.shpSize) builder.setSize(this.shpSize);
    builder.setFrame(0);
    builder.setOffset(this.drawOffset);
    const object3d = builder.build();
    object3d.visible = this.visible;
    object3d.renderOrder = 999995;
    const material = object3d.material;
    material.depthTest = false;
    material.depthWrite = true;
    material.transparent = true;
    material.blending = THREE.CustomBlending;
    material.blendEquation = THREE.AddEquation;
    material.blendSrc = THREE.DstColorFactor;
    material.blendDst = THREE.OneFactor;
    this.builder = builder;
    this.object3d = object3d;
  }

  get3DObject(): ReturnType<ShpSpriteBuilder['build']> | undefined {
    return this.object3d;
  }

  update(_time: number, _delta: number): void {}

  dispose(): void {
    this.builder?.dispose();
  }
}
