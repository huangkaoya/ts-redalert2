import type { IniSection } from '../../../../data/IniSection';
import type { AnimationType } from './AnimationType';

let __export_BuildingAnimData: typeof i;
class i {
  name!: string;
  type!: AnimationType;
  art!: IniSection;
  damagedArt: IniSection | undefined;
  garrisonedArt: IniSection | undefined;
  pauseWhenUnpowered!: boolean;
  showWhenUnpowered!: boolean;
  offset!: { x: number; y: number };
  image!: string;
  flat!: boolean;
  /** Building-section `SpecialAnimZAdjust=` / `ActiveAnimZAdjust=` etc. */
  zAdjust!: number;
  /** Building-section `SpecialAnimYSort=` etc. (draw-order bias). */
  ySort!: number;
  translucent: boolean | undefined;
  translucency: number | undefined;
}
__export_BuildingAnimData = i;
export { __export_BuildingAnimData as BuildingAnimData };
