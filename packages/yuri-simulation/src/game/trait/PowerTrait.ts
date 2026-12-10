import type { PowerObject, PowerRuntime, PowerTrait as PlayerPowerTrait } from '../player/trait/PowerTrait';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyHealthChange } from './interface/NotifyHealthChange';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyWarpChange } from './interface/NotifyWarpChange';
import { NotifyTick } from './interface/NotifyTick';

interface GamePowerObject extends PowerObject {
  isTechno(): boolean;
  rules: PowerObject['rules'] & {
    needsEngineer: boolean;
    extraPower?: number;
  };
  owner: GamePowerPlayer;
  warpedOutTrait: {
    isActive(): boolean;
  };
}

/** Buildings/units that contribute base Power and/or ExtraPower (bio reactor slots). */
function contributesPower(object: GamePowerObject): boolean {
  return !!(object.rules.power || object.rules.extraPower);
}

interface GamePowerPlayer {
  isNeutral: boolean;
  powerTrait?: PlayerPowerTrait<GamePowerPlayer, GamePowerObject>;
}

interface GamePowerRuntime extends PowerRuntime<GamePowerPlayer> {
  getCombatants(): GamePowerPlayer[];
}

let __export_PowerTrait: typeof i;
class i {
  [NotifySpawn.onSpawn](gameObject: GamePowerObject, game: GamePowerRuntime): void {
    gameObject.isTechno() &&
      contributesPower(gameObject) &&
      !this.isCapturablePower(gameObject, gameObject.owner) &&
      gameObject.owner.powerTrait?.updateFrom(gameObject, 'add', game);
  }

  [NotifyUnspawn.onUnspawn](gameObject: GamePowerObject, game: GamePowerRuntime): void {
    gameObject.isTechno() &&
      contributesPower(gameObject) &&
      !gameObject.warpedOutTrait.isActive() &&
      !this.isCapturablePower(gameObject, gameObject.owner) &&
      gameObject.owner.powerTrait?.updateFrom(gameObject, 'remove', game);
  }

  [NotifyHealthChange.onChange](gameObject: GamePowerObject, game: GamePowerRuntime): void {
    gameObject.isTechno() &&
      contributesPower(gameObject) &&
      !gameObject.warpedOutTrait.isActive() &&
      !this.isCapturablePower(gameObject, gameObject.owner) &&
      gameObject.owner.powerTrait?.updateFrom(gameObject, 'update', game);
  }

  [NotifyOwnerChange.onChange](
    gameObject: GamePowerObject,
    previousOwner: GamePowerPlayer,
    game: GamePowerRuntime,
  ): void {
    contributesPower(gameObject) &&
      !gameObject.warpedOutTrait.isActive() &&
      (this.isCapturablePower(gameObject, previousOwner) || previousOwner.powerTrait?.updateFrom(gameObject, 'remove', game),
      this.isCapturablePower(gameObject, gameObject.owner) || gameObject.owner.powerTrait?.updateFrom(gameObject, 'add', game));
  }

  [NotifyWarpChange.onChange](gameObject: GamePowerObject, game: GamePowerRuntime, warpedOut: boolean): void {
    contributesPower(gameObject) &&
      !this.isCapturablePower(gameObject, gameObject.owner) &&
      gameObject.owner.powerTrait?.updateFrom(gameObject, warpedOut ? 'remove' : 'add', game);
  }

  [NotifyTick.onTick](game: GamePowerRuntime): void {
    for (const player of game.getCombatants()) player.powerTrait!.updateBlackout(game);
  }

  isCapturablePower(gameObject: GamePowerObject, player: GamePowerPlayer): boolean {
    return 0 < gameObject.rules.power! && player.isNeutral && gameObject.rules.needsEngineer;
  }
}
__export_PowerTrait = i;
export { __export_PowerTrait as PowerTrait };
