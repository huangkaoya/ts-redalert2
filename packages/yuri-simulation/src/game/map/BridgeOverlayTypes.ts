import { isBetween } from '../../util/math';

export enum OverlayBridgeType {
  NotBridge = 0,
  Concrete = 1,
  Wood = 2,
}

let __export_BridgeOverlayTypes: typeof s;
class s {
  static minLowBridgeWoodId: number;
  static maxLowBridgeWoodId: number;
  static minLowBridgeConcreteId: number;
  static maxLowBridgeConcreteId: number;
  static minHighBridgeConcreteId: number;
  static maxHighBridgeConcreteId: number;
  static minHighBridgeWoodId: number;
  static maxHighBridgeWoodId: number;
  static bridgePlaceholderIds: number[];

  static getOverlayBridgeType(e: number): OverlayBridgeType {
    return isBetween(e, this.minHighBridgeConcreteId, this.maxHighBridgeConcreteId) ||
      isBetween(e, this.minLowBridgeConcreteId, this.maxLowBridgeConcreteId)
      ? OverlayBridgeType.Concrete
      : isBetween(e, this.minHighBridgeWoodId, this.maxHighBridgeWoodId) ||
          isBetween(e, this.minLowBridgeWoodId, this.maxLowBridgeWoodId)
        ? OverlayBridgeType.Wood
        : OverlayBridgeType.NotBridge;
  }
  static isBridge(e: number): boolean {
    return this.isHighBridge(e) || this.isLowBridge(e);
  }
  static isBridgePlaceholder(e: number): boolean {
    return this.bridgePlaceholderIds.includes(e);
  }
  static isHighBridge(e: number): boolean {
    return (
      isBetween(e, this.minHighBridgeWoodId, this.maxHighBridgeWoodId) ||
      isBetween(e, this.minHighBridgeConcreteId, this.maxHighBridgeConcreteId)
    );
  }
  static isLowBridge(e: number): boolean {
    return (
      isBetween(e, this.minLowBridgeWoodId, this.maxLowBridgeWoodId) ||
      isBetween(e, this.minLowBridgeConcreteId, this.maxLowBridgeConcreteId)
    );
  }
  static isXBridge(e: number): boolean {
    return (
      e === this.minHighBridgeWoodId ||
      e === this.minHighBridgeConcreteId ||
      isBetween(e, this.minLowBridgeWoodId, this.minLowBridgeWoodId + 8) ||
      isBetween(e, this.minLowBridgeWoodId + 18, this.minLowBridgeWoodId + 21) ||
      isBetween(e, this.minLowBridgeConcreteId, this.minLowBridgeConcreteId + 8) ||
      isBetween(e, this.minLowBridgeConcreteId + 18, this.minLowBridgeConcreteId + 21)
    );
  }
  static isLowBridgeHead(e: number): boolean {
    return (
      isBetween(e, this.minLowBridgeWoodId + 18, this.minLowBridgeWoodId + 25) ||
      isBetween(e, this.minLowBridgeConcreteId + 18, this.minLowBridgeConcreteId + 25)
    );
  }
  static isLowBridgeHeadStart(e: number): boolean {
    return (
      isBetween(e, this.minLowBridgeWoodId + 20, this.minLowBridgeWoodId + 23) ||
      isBetween(e, this.minLowBridgeConcreteId + 20, this.minLowBridgeConcreteId + 23)
    );
  }
  static calculateLowBridgeOverlayId(e: OverlayBridgeType, t: boolean): number {
    let i: number;
    if (e === OverlayBridgeType.Concrete) i = this.minLowBridgeConcreteId;
    else {
      if (e !== OverlayBridgeType.Wood) throw new Error('Not implemented');
      i = this.minLowBridgeWoodId;
    }
    return i + (t ? 0 : 9);
  }
  static calculateHighBridgeOverlayId(e: OverlayBridgeType, t: boolean): number {
    let i: number;
    if (e === OverlayBridgeType.Concrete) i = this.minHighBridgeConcreteId;
    else {
      if (e !== OverlayBridgeType.Wood) throw new Error('Not implemented');
      i = this.minHighBridgeWoodId;
    }
    return i + (t ? 0 : 1);
  }
}
s.minLowBridgeWoodId = 74;
s.maxLowBridgeWoodId = 99;
s.minLowBridgeConcreteId = 205;
s.maxLowBridgeConcreteId = 230;
s.minHighBridgeConcreteId = 24;
s.maxHighBridgeConcreteId = 25;
s.minHighBridgeWoodId = 237;
s.maxHighBridgeWoodId = 238;
s.bridgePlaceholderIds = [100, 101, 231, 232];
__export_BridgeOverlayTypes = s;
export { __export_BridgeOverlayTypes as BridgeOverlayTypes };
