import { StalemateDetectEvent } from '../event/StalemateDetectEvent';
import { GameSpeed } from '../GameSpeed';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyPlaceBuilding } from './interface/NotifyPlaceBuilding';
import { NotifyProduceUnit } from './interface/NotifyProduceUnit';
import { NotifyTick } from './interface/NotifyTick';

export interface StalemateDetectPlayer {
  credits: number;
  defeated: boolean;
  isNeutral: boolean;
  production: { hasAnyFactory(): boolean };
}

export interface StalemateDestroyingPlayer {
  areFriendly(object: StalemateDestroyObject, other: unknown): boolean;
}

export interface StalemateDestroyObject {
  owner: StalemateDetectPlayer;
  rules: { insignificant: boolean | undefined };
  wallTrait?: unknown;
  isBuilding(): boolean;
}

export interface StalemateDestroyer {
  obj?: unknown;
}

export interface StalemateDetectGame {
  events: { dispatch(event: InstanceType<typeof StalemateDetectEvent>): void };
  alliances: { areAllied(player: StalemateDetectPlayer, otherPlayer: StalemateDetectPlayer): boolean };
  getCombatants(): StalemateDetectPlayer[];
}

let __export_StalemateDetectTrait: typeof c;
class c {
  static graceMinutes: number;
  stale: boolean;
  countdownTicks!: number;
  allPlayersCredits: Map<StalemateDetectPlayer, number>;

  constructor() {
    ((this.stale = !1), (this.allPlayersCredits = new Map()), this.resetCountdown());
  }
  isStale(): boolean {
    return this.stale;
  }
  getCountdownTicks(): number {
    return this.countdownTicks;
  }
  resetCountdown(): void {
    this.countdownTicks = Math.floor(60 * c.graceMinutes * GameSpeed.BASE_TICKS_PER_SECOND);
  }
  clearStale(): void {
    ((this.stale = !1), this.resetCountdown());
  }
  [NotifyTick.onTick](e: StalemateDetectGame): void {
    0 < this.countdownTicks
      ? this.countdownTicks--
      : this.stale || ((this.stale = !0), this.resetCountdown(), e.events.dispatch(new StalemateDetectEvent()));
    for (const t of e.getCombatants()) {
      const i = this.allPlayersCredits.get(t);
      i !== t.credits &&
        (this.allPlayersCredits.set(t, t.credits),
        t.credits > (i ?? 0) && t.production.hasAnyFactory() && this.clearStale());
    }
  }
  [NotifyProduceUnit.onProduce](): void {
    this.clearStale();
  }
  [NotifyPlaceBuilding.onPlace](e: { wallTrait: unknown }): void {
    e.wallTrait || this.clearStale();
  }
  [NotifyDestroy.onDestroy](e: StalemateDestroyObject, t: StalemateDestroyingPlayer, i: StalemateDestroyer | undefined): void {
    !e.isBuilding() ||
      e.owner.isNeutral ||
      e.wallTrait ||
      e.rules.insignificant ||
      (e.owner.defeated && this.stale) ||
      (i?.obj && t.areFriendly(e, i.obj)) ||
      this.clearStale();
  }
  [NotifyOwnerChange.onChange](e: StalemateDestroyObject, t: StalemateDetectPlayer, i: StalemateDetectGame): void {
    e.isBuilding() && !t.isNeutral && (i.alliances.areAllied(e.owner, t) || this.clearStale());
  }
}
((__export_StalemateDetectTrait = c), (c.graceMinutes = 10));
export { __export_StalemateDetectTrait as StalemateDetectTrait };
