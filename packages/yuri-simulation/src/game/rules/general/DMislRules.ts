import { MissileRules, type MissileFlightRules } from './MissileRules';
import type { IniValueReader } from '../IniValueReader';

let __export_DMislRules: typeof r;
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
      (this.pauseFrames = ini.getNumber('DMislPauseFrames')),
      (this.tiltFrames = ini.getNumber('DMislTiltFrames')),
      (this.pitchInitial = ini.getNumber('DMislPitchInitial')),
      (this.pitchFinal = ini.getNumber('DMislPitchFinal')),
      (this.turnRate = ini.getNumber('DMislTurnRate')),
      (this.acceleration = ini.getNumber('DMislAcceleration')),
      (this.altitude = ini.getNumber('DMislAltitude')),
      (this.damage = ini.getNumber('DMislDamage')),
      (this.eliteDamage = ini.getNumber('DMislEliteDamage')),
      (this.bodyLength = ini.getNumber('DMislBodyLength')),
      (this.lazyCurve = ini.getBool('DMislLazyCurve')),
      (this.type = ini.getString('DMislType')),
      this
    );
  }
}
__export_DMislRules = r;
export { __export_DMislRules as DMislRules };
