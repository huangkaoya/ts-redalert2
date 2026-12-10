import type { CashProductionRules, EconomyPlayer } from '../../EconomyTypes';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';

interface OilDerrickObject {
  owner: EconomyPlayer;
  rules: CashProductionRules;
}

let __export_OilDerrickTrait: typeof a;
class a {
  isActive: boolean;
  produceCashCooldown: number;

  constructor() {
    ((this.isActive = !1), (this.produceCashCooldown = 0));
  }
  [NotifySpawn.onSpawn](object: OilDerrickObject): void {
    object.owner.isNeutral || (this.isActive = !0);
  }
  [NotifyOwnerChange.onChange](object: OilDerrickObject, previousOwner: EconomyPlayer): void {
    previousOwner.isNeutral &&
      !object.owner.isNeutral &&
      ((object.owner.credits = Math.max(0, object.owner.credits + object.rules.produceCashStartup)),
      0 < object.rules.produceCashStartup && (object.owner.creditsGained += object.rules.produceCashStartup),
      (this.isActive = !0),
      (this.produceCashCooldown = object.rules.produceCashDelay));
  }
  [NotifyTick.onTick](object: OilDerrickObject): void {
    this.isActive &&
      (this.produceCashCooldown--,
      this.produceCashCooldown <= 0 &&
        ((this.produceCashCooldown = object.rules.produceCashDelay),
        (object.owner.credits = Math.max(0, object.owner.credits + object.rules.produceCashAmount)),
        0 < object.rules.produceCashAmount && (object.owner.creditsGained += object.rules.produceCashAmount)));
  }
}
__export_OilDerrickTrait = a;
export { __export_OilDerrickTrait as OilDerrickTrait };
