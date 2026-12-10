export interface GameResClientInfo {
  accountName: string;
  avgFps: number;
  avgRtt: number;
  clientVers: string;
  finished: boolean;
  gameSku: number;
  outOfSync: boolean;
  pingsRecv: number;
  pingsSent: number;
  quit: boolean;
  suddenDisconnect: boolean;
}
