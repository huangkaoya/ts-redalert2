import { MissileRules, type MissileFlightRules } from './MissileRules';
import type { IniValueReader } from '../IniValueReader';

let __export_V3RocketRules: typeof r;
class r extends MissileRules implements MissileFlightRules {
  pauseFrames!: number;
  tiltFrames!: number;
  pitchInitial!: number;
  pitchFinal!: number;
  turnRate!: number;
  acceleration!: number;
  altitude!: number;
  damage!: number;
  eliteDamage!: number;
  bodyLength!: number;
  lazyCurve!: boolean;
  type!: string;

  readIni(ini: Pick<IniValueReader, 'getNumber' | 'getBool' | 'getString'>): this {
    return (
      (this.pauseFrames = ini.getNumber('V3RocketPauseFrames')),
      (this.tiltFrames = ini.getNumber('V3RocketTiltFrames')),
      (this.pitchInitial = ini.getNumber('V3RocketPitchInitial')),
      (this.pitchFinal = ini.getNumber('V3RocketPitchFinal')),
      (this.turnRate = ini.getNumber('V3RocketTurnRate')),
      (this.acceleration = ini.getNumber('V3RocketAcceleration')),
      (this.altitude = ini.getNumber('V3RocketAltitude')),
      (this.damage = ini.getNumber('V3RocketDamage')),
      (this.eliteDamage = ini.getNumber('V3RocketEliteDamage')),
      (this.bodyLength = ini.getNumber('V3RocketBodyLength')),
      (this.lazyCurve = ini.getBool('V3RocketLazyCurve')),
      (this.type = ini.getString('V3RocketType')),
      this
    );
  }
}
__export_V3RocketRules = r;
export { __export_V3RocketRules as V3RocketRules };
