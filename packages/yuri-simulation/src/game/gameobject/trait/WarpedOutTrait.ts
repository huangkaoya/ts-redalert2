import { NotifyWarpChange as ObjectNotifyWarpChange } from './interface/NotifyWarpChange';
import { NotifyWarpChange as GameNotifyWarpChange } from '../../trait/interface/NotifyWarpChange';
import { NotifyTick } from './interface/NotifyTick';

export type WarpChangeListener<Object, Game> = Record<symbol, (object: Object, game: Game, active: boolean) => void>;
export interface WarpedOutObject {
  traits: {
    filter(notification: typeof ObjectNotifyWarpChange): WarpChangeListener<WarpedOutObject, WarpedOutGame>[];
  };
}
export interface WarpedOutGame {
  traits: {
    filter(notification: typeof GameNotifyWarpChange): WarpChangeListener<WarpedOutObject, WarpedOutGame>[];
  };
}

let __export_WarpedOutTrait: typeof a;
class a {
  gameObject: WarpedOutObject | undefined;
  ticksWhenWarpedOut: boolean;
  remainingTicks: number;
  invulnerable: boolean;
  constructor(e: WarpedOutObject) {
    ((this.gameObject = e), (this.ticksWhenWarpedOut = !0), (this.remainingTicks = 0), (this.invulnerable = !1));
  }
  isActive(): boolean {
    return 0 < this.remainingTicks;
  }
  setActive(e: boolean, t: boolean, i: WarpedOutGame): void {
    ((this.remainingTicks = e ? Number.POSITIVE_INFINITY : 0), (this.invulnerable = t), this.notifyChange(e, i));
  }
  setTimed(e: number, t: boolean, i: WarpedOutGame): void {
    ((this.remainingTicks = e), (this.invulnerable = t), this.notifyChange(!0, i));
  }
  debugSetActive(e: boolean): void {
    this.remainingTicks = e ? Number.POSITIVE_INFINITY : 0;
  }
  notifyChange(t: boolean, i: WarpedOutGame): void {
    (i.traits.filter(GameNotifyWarpChange).forEach((e) => {
      e[GameNotifyWarpChange.onChange](this.gameObject!, i, t);
    }),
      this.gameObject!.traits.filter(ObjectNotifyWarpChange).forEach((e) => {
        e[ObjectNotifyWarpChange.onChange](this.gameObject!, i, t);
      }));
  }
  expire(e: WarpedOutGame): void {
    ((this.remainingTicks = 0), this.notifyChange(!1, e));
  }
  isInvulnerable(): boolean {
    return this.isActive() && this.invulnerable;
  }
  [NotifyTick.onTick](_e: WarpedOutObject, t: WarpedOutGame): void {
    0 < this.remainingTicks && (this.remainingTicks--, this.remainingTicks <= 0 && this.notifyChange(!1, t));
  }
  dispose(): void {
    this.gameObject = void 0;
  }
}
__export_WarpedOutTrait = a;
export { __export_WarpedOutTrait as WarpedOutTrait };
