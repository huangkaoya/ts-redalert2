import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { HttpRequest } from '../HttpRequest';
import type { LadderHead } from './LadderHead';
import type { PlayerLadderRung } from './PlayerLadderRung';
import type { PlayerProfile } from './PlayerProfile';
import { CURRENT_SEASON, LadderType, PREV_SEASON } from './wladderConfig';
import type { WolConfigLike } from '../WolServiceTypes';
import { registerPlayerDisplayName } from '../../util/nicknameCodec';

export interface RankedPlayersCount {
  ladderType: LadderType;
  value: number;
}

export interface LadderSeason {
  name: string;
  ladders: LadderHead[];
  totalRankedPlayers: RankedPlayersCount[];
  startTime?: string;
  endTime?: string;
  topTierStartTime?: string;
  nextTopTierDemoteTime?: string;
  nextTopTierPromoteTime?: string;
  lockTime?: string;
}

export interface LadderRungSearchResult {
  totalCount: number;
  records: PlayerLadderRung[];
}

export class WLadderService {
  static CURRENT_SEASON = CURRENT_SEASON;
  static PREV_SEASON = PREV_SEASON;

  private url?: string;
  private readonly profileCache = new Map<string, { profile: PlayerProfile; expires: number }>();

  constructor(private wolConfig: WolConfigLike) {}

  setUrl(url: string | undefined): void {
    if (url !== this.url) this.profileCache.clear();
    this.url = url;
  }

  getCachedPlayerProfiles(players: string[], ladderType: LadderType = LadderType.Solo1v1, season: string = WLadderService.CURRENT_SEASON): PlayerProfile[] {
    const result: PlayerProfile[] = [];
    for (const player of players) {
      const key = JSON.stringify([ladderType, season, player]);
      const entry = this.profileCache.get(key);
      if (entry && entry.expires > Date.now()) result.push(entry.profile);
      else if (entry) this.profileCache.delete(key);
    }
    return result;
  }

  private cacheProfiles(profiles: PlayerProfile[], requestUrl: string, ladderType: LadderType, season: string): void {
    if (requestUrl !== this.url || !Array.isArray(profiles)) return;
    // This opportunistic cache only reuses responses already requested by the
    // lobby/ladder. It never changes their refresh or error behavior.
    for (const profile of profiles) {
      if (typeof profile?.name !== 'string') continue;
      this.profileCache.set(JSON.stringify([ladderType, season, profile.name]), { profile, expires: Date.now() + 60_000 });
    }
    while (this.profileCache.size > 512) this.profileCache.delete(this.profileCache.keys().next().value!);
  }

  getUrl(): string | undefined {
    return this.url;
  }

  async getSeasons(cancelToken?: CancellationToken): Promise<string[]> {
    if (!this.url) throw new Error('No ladder URL is set');
    const clientSku = this.wolConfig.getClientSku();
    return (await new HttpRequest().fetchJson(this.url + '/' + clientSku, cancelToken)) as string[];
  }

  async getSeason(season: string, locale?: string, cancelToken?: CancellationToken): Promise<LadderSeason> {
    if (!this.url) throw new Error('No ladder URL is set');
    const clientSku = this.wolConfig.getClientSku();
    return (await new HttpRequest().fetchJson(this.url + `/${clientSku}/${season}?locale=` + locale, cancelToken)) as LadderSeason;
  }

  async listSearch(
    players: string[],
    cancelToken?: CancellationToken,
    ladderType: LadderType = LadderType.Solo1v1,
    season: string = WLadderService.CURRENT_SEASON,
    locale?: string,
  ): Promise<PlayerProfile[]> {
    if (!this.url) throw new Error('No ladder URL is set');
    const requestUrl = this.url;
    const clientSku = this.wolConfig.getClientSku();
    const profiles = (await new HttpRequest().fetchJson(this.url + `/${clientSku}/${ladderType}/${season}/listsearch`, cancelToken, {
      method: 'POST',
      body: JSON.stringify({
        players,
        locale,
      }),
    })) as PlayerProfile[];
    this.cacheProfiles(profiles, requestUrl, ladderType, season);
    if (Array.isArray(profiles)) {
      for (const profile of profiles) {
        if (profile?.name && profile?.displayName) {
          registerPlayerDisplayName(profile.name, profile.displayName);
        }
      }
    }
    return profiles;
  }

  async rungSearch(
    start: number,
    count: number,
    ladderType: LadderType,
    season: string,
    ladderId: number,
    cancelToken?: CancellationToken,
  ): Promise<LadderRungSearchResult> {
    if (!this.url) throw new Error('No ladder URL is set');
    const requestUrl = this.url;
    const clientSku = this.wolConfig.getClientSku();
    const result = (await new HttpRequest().fetchJson(this.url + `/${clientSku}/${ladderType}/${season}/rungsearch`, cancelToken, {
      method: 'POST',
      body: JSON.stringify({
        ladderId,
        start,
        count,
      }),
    })) as LadderRungSearchResult;
    this.cacheProfiles(result?.records, requestUrl, ladderType, season);
    if (Array.isArray(result?.records)) {
      for (const record of result.records) {
        if (record?.name && record?.displayName) {
          registerPlayerDisplayName(record.name, record.displayName);
        }
      }
    }
    return result;
  }
}
