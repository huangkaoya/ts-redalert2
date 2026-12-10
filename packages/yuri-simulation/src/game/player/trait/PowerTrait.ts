import { PowerLowEvent } from '../../event/PowerLowEvent';
import { PowerRestoreEvent } from '../../event/PowerRestoreEvent';
import { PowerChangeEvent } from '../../event/PowerChangeEvent';
import { NotifyPower } from '../../trait/interface/NotifyPower';
import { divideChoppedIntegers, fnv32a, multiplyChopped } from '../../../util/math';

export type PowerUpdateOperation = 'add' | 'update' | 'remove';
export type PowerObject = {
  rules: { power?: number; extraPower?: number };
  healthTrait: { health: number; hitPoints?: number; maxHitPoints?: number };
  transportTrait?: { units: unknown[] };
  /** YR Floating Disc drain: building still tracked but contributes 0 power. */
  drainPowerVictimTrait?: { isDrained(): boolean };
};
export type PowerNotification<Player, Runtime> = { [key: symbol]: ((player: Player, game: Runtime) => void) | undefined };
export type PowerRuntime<Player> = {
  traits: { filter(filter: unknown): PowerNotification<Player, PowerRuntime<Player>>[] };
  events: { dispatch(event: unknown): unknown };
};

export enum PowerLevel {
  Low,
  Normal,
}

export interface LowPowerTrait {
  isLowPower(): boolean;
  hasFullPower?(): boolean;
}

let __export_PowerTrait: typeof l;
class l<Player = unknown, ObjectWithPower extends PowerObject = PowerObject> {
  player: Player | undefined;
  private ratedOutput = 0;
  drain = 0;
  level = PowerLevel.Normal;
  blackoutFrames = 0;
  readonly powerByObject = new Map<ObjectWithPower, number>();
  private readonly drainedPowerPlants = new Set<ObjectWithPower>();

  constructor(player: Player) {
    this.player = player;
  }
  isLowPower(): boolean {
    return this.level === PowerLevel.Low;
  }
  get power(): number {
    // Assess_Power zeros House output during a timed outage or when a
    // positive-output plant is being drained, leaving consumption intact.
    return this.blackoutFrames || this.drainedPowerPlants.size ? 0 : this.ratedOutput;
  }
  set power(output: number) {
    this.ratedOutput = output;
  }
  hasFullPower(): boolean {
    return this.power >= this.drain;
  }
  getEffectivePower(): { power: number; drain: number } {
    return { power: this.power, drain: this.drain };
  }
  setBlackoutFor(frames: number, game: PowerRuntime<Player>): void {
    const previousOutput = this.power;
    this.blackoutFrames = Math.max(0, frames);
    this.updateLevel(game);
    if (this.power !== previousOutput) this.notifyPowerChange(game);
  }
  updateBlackout(game: PowerRuntime<Player>): void {
    if (this.blackoutFrames > 1) this.blackoutFrames--;
    else if (this.blackoutFrames > 0) this.setBlackoutFor(0, game);
  }
  getBlackoutDuration(): number {
    return this.blackoutFrames;
  }
  updateFrom(object: ObjectWithPower, operation: PowerUpdateOperation, game: PowerRuntime<Player>): void {
    const ratedPower = object.rules.power ?? 0;
    if (!ratedPower && !object.rules.extraPower) return;

    if (ratedPower < 0 && operation !== 'update') this.drain += operation === 'add' ? -ratedPower : ratedPower;
    if (ratedPower > 0 || object.rules.extraPower) {
      const previous = operation === 'add' ? 0 : this.powerByObject.get(object);
      if (previous === undefined) throw new Error('Cannot update power before add.');
      let output = 0;
      if (operation === 'remove') {
        this.powerByObject.delete(object);
        this.drainedPowerPlants.delete(object);
      } else {
        const passengerPower = (object.rules.extraPower ?? 0) * (object.transportTrait?.units.length ?? 0);
        const { hitPoints, maxHitPoints, health } = object.healthTrait;
        const healthRatio = maxHitPoints && hitPoints !== undefined
          ? divideChoppedIntegers(hitPoints, maxHitPoints) : health / 100;
        // GetPowerOutput at 0x0044E85F truncates after scaling by the live HP ratio.
        output = Math.trunc(multiplyChopped(Math.max(0, ratedPower) + passengerPower, healthRatio));
        if (output > 0 && object.drainPowerVictimTrait?.isDrained()) this.drainedPowerPlants.add(object);
        else this.drainedPowerPlants.delete(object);
        this.powerByObject.set(object, output);
      }
      this.ratedOutput += output - previous;
    }
    this.updateLevel(game);
    this.notifyPowerChange(game);
  }
  private notifyPowerChange(game: PowerRuntime<Player>): void {
    for (const observer of game.traits.filter(NotifyPower)) observer[NotifyPower.onPowerChange]?.(this.player!, game);
    const { power, drain } = this.getEffectivePower();
    game.events.dispatch(new PowerChangeEvent(this.player, power, drain));
  }
  updateLevel(game: PowerRuntime<Player>): void {
    const nextLevel = this.hasFullPower() ? PowerLevel.Normal : PowerLevel.Low;
    if (this.level === nextLevel) return;
    this.level = nextLevel;
    const low = nextLevel === PowerLevel.Low;
    const notification = low ? NotifyPower.onPowerLow : NotifyPower.onPowerRestore;
    for (const observer of game.traits.filter(NotifyPower)) observer[notification]?.(this.player!, game);
    game.events.dispatch(low ? new PowerLowEvent(this.player) : new PowerRestoreEvent(this.player));
  }
  getHash(): number {
    return this.blackoutFrames || this.drainedPowerPlants.size
      ? fnv32a([this.ratedOutput, this.drain, this.blackoutFrames, this.drainedPowerPlants.size])
      : fnv32a([this.ratedOutput, this.drain]);
  }
  debugGetState(): { power: number; drain: number } {
    return this.getEffectivePower();
  }
  dispose(): void {
    this.player = undefined;
    this.powerByObject.clear();
    this.drainedPowerPlants.clear();
  }
}
__export_PowerTrait = l;
export type PowerTrait<Player = unknown, ObjectWithPower extends PowerObject = PowerObject> = l<Player, ObjectWithPower>;
export { __export_PowerTrait as PowerTrait };
