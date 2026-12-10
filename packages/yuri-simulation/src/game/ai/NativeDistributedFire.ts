export interface NativeDistributedCandidate<Target> {
  target: Target;
  score: number;
}

/** TechnoClass's ordered scan candidates and FireAt history. */
export class NativeDistributedFire<Target> {
  constructor(readonly candidates: NativeDistributedCandidate<Target>[] = [], readonly history: Target[] = []) {}

  beginScan(): void {
    this.candidates.length = 0;
  }

  offer(target: Target, score: number): void {
    this.candidates.push({ target, score });
  }

  remember(target: Target): void {
    this.history.push(target);
  }

  /** 0x00709550. Undefined means no assignment and null means a null assignment. */
  select(): NativeDistributedCandidate<Target> | null | undefined {
    if (!this.candidates.length) {
      this.history.length = 0;
      return undefined;
    }
    const active = new Set(this.candidates.map(entry => entry.target));
    let retained = 0;
    for (const target of this.history) if (active.has(target)) this.history[retained++] = target;
    this.history.length = retained;
    const visited = new Set(this.history);
    const unused = this.candidates.some(entry => !visited.has(entry.target));
    if (!unused) this.history.length = 0;
    let best: NativeDistributedCandidate<Target> | null = null;
    for (const entry of this.candidates) {
      if ((!unused || !visited.has(entry.target)) && entry.score > (best?.score ?? 0)) best = entry;
    }
    return best;
  }

  /** 0x00707BCE removes the first occurrence from each native vector. */
  expire(target: Target): void {
    const candidate = this.candidates.findIndex(entry => entry.target === target);
    if (candidate !== -1) this.candidates.splice(candidate, 1);
    const fired = this.history.indexOf(target);
    if (fired !== -1) this.history.splice(fired, 1);
  }
}
