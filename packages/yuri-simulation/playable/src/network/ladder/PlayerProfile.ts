import type { PlayerRankType } from './PlayerRankType';
import type { LadderHead } from './LadderHead';

export interface RankProgress {
  rankType: PlayerRankType;
  progress: number;
  demotion?: boolean;
}

export interface PlayerProfile {
  name: string;
  displayName?: string;
  provider?: string;
  rank?: number;
  rankType: PlayerRankType;
  ladder?: LadderHead;
  wins?: number;
  losses?: number;
  draws?: number;
  points?: number;
  mmr?: number;
  provisionalMmr?: number;
  bonusPool?: number;
  placementMatchesLeft?: number;
  promotionProgress?: RankProgress;
}
