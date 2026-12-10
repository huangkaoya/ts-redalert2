import { GattlingReportEvent } from '../../event/GattlingReportEvent';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import type { ArmedTrait } from './ArmedTrait';
import { VeteranLevel } from '../unit/VeteranLevel';

interface GattlingObject {
  rules: {
    rateUp: number;
    rateDown: number;
    gattlingStages: readonly number[];
    eliteGattlingStages: readonly number[];
  };
  armedTrait?: Pick<ArmedTrait, 'getWeapons' | 'primaryWeapon' | 'selectGattlingStage'>;
  veteranLevel: VeteranLevel;
  isDestroyed: boolean;
}

interface GattlingGame {
  events: { dispatch(event: GattlingReportEvent): void };
}

export class GattlingTrait {
  stage = 0;
  progressTicks = 0;
  private firingThisTick = false;
  private soundReports: readonly string[] | undefined;
  private soundSpinningUp = false;

  /** An aimed, in-range attack continues spinning through the weapon cooldown. */
  noteFiring(): void {
    this.firingThisTick = true;
  }

  [NotifyUnspawn.onUnspawn](): void {
    this.firingThisTick = false;
    this.soundReports = undefined;
    this.soundSpinningUp = false;
  }

  [NotifyTick.onTick](object: GattlingObject, game: GattlingGame): void {
    const firing = this.firingThisTick && !object.isDestroyed;
    this.firingThisTick = false;
    const { armedTrait, rules } = object;
    const elite = object.veteranLevel === VeteranLevel.Elite;
    const thresholds = elite ? rules.eliteGattlingStages : rules.gattlingStages;
    const stageLimit = Math.max(0, thresholds.at(-1) ?? 0);
    this.progressTicks = firing
      ? Math.min(stageLimit, this.progressTicks + rules.rateUp)
      : rules.rateDown > 0 ? Math.max(0, this.progressTicks - rules.rateDown) : 0;

    let nextStage = 0;
    while (nextStage < thresholds.length - 1 && this.progressTicks >= thresholds[nextStage]!) {
      nextStage++;
    }
    // Let a committed burst finish and preserve its remaining reload when changing pairs.
    if (nextStage !== this.stage && !armedTrait?.getWeapons().some((weapon) => weapon.hasBurstsLeft())) {
      this.stage = nextStage;
      armedTrait?.selectGattlingStage(this.stage, elite);
    }

    const weaponRules = armedTrait?.primaryWeapon?.rules;
    const activeReports = firing
      ? weaponRules?.report
      : this.progressTicks > 0 ? weaponRules?.downReport : undefined;
    const reports = activeReports?.length ? activeReports : undefined;
    if (reports !== this.soundReports || firing !== this.soundSpinningUp) {
      this.soundReports = reports;
      this.soundSpinningUp = firing;
      game.events.dispatch(new GattlingReportEvent(object, reports ?? [], firing));
    }
  }

  getHash(): number {
    return this.progressTicks * 8 + this.stage;
  }
}
