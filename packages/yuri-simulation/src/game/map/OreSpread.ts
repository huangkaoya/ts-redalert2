import { OreOverlayTypes } from './OreOverlayTypes';
import { TiberiumType } from '../../engine/type/TiberiumType';
import type { MapDisplayPosition } from './TileTypes';

let __export_OreSpread: typeof i;
class i {
  static calculateOverlayId(tiberiumType: TiberiumType, position: MapDisplayPosition): number | undefined {
    let overlayOffset = Math.floor(
        (((((position.dy - 9) / 2) % 12) * (((position.dy - 8) / 2) % 12)) % 12) -
          (((((position.dx - 13) / 2) % 12) * (((position.dx - 12) / 2) % 12)) % 12) +
          12e4,
      );
    return (
      (overlayOffset %= 12),
      tiberiumType === TiberiumType.Riparius
        ? OreOverlayTypes.minIdRiparius + overlayOffset
        : tiberiumType === TiberiumType.Cruentus
          ? OreOverlayTypes.minIdCruentus + overlayOffset
          : tiberiumType === TiberiumType.Vinifera
            ? OreOverlayTypes.minIdVinifera + overlayOffset
            : tiberiumType === TiberiumType.Aboreus
              ? OreOverlayTypes.minIdAboreus + overlayOffset
              : void 0
    );
  }
}
__export_OreSpread = i;
export { __export_OreSpread as OreSpread };
