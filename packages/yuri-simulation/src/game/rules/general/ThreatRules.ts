import type { IniValueReader } from '../IniValueReader';

type ThreatIni = Pick<IniValueReader, 'getNumber'>;

export interface NativeThreatCoefficients {
  myEffectiveness: number;
  targetEffectiveness: number;
  targetSpecialThreat: number;
  targetStrength: number;
  targetDistance: number;
}

let __export_ThreatRules: typeof i;
class i {
  myEffectivenessCoefficientDefault = 0;
  targetEffectivenessCoefficientDefault = 0;
  targetSpecialThreatCoefficientDefault = 0;
  targetStrengthCoefficientDefault = 0;
  targetDistanceCoefficientDefault = 0;
  enemyHouseThreatBonus = 0;
  private nativeCoefficientsByType = new WeakMap<ThreatIni, NativeThreatCoefficients>();

  readIni(ini: ThreatIni): this {
    this.nativeCoefficientsByType = new WeakMap();
    return (
      (this.myEffectivenessCoefficientDefault = ini.getNumber('MyEffectivenessCoefficientDefault')),
      (this.targetEffectivenessCoefficientDefault = ini.getNumber('TargetEffectivenessCoefficientDefault')),
      (this.targetSpecialThreatCoefficientDefault = ini.getNumber('TargetSpecialThreatCoefficientDefault')),
      (this.targetStrengthCoefficientDefault = ini.getNumber('TargetStrengthCoefficientDefault')),
      (this.targetDistanceCoefficientDefault = ini.getNumber('TargetDistanceCoefficientDefault')),
      (this.enemyHouseThreatBonus = ini.getNumber('EnemyHouseThreatBonus')),
      this
    );
  }

  getNativeCoefficients(ini: ThreatIni): NativeThreatCoefficients {
    let coefficients = this.nativeCoefficientsByType.get(ini);
    if (!coefficients) {
      // TechnoClass::Calculate_Threat_Score reads the scoring type's five
      // stored values for every House constructed from a HouseTypeClass.
      coefficients = {
        myEffectiveness: ini.getNumber('MyEffectivenessCoefficient', this.myEffectivenessCoefficientDefault),
        targetEffectiveness: ini.getNumber('TargetEffectivenessCoefficient', this.targetEffectivenessCoefficientDefault),
        targetSpecialThreat: ini.getNumber('TargetSpecialThreatCoefficient', this.targetSpecialThreatCoefficientDefault),
        targetStrength: ini.getNumber('TargetStrengthCoefficient', this.targetStrengthCoefficientDefault),
        targetDistance: ini.getNumber('TargetDistanceCoefficient', this.targetDistanceCoefficientDefault),
      };
      this.nativeCoefficientsByType.set(ini, coefficients);
    }
    return coefficients;
  }
}
__export_ThreatRules = i;
export { __export_ThreatRules as ThreatRules };
