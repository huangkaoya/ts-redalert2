import { TriggerCondition, type TriggerConditionRef, type TriggerCountryWithIdPlayerRef, type TriggerEventRef, type TriggerPlayerRef, type TriggerPlayersRuntime } from '../TriggerCondition';
import type { LowPowerTrait } from '../../player/trait/PowerTrait';
import { matchesScenarioHouseId } from '../ScenarioHouse';

type LowPowerPlayer = Omit<TriggerPlayerRef, 'country'> & TriggerCountryWithIdPlayerRef & {
  powerTrait?: LowPowerTrait;
};

let __export_LowPowerCondition: typeof r;
class r extends TriggerCondition<TriggerEventRef, TriggerConditionRef, LowPowerPlayer> {
  houseId: number;
  targetPlayer: LowPowerPlayer | undefined;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef, private readonly low = true) {
    super(event, trigger);
    this.houseId = Number(this.event.params[1]);
  }
  init(game: TriggerPlayersRuntime<LowPowerPlayer>): void {
    (super.init(game), (this.targetPlayer = game.getAllPlayers().find((player) => matchesScenarioHouseId(player, this.houseId))));
  }
  check(): boolean {
    if (!this.targetPlayer) return false;
    const power = this.targetPlayer.powerTrait;
    const full = power?.hasFullPower?.() ?? !power?.isLowPower();
    return full !== this.low;
  }
}
__export_LowPowerCondition = r;
export { __export_LowPowerCondition as LowPowerCondition };
