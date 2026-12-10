import { CancellationTokenSource, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { PlayerRankType } from '../../../../network/ladder/PlayerRankType';

export interface LoadingScreenRankPlayer {
  name: string;
  isAi?: boolean;
  rankType?: PlayerRankType;
}

interface LoadingRankProfile {
  name: string;
  rankType?: PlayerRankType;
}

export interface LoadingScreenRankService {
  getUrl(): string | undefined;
  getCachedPlayerProfiles?(players: string[]): LoadingRankProfile[];
  listSearch(players: string[], cancellation?: CancellationToken): Promise<LoadingRankProfile[]>;
}

function validRank(value: unknown): value is PlayerRankType {
  return typeof value === 'number' && Number.isInteger(value) && value >= PlayerRankType.None && value <= PlayerRankType.CommanderInChief;
}

/** Optional decoration: no network promise is returned to the game loader. */
export class LoadingScreenRanks {
  private ranks = new Map<string, PlayerRankType>();
  private generation = 0;
  private cancellation?: CancellationTokenSource;
  private timeout?: ReturnType<typeof setTimeout>;
  private onUpdate?: () => void;

  constructor(private readonly service?: LoadingScreenRankService) {}

  start(players: readonly LoadingScreenRankPlayer[], onUpdate: () => void, query = true): void {
    this.dispose();
    this.ranks.clear();
    this.onUpdate = onUpdate;
    const names = [...new Set(players.filter(player => !player.isAi && player.name).map(player => player.name))];
    const eligible = new Set(names);
    for (const player of players) if (!player.isAi && validRank(player.rankType)) this.ranks.set(player.name, player.rankType);
    let url: string | undefined;
    try {
      url = this.service?.getUrl();
      if (url) this.remember(this.service?.getCachedPlayerProfiles?.(names), eligible);
    } catch { /* An optional profile cache cannot fail loading. */ }
    if (!query || !url || !names.length || !this.service) return;
    const generation = this.generation;
    const cancellation = this.cancellation = new CancellationTokenSource();
    this.timeout = setTimeout(() => {
      if (this.generation === generation) {
        this.generation++;
        try { cancellation.cancel(); } catch { /* Optional request cleanup. */ }
        this.onUpdate = undefined;
      }
    }, 3000);
    // Starting a request may throw synchronously in a connector/mock. Deferring
    // even that invocation keeps start() and resource loading independent.
    void Promise.resolve().then(() => {
      if (generation !== this.generation) return undefined;
      return this.service!.listSearch(names, cancellation.token);
    }).then(profiles => {
      if (generation !== this.generation || cancellation.token.isCancelled() || this.service?.getUrl() !== url) return;
      if (this.remember(profiles, eligible)) this.onUpdate?.();
    }).catch(() => {
      // Offline, timeout, malformed profile and server rejection all mean that
      // this optional decoration stays absent. Never reject the loading chain.
    }).finally(() => {
      if (generation === this.generation) {
        clearTimeout(this.timeout);
        this.timeout = undefined;
      }
    });
  }

  getRankType(player: LoadingScreenRankPlayer): PlayerRankType | undefined {
    if (player.isAi) return undefined;
    return this.ranks.get(player.name) ?? (validRank(player.rankType) ? player.rankType : undefined);
  }

  getInfo(player: LoadingScreenRankPlayer): { rankType?: PlayerRankType } {
    const rankType = this.getRankType(player);
    return rankType === undefined ? {} : { rankType };
  }

  private remember(profiles: LoadingRankProfile[] | undefined, eligible: ReadonlySet<string>): boolean {
    let changed = false;
    if (!Array.isArray(profiles)) return false;
    for (const profile of profiles) {
      if (!profile || !eligible.has(profile.name) || !validRank(profile.rankType)) continue;
      if (this.ranks.get(profile.name) !== profile.rankType) { this.ranks.set(profile.name, profile.rankType); changed = true; }
    }
    return changed;
  }

  dispose(): void {
    this.generation++;
    this.onUpdate = undefined;
    clearTimeout(this.timeout);
    this.timeout = undefined;
    try { this.cancellation?.cancel(); } catch { /* Optional request cleanup. */ }
    this.cancellation = undefined;
  }
}
