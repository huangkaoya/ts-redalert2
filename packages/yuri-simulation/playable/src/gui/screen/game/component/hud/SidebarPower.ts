import { jsx } from '../../../../jsx/jsx';
import { UiObject } from '../../../../UiObject';
import { UiComponent } from '../../../../jsx/UiComponent';
import { HtmlContainer } from '../../../../HtmlContainer';
import { IndexedBitmap } from '../../../../../data/Bitmap';
import type { Palette } from '../../../../../data/Palette';
import type { ShpFile } from '../../../../../data/ShpFile';
import { SpriteUtils } from '../../../../../engine/gfx/SpriteUtils';
import { clamp } from '../../../../../util/math';
import { TextureUtils } from '../../../../../engine/gfx/TextureUtils';
import { HighlightAnimRunner } from '../../../../../engine/renderable/entity/HighlightAnimRunner';
import { BoxedVar } from '../../../../../util/BoxedVar';
import { findReverse } from '../../../../../util/array';
import { PaletteBasicMaterial } from '../../../../../engine/gfx/material/PaletteBasicMaterial';
import type { JsxRenderable } from '../../../../jsx/JsxTypes';
import type { SidebarModel } from './viewmodel/SidebarModel';

interface SidebarPowerPipCount {
  green: number;
  yellow: number;
  red: number;
}

enum SidebarPowerPipColor {
  None,
  Green,
  Yellow,
  Red,
  Highlight,
}

interface SidebarPowerProps {
  x?: number;
  y?: number;
  height: number;
  zIndex: number;
  powerImg: ShpFile;
  palette: Palette;
  sidebarModel: Pick<SidebarModel, 'powerDrained' | 'powerGenerated'>;
  strings: StringLookup;
}

interface SidebarPowerMeshEventTarget {
  setTooltip(tooltip: string): void;
}

interface SidebarPowerDataTexture {
  needsUpdate: boolean;
  minFilter: unknown;
  magFilter: unknown;
  dispose(): void;
}

interface SidebarPowerGeometry {
  translate(x: number, y: number, z: number): void;
  dispose(): void;
}

interface SidebarPowerMaterial {
  dispose(): void;
}

interface SidebarPowerMesh {
  geometry: SidebarPowerGeometry;
  material: SidebarPowerMaterial;
  frustumCulled: boolean;
}

interface SidebarPowerThreeRuntime {
  DataTexture: new (data: Uint8Array, width: number, height: number, format: unknown) => SidebarPowerDataTexture;
  AlphaFormat: unknown;
  NearestFilter: unknown;
  DoubleSide: unknown;
  Mesh: new (geometry: SidebarPowerGeometry, material: SidebarPowerMaterial) => SidebarPowerMesh;
}

const ThreeRuntime = THREE as SidebarPowerThreeRuntime;

function pipCountsEqual(left: SidebarPowerPipCount, right: SidebarPowerPipCount): boolean {
  return left.green === right.green && left.yellow === right.yellow && left.red === right.red;
}

export class SidebarPower extends UiComponent<SidebarPowerProps, UiObject> {
  private visible = true;
  private readonly pipHighlightAnimRunner = new HighlightAnimRunner(new BoxedVar(1), 1, 2, 15);
  private pips!: IndexedBitmap[];
  private textureBitmap!: IndexedBitmap;
  private texture!: SidebarPowerDataTexture;
  private mesh!: SidebarPowerMesh;
  private meshEvtTarget!: SidebarPowerMeshEventTarget;
  private lastPowerDrained: number | undefined;
  private lastPowerGenerated: number | undefined;
  private targetPipCount!: SidebarPowerPipCount;
  private pipCount: SidebarPowerPipCount | undefined;
  private lastPipUpdate: number | undefined;

  createUiObject(): UiObject {
    const object = new UiObject(new THREE.Object3D(), new HtmlContainer());
    object.setPosition(this.props.x || 0, this.props.y || 0);
    this.pips = this.createPips(this.props.powerImg);
    const width = this.props.powerImg.width;
    const height = this.props.height;
    this.textureBitmap = new IndexedBitmap(width, height);
    this.texture = this.createDataTexture(this.textureBitmap.data, width, height);
    this.mesh = this.createMesh(width, height);
    return object;
  }

  private createPips(image: ShpFile): IndexedBitmap[] {
    const pips: IndexedBitmap[] = [];
    for (let index = 0; index < image.numImages; index++) {
      const pip = image.getImage(index);
      pips.push(new IndexedBitmap(pip.width, pip.height, pip.imageData));
    }
    return pips;
  }

  private createDataTexture(data: Uint8Array, width: number, height: number): SidebarPowerDataTexture {
    const texture = new ThreeRuntime.DataTexture(data, width, height, ThreeRuntime.AlphaFormat);
    texture.needsUpdate = true;
    texture.minFilter = ThreeRuntime.NearestFilter;
    texture.magFilter = ThreeRuntime.NearestFilter;
    return texture;
  }

