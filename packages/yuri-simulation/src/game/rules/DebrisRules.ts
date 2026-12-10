import { clamp } from '../../util/math';
import { ObjectRules } from './ObjectRules';

let __export_DebrisRules: typeof s;
class s extends ObjectRules {
  damage: number | undefined;
  damageRadius: number | undefined;
  duration: number | undefined;
  elasticity: number | undefined;
  expireAnim: string | undefined;
  minAngularVelocity: number | undefined;
  maxAngularVelocity: number | undefined;
  maxXYVel: number | undefined;
  minZVel: number | undefined;
  maxZVel: number | undefined;
  shareTurretData: boolean | undefined;
  shareBodyData: boolean | undefined;
  shareBarrelData: boolean | undefined;
  shareSource: string | undefined;
  trailerAnim: string | undefined;
  trailerSeparation: number | undefined;
  warhead: string | undefined;

  parse(): void {
    (super.parse(),
      (this.damage = this.ini.getNumber('Damage')),
      (this.damageRadius = this.ini.getNumber('DamageRadius')),
      (this.duration = this.ini.getNumber('Duration')),
      (this.elasticity = clamp(this.ini.getNumber('Elasticity', 0.75), 0, 1)),
      (this.expireAnim = this.ini.getString('ExpireAnim') || void 0),
      (this.minAngularVelocity = this.ini.getNumber('MinAngularVelocity')),
      (this.maxAngularVelocity = this.ini.getNumber('MaxAngularVelocity')),
      (this.maxXYVel = this.ini.getNumber('MaxXYVel')),
      (this.minZVel = this.ini.getNumber('MinZVel')),
      (this.maxZVel = this.ini.getNumber('MaxZVel')),
      (this.shareTurretData = this.ini.getBool('ShareTurretData')),
      (this.shareBodyData = this.ini.getBool('ShareBodyData')),
      (this.shareBarrelData = this.ini.getBool('ShareBarrelData')),
      (this.shareSource = this.ini.getString('ShareSource') || void 0),
      (this.trailerAnim = this.ini.getString('TrailerAnim') || void 0),
      (this.trailerSeparation = this.ini.getNumber('TrailerSeperation')),
      (this.warhead = this.ini.getString('Warhead') || void 0));
  }
}
__export_DebrisRules = s;
export { __export_DebrisRules as DebrisRules };
