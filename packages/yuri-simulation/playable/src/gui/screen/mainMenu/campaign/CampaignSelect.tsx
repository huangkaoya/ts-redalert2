import React, { useState } from 'react';
import {
  campaignDifficulties,
  type CampaignDifficulty,
  type CampaignEdition,
  type CampaignSide,
} from '../../../../game/campaign/CampaignMission';
import { resolveCampaignAssetUrl } from '../../../../game/campaign/CampaignAssetResolver';
import type { MainMenuStrings } from '../MainMenuScreenTypes';
import { CampaignCinemaModeControl, type CampaignCinemaModeChoice } from './CampaignCinemaModeControl';

export interface CampaignSelectProps {
  initialDifficulty: CampaignDifficulty;
  onDifficultyChange(difficulty: CampaignDifficulty): void;
  onStartSide(side: CampaignSide, difficulty: CampaignDifficulty): Promise<void>;
  strings: MainMenuStrings;
  edition?: CampaignEdition;
  cinemaModeChoice?: CampaignCinemaModeChoice;
}

function text(strings: MainMenuStrings, key: string, fallback: string): string {
  const value = strings.get(key);
  return value === key ? fallback : value;
}

const sideLabels: Record<CampaignSide, readonly [string, string]> = {
  allied: ['GUI:AlliedCampaign', '盟军战役'],
  training: ['GUI:TutorialCampaign', '新兵训练营'],
  soviet: ['GUI:SovietCampaign', '苏军战役'],
};

const difficultyLabels: Record<CampaignDifficulty, readonly [string, string]> = {
  easy: ['TXT_EASY', '简单'],
  medium: ['TXT_MEDIUM', '中等'],
  hard: ['TXT_HARD', '困难'],
};

export function CampaignSelect({
  initialDifficulty,
  onDifficultyChange,
  onStartSide,
  strings,
  edition = 'ra2',
  cinemaModeChoice,
}: CampaignSelectProps): React.ReactElement {
  const [difficulty, setDifficulty] = useState(initialDifficulty);
  const [startingSide, setStartingSide] = useState<CampaignSide>();
  const sides: readonly CampaignSide[] = edition === 'yuri' ? ['allied', 'soviet'] : ['allied', 'training', 'soviet'];

  const startSide = async (side: CampaignSide): Promise<void> => {
    if (startingSide) return;
    setStartingSide(side);
    try {
      await onStartSide(side, difficulty);
    } finally {
      setStartingSide(undefined);
    }
  };

  return (
    <div
      className={`campaign-select ${edition}`}
      data-testid="campaign-select"
      data-layout={edition === 'yuri' ? 'yuri-shell-800x600' : 'ra2-shell-800x600'}
      data-source-background={edition === 'yuri' ? 'RA2MD.MIX/ntrlmd.mix/FSBKGDLG.SHP' : 'RA2.MIX/neutral.mix/FSBKGDLG.SHP'}
    >
      <img
        className="campaign-select-background"
        data-testid="campaign-select-background"
        data-resource-path="campaign/ui/campaign-select-background.png"
        src={resolveCampaignAssetUrl('campaign/ui/campaign-select-background.png', 'image/png')}
        alt=""
        draggable={false}
      />
      <div className="campaign-choice-list" role="list" aria-label={text(strings, 'GUI:Campaign', '战役')}>
        {sides.map((side) => (
          <button
            key={side}
            className={`campaign-choice ${side}`}
            type="button"
            disabled={Boolean(startingSide)}
            aria-label={text(strings, ...sideLabels[side])}
            data-testid={`campaign-choice-${side}`}
            data-source-shp={side === 'allied' ? 'FSALG.SHP' : side === 'training' ? 'FSBCLG.SHP' : 'FSSLG.SHP'}
            onClick={() => void startSide(side)}
          >
            <span className="campaign-choice-art" aria-hidden="true" />
          </button>
        ))}
      </div>
      {edition === 'yuri' && <>
        <span className="campaign-yuri-caption allied" aria-hidden="true">{text(strings, 'STT:AlliedCampaignIcon', '盟军战役')}</span>
        <span className="campaign-yuri-caption soviet" aria-hidden="true">{text(strings, 'STT:SovietCampaignIcon', '苏军战役')}</span>
      </>}
      <div className="campaign-difficulty" data-testid="campaign-difficulty">
        <span>{text(strings, 'GUI:Difficulty', '难度')}</span>
        <strong data-testid="campaign-difficulty-label">{text(strings, ...difficultyLabels[difficulty])}</strong>
        <div className={`campaign-difficulty-track ${difficulty}`} aria-hidden="true"><i /></div>
        <input
          type="range"
          min={0}
          max={2}
          step={1}
          value={campaignDifficulties.indexOf(difficulty)}
          disabled={Boolean(startingSide)}
          aria-label={text(strings, 'GUI:Difficulty', '难度')}
          data-testid="campaign-difficulty-input"
          onChange={(event) => {
            const selected = campaignDifficulties[Number(event.currentTarget.value)] ?? 'easy';
            setDifficulty(selected);
            onDifficultyChange(selected);
          }}
        />
      </div>
      {cinemaModeChoice && (
        <CampaignCinemaModeControl strings={strings} disabled={Boolean(startingSide)} {...cinemaModeChoice} />
      )}
    </div>
  );
}
