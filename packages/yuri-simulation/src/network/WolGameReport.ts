import * as Base64Module from '../util/Base64';
import type { PlayerRankType } from './ladder/PlayerRankType';

const Base64: {
  decode(value: string): string;
} = Base64Module.Base64;

export enum WolGameReportResult {
  Win = 0,
  Loss = 1,
  Draw = 2,
}

export interface WolGameReportPlayer {
  mmr?: WolGameReportValueGain;
  name: string;
  points?: WolGameReportValueGain;
  rankType?: PlayerRankType;
  resultType?: WolGameReportResult;
}

export interface WolGameReportValueGain {
  gain: number;
  value: number;
}

export class WolGameReport {
  gameId: string;
  players: WolGameReportPlayer[];
  duration: number;

  constructor(encodedReport: string) {
    const report = JSON.parse(Base64.decode(encodedReport)) as {
      gameId: string;
      players: WolGameReportPlayer[];
      duration: number;
    };
    this.gameId = report.gameId;
    this.players = report.players;
    this.duration = report.duration;
  }
}
