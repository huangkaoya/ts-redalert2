import { clamp } from '../../util/math';
import type { GameOptions } from '../../network/gameopt/Parser';
import { isRaceGameModeId } from '../race/RaceMode';
import { resolveRaceSettings } from '../race/RaceSettings';

export type GameOptSanitizerRules = {
  mpDialogSettings: {
    minMoney: number;
    maxMoney: number;
    minUnitCount: number;
    maxUnitCount: number;
  };
};

export class GameOptSanitizer {
  static sanitize(options: GameOptions, rules: GameOptSanitizerRules): void {
    const settings = rules.mpDialogSettings;
    if (isRaceGameModeId(options.gameMode)) {
      options.raceSettings = resolveRaceSettings(options.raceSettings);
      if (!Number.isFinite(options.credits)) throw new Error('Invalid race initial credits');
      options.credits = Math.floor(clamp(options.credits, 0, 50000));
    } else options.credits = Math.floor(clamp(options.credits, settings.minMoney, settings.maxMoney));
    options.gameSpeed = Math.floor(clamp(options.gameSpeed, 0, 6));
    options.unitCount = Math.floor(clamp(options.unitCount, settings.minUnitCount, settings.maxUnitCount));
  }
}
