import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyOrder } from './interface/NotifyOrder';
import { OrderType } from '../../order/OrderType';
import type { TickRuntime } from '../../GameTimeTypes';
import type { MindControlGame } from './MindControlTypes';

interface DrainOwner {
  credits: number;
  powerTrait?: {
    updateFrom(object: DrainPowerBuilding, op: 'update', game: unknown): void;
    powerByObject: Map<DrainPowerBuilding, number>;
  };
}

export interface DrainPowerBuilding {
  isDestroyed: boolean;
  isDisposed?: boolean;
  tile: { rx: number; ry: number };
  position: { worldPosition: ThreeVector3Like };
  getFoundation(): { width: number; height: number };
  rules: { power?: number; refinery?: boolean };
  owner: DrainOwner;
  drainPowerVictimTrait?: DrainPowerVictimTrait;
  mindControllerTrait?: { releaseTargets(game: MindControlGame): void };
}

export interface DrainPowerAttacker {
  isDestroyed: boolean;
  isDisposed?: boolean;
  tile: { rx: number; ry: number };
  owner: DrainOwner;
}

export interface DrainPowerGame extends TickRuntime {
  rules: { combatDamage: { drainMoneyFrameDelay: number; drainMoneyAmount: number } };
}

/** Each disc owns its link. Releasing one disc cannot clear another's blackout. */
export class DrainPowerVictimTrait {
  private readonly sources = new Set<DrainPowerTrait>();

  isDrained(): boolean {
    return this.sources.size > 0;
  }

  update(source: DrainPowerTrait, active: boolean, building: DrainPowerBuilding, game: unknown): void {
    const wasDrained = this.isDrained();
    if (active) this.sources.add(source);
    else this.sources.delete(source);
    const power = building.owner.powerTrait;
    if (wasDrained !== this.isDrained() && power?.powerByObject.has(building)) {
      power.updateFrom(building, 'update', game);
    }
  }
}

export class DrainPowerTrait {
  victim: DrainPowerBuilding | undefined;
  private victimOwner: DrainOwner | undefined;
  private range = 0;
  private nextCreditTick: number | undefined;
  private stopping = false;

  attach(victim: DrainPowerBuilding, range: number, game: MindControlGame): void {
    this.range = range;
    if (this.victim === victim) return;
    this.detach(game);
    this.victim = victim;
    this.victimOwner = victim.owner;
    this.stopping = false;
    victim.drainPowerVictimTrait ??= new DrainPowerVictimTrait();
    victim.drainPowerVictimTrait.update(this, true, victim, game);
    // The drain-install routine calls the victim's FreeAll (0x70FDB3–0x70FDBD).
    victim.mindControllerTrait?.releaseTargets(game);
  }

  detach(game: unknown): void {
    if (!this.victim) return;
    const victim = this.victim;
    this.victim = undefined;
    this.victimOwner = undefined;
    this.nextCreditTick = undefined;
    victim.drainPowerVictimTrait?.update(this, false, victim, game);
  }

  isActive(): boolean {
    return !!this.victim && !this.victim.isDestroyed;
  }

  [NotifyTick.onTick](attacker: DrainPowerAttacker, game: DrainPowerGame): void {
    const victim = this.victim;
    if (!victim) return;
    const { width, height } = victim.getFoundation();
    const dx = Math.max(0, victim.tile.rx - attacker.tile.rx, attacker.tile.rx - (victim.tile.rx + width - 1));
    const dy = Math.max(0, victim.tile.ry - attacker.tile.ry, attacker.tile.ry - (victim.tile.ry + height - 1));
    if (this.stopping || attacker.isDestroyed || attacker.isDisposed || victim.isDestroyed || victim.isDisposed ||
        victim.owner !== this.victimOwner || attacker.owner === victim.owner || Math.hypot(dx, dy) > this.range) {
      this.detach(game);
      return;
    }

    const { drainMoneyFrameDelay, drainMoneyAmount } = game.rules.combatDamage;
    if (!victim.rules.refinery || !drainMoneyFrameDelay || !drainMoneyAmount) return;
    this.nextCreditTick ??= game.currentTick + drainMoneyFrameDelay;
    if (game.currentTick < this.nextCreditTick) return;
    const credits = Math.min(Math.max(0, victim.owner.credits), drainMoneyAmount);
    victim.owner.credits -= credits;
    attacker.owner.credits += credits;
    this.nextCreditTick = game.currentTick + drainMoneyFrameDelay;
  }

  [NotifyUnspawn.onUnspawn](_attacker: DrainPowerAttacker, game: DrainPowerGame): void {
    this.detach(game);
  }

  [NotifyDestroy.onDestroy](_attacker: DrainPowerAttacker, game: DrainPowerGame): void {
    this.detach(game);
  }

  [NotifyOrder.onPush](_attacker: DrainPowerAttacker, order: OrderType): void {
    if (order === OrderType.Stop) this.stopping = true;
  }
}
