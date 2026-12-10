export type CampaignSide = 'training' | 'allied' | 'soviet';
export type CampaignDifficulty = 'easy' | 'medium' | 'hard';
export type CampaignEdition = 'ra2' | 'yuri';
export type ScenarioMovieMode = 'fullscreen' | 'radar' | 'radar-pause';

export const campaignDifficulties: readonly CampaignDifficulty[] = ['easy', 'medium', 'hard'];

export interface CampaignMission {
  /** Stable RA2WEB identifier serialized into GameOptions. */
  id: string;
  /** Filename exactly selected by the original BATTLE.INI. */
  sourceName: string;
  /** Stable logical path inside the campaign resource pack. */
  mapName: string;
  edition: CampaignEdition;
  side: CampaignSide;
  order: number;
  uiNameKey: string;
  briefingKey?: string;
  loadMessageKey: string;
  loadBriefingKey?: string;
  loadingImage: string;
}

const mission = (
  side: CampaignSide,
  order: number,
  sourceName: string,
  loadingStem: string,
  edition: CampaignEdition = 'ra2',
): CampaignMission => {
  const nameKeyStem = sourceName.slice(0, 5).toUpperCase() + (edition === 'yuri' ? 'md' : '');
  return {
    id: `${edition === 'yuri' ? 'yuri-' : ''}${side}-${String(order).padStart(2, '0')}`,
    sourceName,
    mapName: `campaign/${sourceName.toLowerCase()}`,
    edition,
    side,
    order,
    uiNameKey: `Name:${nameKeyStem}`,
    briefingKey: side === 'training' ? undefined : `Brief:${nameKeyStem}`,
    loadMessageKey: `LoadMsg:${nameKeyStem}`,
    loadBriefingKey: side === 'training' ? undefined : `LoadBrief:${nameKeyStem}`,
    loadingImage: `campaign/ui/loading/${loadingStem.toLowerCase()}.png`,
  };
};

/**
 * Canonical RA2 1.006 campaign map order.
 *
 * Both training missions and both twelve-mission campaigns are playable here.
 * BATTLE.INI's DebugOnly flag described Westwood's direct mission-picker
 * shortcuts, not the missions themselves; it must not leak into the player UI
 * or remove TRN02 from the normal training sequence.
 */
export const campaignMissions: readonly CampaignMission[] = [
  mission('training', 1, 'TRN01T.MAP', 'LS800B01'),
  mission('training', 2, 'TRN02T.MAP', 'LS800B02'),

  mission('allied', 1, 'ALL01T.MAP', 'LS800A01'),
  mission('allied', 2, 'ALL02S.MAP', 'LS800A02'),
  mission('allied', 3, 'ALL03U.MAP', 'LS800A03'),
  mission('allied', 4, 'ALL04U.MAP', 'LS800A04'),
  mission('allied', 5, 'ALL05S.MAP', 'LS800A05'),
  mission('allied', 6, 'ALL06U.MAP', 'LS800A06'),
  mission('allied', 7, 'ALL07T.MAP', 'LS800A07'),
  mission('allied', 8, 'ALL08U.MAP', 'LS800A08'),
  mission('allied', 9, 'ALL09T.MAP', 'LS800A09'),
  mission('allied', 10, 'ALL10S.MAP', 'LS800A10'),
  mission('allied', 11, 'ALL11T.MAP', 'LS800A11'),
  mission('allied', 12, 'ALL12S.MAP', 'LS800A12'),

  mission('soviet', 1, 'SOV01T.MAP', 'LS800S01'),
  mission('soviet', 2, 'SOV02T.MAP', 'LS800S02'),
  mission('soviet', 3, 'SOV03U.MAP', 'LS800S03'),
  mission('soviet', 4, 'SOV04S.MAP', 'LS800S04'),
  mission('soviet', 5, 'SOV05U.MAP', 'LS800S05'),
  mission('soviet', 6, 'SOV06T.MAP', 'LS800S06'),
  mission('soviet', 7, 'SOV07S.MAP', 'LS800S07'),
  mission('soviet', 8, 'SOV08U.MAP', 'LS800S08'),
  mission('soviet', 9, 'SOV09U.MAP', 'LS800S09'),
  mission('soviet', 10, 'SOV10T.MAP', 'LS800S10'),
  mission('soviet', 11, 'SOV11S.MAP', 'LS800S11'),
  mission('soviet', 12, 'SOV12S.MAP', 'LS800S12'),
] as const;

/** Chapter order of the two retail BATTLEMD.INI campaigns. */
export const yuriCampaignMissions: readonly CampaignMission[] = [
  mission('allied', 1, 'ALL01UMD.MAP', 'LS800A01', 'yuri'),
  mission('allied', 2, 'ALL02UMD.MAP', 'LS800A02', 'yuri'),
  mission('allied', 3, 'ALL03UMD.MAP', 'LS800A03', 'yuri'),
  mission('allied', 4, 'ALL04DMD.MAP', 'LS800A04', 'yuri'),
  mission('allied', 5, 'ALL05UMD.MAP', 'LS800A05', 'yuri'),
  mission('allied', 6, 'ALL06UMD.MAP', 'LS800A06', 'yuri'),
  mission('allied', 7, 'ALL07SMD.MAP', 'LS800A07', 'yuri'),

  mission('soviet', 1, 'SOV01UMD.MAP', 'LS800S01', 'yuri'),
  mission('soviet', 2, 'SOV02SMD.MAP', 'LS800S02', 'yuri'),
  mission('soviet', 3, 'SOV03UMD.MAP', 'LS800S03', 'yuri'),
  mission('soviet', 4, 'SOV04DMD.MAP', 'LS800S04', 'yuri'),
  mission('soviet', 5, 'SOV05UMD.MAP', 'LS800S05', 'yuri'),
  mission('soviet', 6, 'SOV06LMD.MAP', 'LS800S06', 'yuri'),
  mission('soviet', 7, 'SOV07TMD.MAP', 'LS800S07', 'yuri'),
] as const;

export function getCampaignMissions(edition: CampaignEdition): readonly CampaignMission[] {
  return edition === 'yuri' ? yuriCampaignMissions : campaignMissions;
}

const allCampaignMissions = [...campaignMissions, ...yuriCampaignMissions];

export function getCampaignMission(id: string | undefined): CampaignMission | undefined {
  return allCampaignMissions.find((candidate) => candidate.id === id);
}

export function getCampaignMissionByMapName(mapName: string): CampaignMission | undefined {
  const normalized = mapName.replace(/^campaign\//i, '').toUpperCase();
  return allCampaignMissions.find((candidate) => candidate.sourceName === normalized);
}

export function getFirstCampaignMission(side: CampaignSide, edition: CampaignEdition = 'ra2'): CampaignMission {
  const mission = getCampaignMissions(edition).find((candidate) => candidate.side === side);
  if (!mission) throw new Error(`Campaign side "${side}" has no missions`);
  return mission;
}

export function getNextCampaignMission(mission: CampaignMission): CampaignMission | undefined {
  return getCampaignMissions(mission.edition).find(
    (candidate) =>
      candidate.side === mission.side &&
      candidate.order === mission.order + 1,
  );
}
