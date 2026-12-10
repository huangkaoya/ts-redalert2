import { MissileRules, type MissileFlightRules } from './MissileRules';
import type { IniValueReader } from '../IniValueReader';

/** Cruise missile rules from the third RocketStruct in RulesClass. */
export class CMislRules extends MissileRules implements MissileFlightRules {
  pauseFrames!: number;
  tiltFrames!: number;
  pitchInitial!: number;
  pitchFinal!: number;
  turnRate!: number;
  raiseRate!: number;
  acceleration!: number;
  altitude!: number;
  damage!: number;
  eliteDamage!: number;
  bodyLength!: number;
  lazyCurve!: boolean;
  type!: string;

  readIni(ini: Pick<IniValueReader, 'getNumber' | 'getBool' | 'getString'>, dreadnoughtAcceleration: number): this {
    this.pauseFrames = ini.getNumber('CMislPauseFrames', 10);
    this.tiltFrames = ini.getNumber('CMislTiltFrames', 30);
    this.pitchInitial = ini.getNumber('CMislPitchInitial', 1);
    this.pitchFinal = ini.getNumber('CMislPitchFinal', 1);
    this.turnRate = ini.getNumber('CMislTurnRate', 1);
    this.raiseRate = Math.trunc(ini.getNumber('CMislRaiseRate', 1));
    this.acceleration = ini.getNumber('CMislAcceleration', dreadnoughtAcceleration);
    this.altitude = ini.getNumber('CMislAltitude', 768);
    this.damage = ini.getNumber('CMislDamage', 500);
    this.eliteDamage = ini.getNumber('CMislEliteDamage', 500);
    this.bodyLength = ini.getNumber('CMislBodyLength', 128);
    this.lazyCurve = ini.getBool('CMislLazyCurve', false);
    this.type = ini.getString('CMislType');
    return this;
  }
}
