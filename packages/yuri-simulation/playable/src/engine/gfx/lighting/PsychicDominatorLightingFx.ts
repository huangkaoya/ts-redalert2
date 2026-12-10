import { MapLighting } from '../../../data/map/MapLighting';
import { LightingFx, LightingFxPriority, type LightingFxUpdate } from './LightingFx';

/** The Dominator changes the palette immediately and steps the ambient in simulation time. */
export class PsychicDominatorLightingFx extends LightingFx {
  private baseLighting?: MapLighting;
  private fadeTick?: number;
  private fadeFrom?: number;

  constructor(
    private readonly getCurrentTick: () => number,
    private readonly launchTick: number,
    private readonly profile: MapLighting,
    private readonly interval: number,
    private readonly ambientStep: number,
  ) {
    super();
    this.priority = LightingFxPriority.Dominator;
  }

  fadeAt(tick: number): void { this.fadeTick = tick; }

  update(): LightingFxUpdate {
    const firstUpdate = !this.baseLighting;
    this.baseLighting ??= new MapLighting().copy(this.mapLighting);
    const base = this.baseLighting;
    const tick = this.getCurrentTick();
    const phase = this.fadeTick === undefined ? this.profile : base;
    const previousAmbient = this.mapLighting.ambient;
    const tintChanged = this.mapLighting.forceTint !== phase.forceTint;
    const from = this.fadeTick === undefined
      ? base.ambient
      : (this.fadeFrom ??= this.advance(base.ambient, this.profile.ambient, this.fadeTick - this.launchTick));
    this.mapLighting.copy(phase);
    this.mapLighting.ambient = this.advance(from, phase.ambient, tick - (this.fadeTick ?? this.launchTick));
    return {
      updated: firstUpdate || tintChanged || previousAmbient !== this.mapLighting.ambient,
      done: this.fadeTick !== undefined && this.mapLighting.ambient === base.ambient,
    };
  }

  private advance(from: number, to: number, ticks: number): number {
    if (this.ambientStep <= 0) return to;
    const maximumChange = Math.floor(Math.max(0, ticks) / this.interval) * this.ambientStep;
    const difference = to - from;
    return Math.abs(difference) <= maximumChange ? to : from + Math.sign(difference) * maximumChange;
  }
}
