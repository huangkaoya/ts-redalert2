import { LandType } from '../type/LandType';
import { ArmorType } from '../type/ArmorType';
import { ObjectRules } from './ObjectRules';

let __export_OverlayRules: typeof a;
class a extends ObjectRules {
  armor: ArmorType | undefined;
  crate: boolean | undefined;
  isARock: boolean | undefined;
  isRubble: boolean | undefined;
  isVeinholeMonster: boolean | undefined;
  isVeins: boolean | undefined;
  land: LandType | undefined;
  noUseTileLandType: boolean | undefined;
  strength: number | undefined;
  tiberium: boolean | undefined;
  wall: boolean | undefined;
  radarInvisible: boolean | undefined;

  parse(): void {
    (super.parse(),
      (this.armor = this.ini.getEnum('Armor', ArmorType, ArmorType.None, !0) as ArmorType),
      (this.crate = this.ini.getBool('Crate')));
    var isARock = this.ini.getBool('IsARock');
    ((this.isARock = isARock),
      (this.isRubble = this.ini.getBool('IsRubble')),
      (this.isVeinholeMonster = this.ini.getBool('IsVeinholeMonster')),
      (this.isVeins = this.ini.getBool('IsVeins')),
      (this.land = this.ini.getEnum('Land', LandType, LandType.Clear) as LandType),
      (this.noUseTileLandType = !!this.ini.getString('NoUseTileLandType')),
      (this.strength = this.ini.getNumber('Strength')),
      (this.tiberium = this.ini.getBool('Tiberium')));
    var wall = this.ini.getBool('Wall');
    ((this.wall = wall), (this.radarInvisible = this.ini.getBool('RadarInvisible', !wall && !isARock)));
  }
}
__export_OverlayRules = a;
export { __export_OverlayRules as OverlayRules };
