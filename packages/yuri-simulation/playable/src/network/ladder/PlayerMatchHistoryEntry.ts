import type { WolGameReportResult } from '../WolGameReport';

export interface PlayerMatchHistoryEntry {
  gameId: string;
  timestamp: number | string;
  duration?: number;
  opponent?: string;
  result?: WolGameReportResult;
  points?: {
    value: number;
    gain: number;
  };
}
