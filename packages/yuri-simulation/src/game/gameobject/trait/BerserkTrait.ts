import { NotifyTick } from './interface/NotifyTick';

export interface BerserkUnit {
  owner: { isAi?: boolean };
  guardMode: boolean;
  unitOrderTrait: { clearOrders(): void; cancelAllTasks(): void };
  attackTrait?: { cancelOpportunityFire(): void; expirePassiveScanCooldown(): void };
}

/** Psychedelic damage starts/refreshes a time budget instead of removing HP. */
export class BerserkTrait {
  private ticksLeft = 0;

  isActive(): boolean {
    return this.ticksLeft > 0;
  }

  start(unit: BerserkUnit, duration: number): void {
    const wasActive = this.isActive();
    this.ticksLeft = duration;
    if (wasActive || !this.isActive()) return;
    this.clearTarget(unit);
    unit.guardMode = true;
  }

  [NotifyTick.onTick](unit: BerserkUnit): void {
    if (!this.isActive() || --this.ticksLeft > 0) return;
    this.clearTarget(unit);
    unit.guardMode = !!unit.owner.isAi;
  }

  private clearTarget(unit: BerserkUnit): void {
    unit.unitOrderTrait.clearOrders();
    unit.unitOrderTrait.cancelAllTasks();
    unit.attackTrait?.cancelOpportunityFire();
    unit.attackTrait?.expirePassiveScanCooldown();
  }

  getHash(): number {
    return this.ticksLeft;
  }
}