  private createMesh(width: number, height: number): SidebarPowerMesh {
    const spriteGeometry = SpriteUtils.createRectGeometry(width, height);
    SpriteUtils.addRectUvs(
      spriteGeometry,
      {
        x: 0,
        y: 0,
        width,
        height,
      },
      {
        width,
        height,
      },
    );
    const geometry = spriteGeometry as SidebarPowerGeometry;
    geometry.translate(width / 2, height / 2, 0);
    const material = new PaletteBasicMaterial({
      map: this.texture,
      palette: TextureUtils.textureFromPalette(this.props.palette),
      side: ThreeRuntime.DoubleSide,
    }) as SidebarPowerMaterial;
    const mesh = new ThreeRuntime.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  defineChildren(): JsxRenderable {
    return jsx(
      'mesh',
      {
        zIndex: this.props.zIndex,
        ref: (target: unknown) => {
          this.meshEvtTarget = target as SidebarPowerMeshEventTarget;
        },
        onClick: () => {},
      },
      this.mesh,
    );
  }

  onFrame(time: number): void {
    this.getUiObject().get3DObject()!.visible = this.visible;
    const { powerDrained, powerGenerated } = this.props.sidebarModel;
    let powerChanged = false;
    if (this.lastPowerDrained !== powerDrained || this.lastPowerGenerated !== powerGenerated) {
      this.lastPowerDrained = powerDrained;
      this.lastPowerGenerated = powerGenerated;
      this.meshEvtTarget.setTooltip(this.props.strings.get('TXT_POWER_DRAIN', powerGenerated, powerDrained));
      const powerFraction = Math.max(powerGenerated, powerDrained)
        ? Math.min(1, powerDrained / Math.max(powerGenerated, powerDrained))
        : 1;
      const yellowFraction = Math.max(powerGenerated, powerDrained)
        ? Math.min(1, clamp(powerGenerated - powerDrained, 0, 100) / Math.max(powerGenerated, powerDrained))
        : 0;
      const pipSpacing = this.pips[0]!.height + 1;
      const powerHeight = Math.max(powerGenerated, powerDrained)
        ? this.computeHeightFromPowerLevel(Math.max(100, Math.max(powerGenerated, powerDrained)))
        : 1;
      this.targetPipCount = {
        green: Math.floor(((1 - powerFraction - yellowFraction) * powerHeight) / pipSpacing),
        yellow: Math.floor((yellowFraction * powerHeight) / pipSpacing),
        red: Math.max(powerGenerated, powerDrained) ? Math.floor((powerFraction * powerHeight) / pipSpacing) : 1,
      };
      this.pipHighlightAnimRunner.animation.stop();
      powerChanged = true;
    }
    const targetPipCount = this.targetPipCount;
    const targetReached = this.pipCount && pipCountsEqual(this.pipCount, targetPipCount);
    if ((!this.lastPipUpdate || 50 <= time - this.lastPipUpdate) && !targetReached) {
      this.lastPipUpdate = time;
      if (this.pipCount) {
        const redDelta = Math.sign(targetPipCount.red - this.pipCount.red);
        const yellowDelta = Math.sign(targetPipCount.yellow - this.pipCount.yellow);
        const greenDelta = Math.sign(targetPipCount.green - this.pipCount.green);
        if (redDelta) {
          if (redDelta > 0)
            if (this.pipCount.yellow > redDelta) this.pipCount.yellow = Math.max(0, this.pipCount.yellow - redDelta);
            else this.pipCount.green = Math.max(0, this.pipCount.green - redDelta);
        } else {
          if (yellowDelta) {
            if (yellowDelta > 0) this.pipCount.green = Math.max(0, this.pipCount.green - yellowDelta);
          } else this.pipCount.green += greenDelta;
          this.pipCount.yellow += yellowDelta;
        }
        this.pipCount.red += redDelta;
      } else {
        this.pipCount = {
          red: 1,
          yellow: 0,
          green: 0,
        };
      }
      this.updateTexture(this.pipCount, true);
      if (pipCountsEqual(this.pipCount, targetPipCount)) this.pipHighlightAnimRunner.animate(10);
    }
    if (targetReached) {
      if (powerChanged) this.pipHighlightAnimRunner.animate(10);
      if (this.pipHighlightAnimRunner.shouldUpdate()) {
        const highlighted = !!this.pipHighlightAnimRunner.getValue();
        this.pipHighlightAnimRunner.tick(time);
        if (!!this.pipHighlightAnimRunner.getValue() !== highlighted) this.updateTexture(this.pipCount!, !!this.pipHighlightAnimRunner.getValue());
      }
    }
  }

  private computeHeightFromPowerLevel(power: number): number {
    return clamp((Math.log10((power / 100 + 5) / 5e7) / (power / 100 + 3) + 2) / 2, 0, 1) * this.props.height;
  }

  private updateTexture(pipCount: SidebarPowerPipCount, highlighted: boolean): void {
    const pipHeight = this.pips[0]!.height;
    const height = this.props.height;
    const pipSpacing = pipHeight + 1;
    const stacks: [[SidebarPowerPipColor, number, number][], [SidebarPowerPipColor, number, number][]] = [
      [[SidebarPowerPipColor.None, Math.floor(height / pipHeight), pipHeight]],
      [
        [SidebarPowerPipColor.Red, pipCount.red, pipSpacing],
        [SidebarPowerPipColor.Yellow, pipCount.yellow, pipSpacing],
        [SidebarPowerPipColor.Green, pipCount.green, pipSpacing],
      ],
    ];
    if (highlighted) {
      const lastPip = findReverse(stacks[1], ([, amount]) => amount > 0);
      if (lastPip) lastPip[1]--;
      stacks[1].push([SidebarPowerPipColor.Highlight, 1, pipSpacing]);
    }
    for (const stack of stacks) {
      let targetY = height - pipHeight;
      for (const [color, amount, spacing] of stack) {
        const pip = this.pips[color]!;
        for (let index = 0; index < amount; index++) {
          this.textureBitmap.drawIndexedImage(pip, 0, targetY);
          targetY -= spacing;
        }
      }
    }
    this.texture.needsUpdate = true;
  }

  hide(): void {
    this.visible = false;
  }

  show(): void {
    this.visible = true;
  }

  onDispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
