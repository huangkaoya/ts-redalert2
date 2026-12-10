import { TiberiumType } from '../../engine/type/TiberiumType';

let __export_OreOverlayTypes: typeof r;
class r {
  static minIdRiparius: number;
  static maxIdRiparius: number;
  static minIdCruentus: number;
  static maxIdCruentus: number;
  static minIdVinifera: number;
  static maxIdVinifera: number;
  static minIdAboreus: number;
  static maxIdAboreus: number;

  static getOverlayTibType(overlayId: number): TiberiumType | undefined {
    return this.isRiparius(overlayId)
      ? TiberiumType.Riparius
      : this.isCruentus(overlayId)
        ? TiberiumType.Cruentus
        : this.isVinifera(overlayId)
          ? TiberiumType.Vinifera
          : this.isAboreus(overlayId)
            ? TiberiumType.Aboreus
            : undefined;
  }

  static isRiparius(overlayId: number): boolean {
    return overlayId >= this.minIdRiparius && overlayId <= this.maxIdRiparius;
  }

  static isCruentus(overlayId: number): boolean {
    return overlayId >= this.minIdCruentus && overlayId <= this.maxIdCruentus;
  }

  static isVinifera(overlayId: number): boolean {
    return overlayId >= this.minIdVinifera && overlayId <= this.maxIdVinifera;
  }

  static isAboreus(overlayId: number): boolean {
    return overlayId >= this.minIdAboreus && overlayId <= this.maxIdAboreus;
  }
}
__export_OreOverlayTypes = r;
r.minIdRiparius = 102;
r.maxIdRiparius = 127;
r.minIdCruentus = 27;
r.maxIdCruentus = 38;
r.minIdVinifera = 127;
r.maxIdVinifera = 146;
r.minIdAboreus = 147;
r.maxIdAboreus = 166;
export { __export_OreOverlayTypes as OreOverlayTypes };
