export interface ReplayScreenStrings {
  get(key: string): string;
}

export interface ReplayScreenPlayer {
  color: string;
  name: string;
}

export interface ReplayScreenDetails {
  durationSeconds: number | undefined;
  engineVersion: string;
  gameId: string;
  gameTimestamp: number | undefined;
  mapName: string | undefined;
  players: ReplayScreenPlayer[] | undefined;
}
