import { Timer } from '../unit/Timer';
import type { TickRuntime } from '../../GameTimeTypes';
import { NotifyTick } from './interface/NotifyTick';

export type { TickRuntime } from '../../GameTimeTypes';

export enum InvulnerabilityKind {
  IronCurtain,
  ForceShield,
}

interface InvulnerabilityGame extends TickRuntime {
  generateRandomInt(min: number, max: number): number;
}

let __export_InvulnerableTrait: typeof s;
class s {
  timer: Timer;
  private kind = InvulnerabilityKind.IronCurtain;
  private tintStage = 0;
  private readonly tintTimer = new Timer();

  constructor() {
    this.timer = new Timer();
  }
  isActive(): boolean {
    return this.timer.isActive();
  }
  setActiveFor(ticks: number, currentTick: number, kind = InvulnerabilityKind.IronCurtain): void {
    this.timer.setActiveFor(ticks, currentTick);
    this.kind = kind;
    this.tintStage = 0;
    this.tintTimer.reset();
  }

  getForceShieldTintScale(): number | undefined {
    if (!this.timer.isActive() || this.kind !== InvulnerabilityKind.ForceShield) return undefined;
    const left = this.tintTimer.getTicksLeft();
    let scale: number;
    switch (this.tintStage) {
      case 1: scale = (12 - left) * 256 / 6; break;
      case 2:
      case 8: scale = 512; break;
      case 3: scale = (left * 461 + 1020) / 20; break;
      case 4: scale = (1024 - left * 77) / 8; break;
      case 5: scale = (left * 77 + 816) / 16; break;
      case 6: scale = 51; break;
      case 7: scale = (3072 - left * 461) / 6; break;
      case 9: scale = (left + 20) * 256 / 20; break;
      default: scale = 256;
    }
    return Math.trunc(scale) / 256;
  }

  [NotifyTick.onTick](object: unknown, game: InvulnerabilityGame): void {
    this.timer.tick(game.currentTick);
    if (!this.timer.isActive() || this.kind !== InvulnerabilityKind.ForceShield) return;
    this.tintTimer.tick(game.currentTick);
    if (this.tintTimer.isActive()) return;

    // TechnoClass::UpdateIronTint (0x0070E5A0) advances these frame-based stages.
    const remaining = this.timer.getTicksLeft();
    const nextStage = this.tintStage === 5 && remaining >= 54 ? 4 : this.tintStage + 1;
    if (nextStage > 10 || (nextStage === 7 && remaining > 30)) return;
    this.tintStage = nextStage;
    const duration = nextStage === 3 ? 20 + game.generateRandomInt(-5, 5) : [0, 6, 4, 0, 8, 16, 0, 6, 4, 20, 0][nextStage];
    this.tintTimer.setActiveFor(duration, game.currentTick);
  }
}
__export_InvulnerableTrait = s;
export { __export_InvulnerableTrait as InvulnerableTrait };
