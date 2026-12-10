import type { PlayerConnectionStatus } from './PlayerConnectionStatus';

export interface PlayerConnectionInfo {
  name: string;
  status: PlayerConnectionStatus;
  ping?: number;
  lagAllowanceMillis?: number;
}
