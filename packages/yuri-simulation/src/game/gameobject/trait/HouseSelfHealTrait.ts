import type { RepairRules } from '../../rules/general/RepairRules';
import { NotifyTick } from './interface/NotifyTick';

export type HouseSelfHealArm = 'infantry' | 'units';

interface HouseSelfHealGame {
  currentTick: number;
  rules: { general: { repair: Pick<InstanceType<typeof RepairRules>, 'selfHealInfantryFrames' | 'selfHealInfantryAmount' | 'selfHealUnitFrames' | 'selfHealUnitAmount'> } };
}

interface HouseSelfHealObject {
  healthTrait: { health: number; healBy(amount: number, source: HouseSelfHealObject, game: HouseSelfHealGame): void };
  owner: { getHouseSelfHealCount(arm: HouseSelfHealArm): number };
}

export class HouseSelfHealTrait {
  private frameWithinPeriod = Number.POSITIVE_INFINITY;

  constructor(private readonly arm: HouseSelfHealArm) {}

  getIndicator(owner: HouseSelfHealObject['owner'], health: number): { frame: number; pulsing: boolean } | undefined {
    if (owner.getHouseSelfHealCount(this.arm) <= 0) return;
    return {
      frame: this.arm === 'infantry' ? 13 : 20,
      pulsing: this.frameWithinPeriod <= 5 && health < 100,
    };
  }

  [NotifyTick.onTick](object: HouseSelfHealObject, game: HouseSelfHealGame): void {
    const repair = game.rules.general.repair;
    const infantry = this.arm === 'infantry';
    const interval = infantry ? repair.selfHealInfantryFrames : repair.selfHealUnitFrames;
    this.frameWithinPeriod = interval > 0 ? game.currentTick % interval : Number.POSITIVE_INFINITY;
    if (this.frameWithinPeriod !== 0 || object.healthTrait.health <= 0 || object.healthTrait.health >= 100) return;
    const amount = infantry ? repair.selfHealInfantryAmount : repair.selfHealUnitAmount;
    const step = amount * object.owner.getHouseSelfHealCount(this.arm);
    if (step > 0) object.healthTrait.healBy(step, object, game);
  }
}
