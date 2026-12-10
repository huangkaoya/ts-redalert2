import type { RenderableChild } from '../../../../engine/gfx/RenderableContainer';
import { OverlayUtils } from '../../../../engine/gfx/OverlayUtils';
import { Coords } from '../../../../game/Coords';
import type { MapTilePosition3d } from '../../../../game/map/TileTypes';
import type { SuperWeaponRules } from '../../../../game/rules/SuperWeaponRules';

export type SuperWeaponRangeRules = Pick<InstanceType<typeof SuperWeaponRules>, 'range' | 'lineMultiplier'>;

type RangeLine = ThreeLineLike & { material: { color: ThreeColorLike } };

const maxRings = 64;

function advancePulse(phase: number): number {
  return (phase + 1) % 20;
}

function ringColor(color: number, phase: number): number {
  const factor = 10 * Math.min(phase, 20 - phase);
  const fade = (channel: number): number => {
    const adjusted = channel - Math.trunc(channel * factor / 256);
    return adjusted - Math.trunc(adjusted * 50 / 256);
  };
  return (fade((color >> 16) & 255) << 16) | (fade((color >> 8) & 255) << 8) | fade(color & 255);
}

/** Native Tactical::DrawUnitActionVisuals (0x006DC1AF) and DrawRadialIndicator (0x00456980). */
export class SuperWeaponRangePreview implements RenderableChild {
  private root?: ThreeObject3DLike;
  private rings: RangeLine[][] = [];
  private rules?: SuperWeaponRangeRules;
  private tile?: MapTilePosition3d;
  private phase = 0;

  constructor(private readonly getColor: () => number) {}

  setTarget(tile: MapTilePosition3d | undefined, rules: SuperWeaponRangeRules): void {
    if (rules !== this.rules) this.clear();
    this.rules = rules;
    this.tile = tile;
    if (!tile && this.root) this.root.visible = false;
  }

  create3DObject(): void {
    if (this.root) return;
    this.root = new THREE.Object3D();
    this.root.name = 'superweapon_range_preview';
    this.root.visible = false;
  }

  get3DObject(): ThreeObject3DLike | undefined {
    return this.root;
  }

  update(): void {
    const { rules, root, tile } = this;
    if (!rules || !(rules.range > 0) || !Number.isFinite(rules.range) || !root) return;
    this.phase = advancePulse(this.phase);
    if (!tile) return;
    if (!this.rings.length) this.createRings(root, rules);
    if (!this.rings.length) return;

    // Native starts at the cell center inset by 126 out of 128 leptons on both axes.
    const inset = 2 / Coords.LEPTONS_PER_TILE;
    root.position.copy(Coords.tile3dToWorld(tile.rx + inset, tile.ry + inset, tile.z));
    root.visible = true;
    const color = this.getColor();
    let phase = this.phase;
    for (const lines of this.rings) {
      if (rules.lineMultiplier > 0) phase = advancePulse(phase);
      const hex = ringColor(color, phase);
      for (const line of lines) line.material.color.setHex(hex);
    }
  }

  clear(): void {
    for (const lines of this.rings) {
      for (const line of lines) {
        this.root?.remove(line);
        line.geometry?.dispose();
        line.material.dispose();
      }
    }
    this.rings = [];
    this.rules = undefined;
    this.tile = undefined;
    if (this.root) this.root.visible = false;
  }

  dispose(): void {
    this.clear();
  }

  private createRings(root: ThreeObject3DLike, { range, lineMultiplier }: SuperWeaponRangeRules): void {
    const ringCount = lineMultiplier > 0 ? Math.floor(range * lineMultiplier) + 1 : 1;
    if (ringCount > maxRings) return;
    const leptonsPerPixel = Coords.ISO_WORLD_SCALE / Math.SQRT2;
    for (let index = 0; index < ringCount; index++) {
      const radius = lineMultiplier > 0 ? Math.fround(index / lineMultiplier) : Math.trunc(range);
      // DrawRadialIndicator adds half a cell and draws two adjacent outlines.
      const screenRadius = Math.trunc((radius + 0.5) * Coords.ISO_TILE_SIZE * Math.SQRT2);
      const outlines = [screenRadius, screenRadius - 1].map(pixels =>
        OverlayUtils.createGroundCircle(pixels * leptonsPerPixel, 0) as RangeLine,
      );
      for (const line of outlines) root.add(line);
      this.rings.push(outlines);
    }
  }
}
