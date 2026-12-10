import type { VxlFile } from '../data/VxlFile';
import { getGeometryCacheBodyDiagnostic, type GeometryCacheBodyDiagnostic } from './GeometryCacheBodyDiagnostic';
import { getVxlCacheDiagnostic } from './VxlCacheDiagnostic';

type ReadPath = 'eager' | 'visible';
type Stage = 'waiting' | 'generate' | 'publish';
type Result = 'pending' | 'succeeded' | 'failed' | 'cancelled';
type BattleStatus = 'outside-battle' | 'loading' | 'entered' | 'left-before-entry';
type Event = 'required' | Exclude<Result, 'pending'> | 'battle-entered' | 'battle-left-before-entry';

export interface ToyGeometryRecoveryDiagnostic {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly event: Event;
  readonly stage: Stage;
  readonly readPath: ReadPath;
  readonly rebuildOutcome: Result;
  readonly battleStatus: BattleStatus;
  readonly elapsedMs: number;
  readonly model?: string;
  readonly sourceArchive?: string;
  readonly cacheFormat?: string;
  readonly body?: Readonly<GeometryCacheBodyDiagnostic>;
  readonly errorName?: string;
}

export interface ToyGeometryRecoveryAttempt {
  beginPublish(): void;
  complete(): void;
  fail(error: unknown, cancelled?: boolean): void;
}

interface Recovery {
  pendingFile?: VxlFile;
  id: string;
  readPath: ReadPath;
  startedAt: number;
  stage: Stage;
  result: Result;
  battle: BattleStatus;
  model?: string;
  sourceArchive?: string;
  cacheFormat?: string;
  body?: Readonly<GeometryCacheBodyDiagnostic>;
}

const recoveryLimit = 4;

function errorName(error: unknown): string | undefined {
  if (!(error instanceof Error || error instanceof DOMException)) return undefined;
  return /^(?:[A-Za-z]{1,48}Error|Error)$/.test(error.name) ? error.name : 'Error';
}

/** Only automatically recovered models create records. The cap covers the whole Toy GUI lifetime. */
export class ToyGeometryRecovery {
  private pending = new WeakMap<VxlFile, Partial<Record<ReadPath, Recovery>>>();
  private battle?: { status: 'loading' | 'entered'; recoveries: Recovery[] };
  private count = 0;

  constructor(private readonly report: (diagnostic: ToyGeometryRecoveryDiagnostic, error?: unknown) => void) {}

  beginBattle(): void {
    this.leaveBattle();
    this.battle = { status: 'loading', recoveries: [] };
  }

  enterBattle(): void {
    if (this.battle?.status !== 'loading') return;
    this.battle.status = 'entered';
    for (const recovery of this.battle.recoveries) {
      recovery.battle = 'entered';
      this.emit(recovery, 'battle-entered');
    }
    this.battle.recoveries.length = 0;
  }

  leaveBattle(): void {
    const battle = this.battle;
    this.battle = undefined;
    if (battle?.status !== 'loading') return;
    for (const recovery of battle.recoveries) {
      recovery.battle = 'left-before-entry';
      if (recovery.stage === 'waiting' && recovery.result === 'pending') {
        this.removePending(recovery);
        recovery.result = 'cancelled';
        this.emit(recovery, recovery.result);
      }
      this.emit(recovery, 'battle-left-before-entry');
    }
  }

  noteRequired(file: VxlFile, error: unknown, readPath: ReadPath): void {
    if (this.count >= recoveryLimit || this.pending.get(file)?.[readPath]) return;
    try {
      const bytes = crypto.getRandomValues(new Uint8Array(12));
      const id = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      const diagnostic = getVxlCacheDiagnostic(error);
      const recovery: Recovery = {
        pendingFile: file, id, readPath, startedAt: performance.now(), stage: 'waiting', result: 'pending',
        battle: this.battle?.status ?? 'outside-battle',
        model: diagnostic?.vxlFileName, sourceArchive: diagnostic?.sourceArchive, cacheFormat: diagnostic?.cacheFormat,
        body: getGeometryCacheBodyDiagnostic(error),
      };
      const forFile = this.pending.get(file) ?? {};
      forFile[readPath] = recovery;
      this.pending.set(file, forFile);
      if (this.battle?.status === 'loading') this.battle.recoveries.push(recovery);
      this.count++;
      this.emit(recovery, 'required', error);
    } catch { /* Diagnostics cannot change cache recovery. */ }
  }

  begin(file: VxlFile, readPath: ReadPath): ToyGeometryRecoveryAttempt | undefined {
    const recovery = this.pending.get(file)?.[readPath];
    if (!recovery) return;
    this.removePending(recovery);
    recovery.stage = 'generate';
    const finish = (result: Exclude<Result, 'pending'>, error?: unknown): void => {
      if (recovery.result !== 'pending') return;
      recovery.result = result;
      this.emit(recovery, result, error);
    };
    return {
      beginPublish: () => { recovery.stage = 'publish'; },
      complete: () => finish('succeeded'),
      fail: (error, cancelled) => finish(cancelled ? 'cancelled' : 'failed', error),
    };
  }

  private removePending(recovery: Recovery): void {
    const forFile = recovery.pendingFile ? this.pending.get(recovery.pendingFile) : undefined;
    if (forFile?.[recovery.readPath] === recovery) delete forFile[recovery.readPath];
    recovery.pendingFile = undefined;
  }

  private emit(recovery: Recovery, event: Event, error?: unknown): void {
    try {
      const { id, model, sourceArchive, cacheFormat, body, stage, readPath, result, battle, startedAt } = recovery;
      this.report({ schemaVersion: 1, id, event, stage, readPath, rebuildOutcome: result, battleStatus: battle,
        elapsedMs: Math.max(0, Math.round(performance.now() - startedAt)), model, sourceArchive, cacheFormat, body,
        errorName: errorName(error) }, error);
    } catch { /* Reporting is observational. */ }
  }
}
