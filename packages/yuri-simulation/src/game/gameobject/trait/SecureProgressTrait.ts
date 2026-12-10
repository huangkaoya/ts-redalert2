import { GameSpeed } from '../../GameSpeed';
import { clamp, fnv32a } from '../../../util/math';
import { BuildingCaptureEvent, type BuildingCaptureEventPayload } from '../../event/BuildingCaptureEvent';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { Timer } from '../unit/Timer';
import type { PlayerCaptureOwner } from '../../player/PlayerCaptureTypes';
import type { NeutralPlayer } from '../../EconomyTypes';
import type { TickRuntime } from '../../GameTimeTypes';

export interface SecureProgressPlayer extends PlayerCaptureOwner {
  defeated: boolean;
  color: { asHex(): number };
  name: string;
}
export interface SecureProgressObject {
  owner: NeutralPlayer;
  isDestroyed: boolean;
}
export interface SecureProgressGame extends TickRuntime {
  changeObjectOwner(object: SecureProgressObject, owner: SecureProgressPlayer): void;
  events: { dispatch(event: BuildingCaptureEventPayload<SecureProgressObject>): void };
}

let __export_SecureProgressTrait: typeof l;
class l {
  timer: Timer;
  secureTicks: number;
  securingPlayer: SecureProgressPlayer | undefined;
  constructor(e = 0) {
    ((this.timer = new Timer()),
      (this.secureTicks = Math.max(0, Math.round(60 * e * GameSpeed.BASE_TICKS_PER_SECOND))));
  }
  isActive(): boolean {
    return !!this.securingPlayer && this.timer.isActive();
  }
  getSecuringPlayer(): SecureProgressPlayer | undefined {
    return this.securingPlayer;
  }
  getProgress(): number {
    return this.isActive() ? clamp(1 - this.timer.getTicksLeft() / this.timer.getInitialTicks(), 0, 1) : 0;
  }
  isActiveFrom(e: SecureProgressPlayer): boolean {
    return this.isActive() && this.securingPlayer === e;
  }
  start(e: SecureProgressObject, t: SecureProgressPlayer): boolean {
    return (
      !(!e.owner.isNeutral || e.isDestroyed || this.isActiveFrom(t) || this.secureTicks <= 0) &&
      ((this.securingPlayer = t), this.timer.setActiveFor(this.secureTicks), !0)
    );
  }
  reset(): void {
    ((this.securingPlayer = void 0), this.timer.reset());
  }
  [NotifyTick.onTick](t: SecureProgressObject, i: SecureProgressGame): void {
    if (this.isActive())
      if (!t.owner.isNeutral || t.isDestroyed || this.securingPlayer?.defeated) this.reset();
      else if (this.timer.tick(i.currentTick)) {
        const e = this.securingPlayer!;
        (this.reset(),
          e.buildingsCaptured++,
          i.changeObjectOwner(t, e),
          i.events.dispatch(new BuildingCaptureEvent(t)));
      }
  }
  [NotifyOwnerChange.onChange](): void {
    this.reset();
  }
  getHash(): number {
    return fnv32a([
      this.isActive() ? 1 : 0,
      this.timer.getTicksLeft(),
      this.timer.getInitialTicks(),
      this.securingPlayer?.color.asHex() ?? 0,
    ]);
  }
  debugGetState(): { active: boolean; securingPlayer: string | undefined; ticksLeft: number; totalTicks: number } {
    return {
      active: this.isActive(),
      securingPlayer: this.securingPlayer?.name,
      ticksLeft: this.timer.getTicksLeft(),
      totalTicks: this.timer.getInitialTicks(),
    };
  }
}
__export_SecureProgressTrait = l;
export { __export_SecureProgressTrait as SecureProgressTrait };
