export enum StorageKey {
  GameRes = '_ts_yuri_r_gameRes', Options = '_ts_yuri_r_opts_v3', Mixer = '_ts_yuri_r_mixer_v3', MusicOpts = '_ts_yuri_r_opts_music', LastGpuTier = '_ts_yuri_r_last_gpu', LastSeenPatch = '_ts_yuri_r_last_patch', LastMap = '_ts_yuri_r_lastMap', LastMode = '_ts_yuri_r_lastMode', LastSortMap = '_ts_yuri_r_lastSortMap', LastPlayerCountry = '_ts_yuri_r_lastCountry', LastPlayerColor = '_ts_yuri_r_lastColor', LastPlayerStartPos = '_ts_yuri_r_lastStartPos', LastPlayerTeam = '_ts_yuri_r_lastTeam', LastQueueRanked = '_ts_yuri_r_lastRanked', LastQueueType = '_ts_yuri_r_lastQueueType', LastBots = '_ts_yuri_r_lastBots', PreferredGameOpts = '_ts_yuri_r_hostOpts', LastConnection = '_ts_yuri_r_lastCon', PreferredServerRegion = '_ts_yuri_r_region', TauntsEnabled = '_ts_yuri_r_taunts', DonateBoxState = '_ts_yuri_r_donateBoxState', PartyNoInvites = '_ts_yuri_r_partyNoInvites',
  SkirmishLocalPreferences = '_ts_yuri_r_yuriSkirmish',
}

let __export_LocalPrefs: typeof r;
class r {
  storage: Storage | undefined;
  constructor(storage: Storage | undefined) { this.storage = storage; }
  getItem(key: string): string | undefined {
    try { return this.storage?.getItem(key) ?? void 0; }
    catch (error) { return void console.warn(`Unable to read key ${key} from localStorage.`, error); }
  }
  setItem(key: string, value: string): boolean {
    try { return (this.storage?.setItem(key, value), !0); }
    catch (error) { return (console.warn(`Unable to write key ${key} to localStorage.`, error), !1); }
  }
  removeItem(key: string): void {
    try { this.storage?.removeItem(key); }
    catch (error) { console.warn(`Unable to remove key ${key} from localStorage.`, error); }
  }
  listItems(): string[] { return this.storage ? Object.keys(this.storage) : []; }
}
__export_LocalPrefs = r;
export { __export_LocalPrefs as LocalPrefs };
