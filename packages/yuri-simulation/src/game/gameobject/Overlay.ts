import { ObjectType } from '../../engine/type/ObjectType';
import { BridgeOverlayTypes } from '../map/BridgeOverlayTypes';
import { OreOverlayTypes } from '../map/OreOverlayTypes';
import { OverlayRules } from '../rules/OverlayRules';
import { LandType } from '../type/LandType';
import { GameObject } from './GameObject';
import { WallTrait } from './trait/WallTrait';

type OverlayRuleValues = {
  [Key in 'wall' | 'radarInvisible' | 'land' | 'uiName']: NonNullable<InstanceType<typeof OverlayRules>[Key]>;
};

class OverlayImpl extends GameObject<OverlayRuleValues> {
  declare rules: OverlayRuleValues;
  radarInvisible: boolean;
  overlayId!: number;
  value!: number;
  wallTrait: InstanceType<typeof WallTrait> | undefined;

  static factory(
    this: new (name: string, rules: OverlayRuleValues, art: unknown) => OverlayImpl,
    name: string,
    rules: OverlayRuleValues,
    art: unknown,
  ): OverlayImpl {
    const overlay = new this(name, rules, art);
    return (rules.wall && ((overlay.wallTrait = new WallTrait()), overlay.traits.add(overlay.wallTrait)), overlay);
  }

  constructor(name: string, rules: OverlayRuleValues, art: unknown) {
    (super(ObjectType.Overlay, name, rules, art), (this.radarInvisible = this.rules.radarInvisible));
  }

  isTiberium(): boolean {
    return void 0 !== OreOverlayTypes.getOverlayTibType(this.overlayId);
  }

  isBridge(): boolean {
    return BridgeOverlayTypes.isBridge(this.overlayId);
  }

  isXBridge(): boolean {
    return BridgeOverlayTypes.isXBridge(this.overlayId);
  }

  isHighBridge(): boolean {
    return BridgeOverlayTypes.isHighBridge(this.overlayId);
  }

  isLowBridge(): boolean {
    return BridgeOverlayTypes.isLowBridge(this.overlayId);
  }

  isBridgePlaceholder(): boolean {
    return BridgeOverlayTypes.isBridgePlaceholder(this.overlayId);
  }

  getFoundation(): { width: number; height: number } {
    const foundation = {
      width: 1,
      height: 1,
    };
    return (this.isBridge() && (this.isXBridge() ? (foundation.height += 2) : (foundation.width += 2)), foundation);
  }

  getLandType(): LandType {
    return this.rules.wall
      ? LandType.Wall
      : this.isTiberium()
        ? LandType.Tiberium
        : this.isBridge() && this.isHighBridge()
          ? LandType.Road
          : this.rules.land;
  }

  isOverlay(): boolean {
    return true;
  }
}

export const Overlay: typeof OverlayImpl = OverlayImpl;
export type Overlay = OverlayImpl;
