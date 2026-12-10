import type { BattleInputIncident, BattleInputSnapshot } from './ClientIncidentReporter';

type Signal = BattleInputIncident['signal'];

export class BattleInputMonitor {
  private pending?: { key: string; startedAt: number };
  private readonly reported = new Set<string>();

  observe(snapshot: BattleInputSnapshot | undefined, now: number): Signal | undefined {
    const signal = snapshot && this.classify(snapshot);
    if (!snapshot || !signal) {
      this.pending = undefined;
      return;
    }

    const key = signal + ':' + snapshot.expectedEnabled;
    if (this.pending?.key !== key) {
      this.pending = { key, startedAt: now };
      return;
    }
    if (this.reported.has(key) || now - this.pending.startedAt < 2000) return;
    this.reported.add(key);
    return signal;
  }

  private classify(snapshot: BattleInputSnapshot): Signal | undefined {
    const { expectedEnabled, worldInteractionEnabled, controlApiConnected, pointerHandlersAttached } = snapshot;
    if ((worldInteractionEnabled !== undefined && worldInteractionEnabled !== expectedEnabled) ||
        (!expectedEnabled && (controlApiConnected === true || pointerHandlersAttached === true))) return 'gate_mismatch';
    if (expectedEnabled && (worldInteractionEnabled === undefined || controlApiConnected === false ||
        pointerHandlersAttached === false)) return 'control_binding_missing';
  }
}
