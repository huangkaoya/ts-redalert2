import React, { useState } from 'react';
import {
  campaignMissions,
  type CampaignDifficulty,
  type CampaignMission,
  type CampaignSide,
} from '../../../../game/campaign/CampaignMission';
import type { MainMenuStrings } from '../MainMenuScreenTypes';
import { CampaignCinemaModeControl, type CampaignCinemaModeChoice } from './CampaignCinemaModeControl';

export interface CampaignMissionListProps {
  initialDifficulty: CampaignDifficulty;
  onDifficultyChange(difficulty: CampaignDifficulty): void;
  onStartMission(mission: CampaignMission, difficulty: CampaignDifficulty): Promise<void>;
  strings: MainMenuStrings;
  missions?: readonly CampaignMission[];
  cinemaModeChoice?: CampaignCinemaModeChoice;
}

const sides: readonly CampaignSide[] = ['training', 'allied', 'soviet'];
const sideFallbacks: Record<CampaignSide, string> = {
  training: '训练战役',
  allied: '盟军战役',
  soviet: '苏军战役',
};

function text(strings: MainMenuStrings, key: string, fallback: string): string {
  const value = strings.get(key);
  return value === key ? fallback : value;
}

export function CampaignMissionList({
  initialDifficulty,
  onDifficultyChange,
  onStartMission,
  strings,
  missions = campaignMissions,
  cinemaModeChoice,
}: CampaignMissionListProps): React.ReactElement {
  const [difficulty, setDifficulty] = useState(initialDifficulty);
  const [startingId, setStartingId] = useState<string>();

  const start = async (mission: CampaignMission): Promise<void> => {
    if (startingId) return;
    setStartingId(mission.id);
    try {
      await onStartMission(mission, difficulty);
    } finally {
      setStartingId(undefined);
    }
  };

  return (
    <div className="campaign-mission-index" data-testid="campaign-mission-index" data-purpose="ra2web-campaign-qa-index">
      <header>
        <strong>{text(strings, 'GUI:CampaignMissionList', '全部战役关卡')}</strong>
        {cinemaModeChoice
          ? <CampaignCinemaModeControl strings={strings} disabled={Boolean(startingId)} {...cinemaModeChoice} />
          : <span>{text(strings, 'GUI:CampaignMissionListHint', 'RA2WEB 关卡检查入口')}</span>}
        <label>
          {text(strings, 'GUI:Difficulty', '难度')}
          <select
            value={difficulty}
            disabled={Boolean(startingId)}
            data-testid="campaign-mission-index-difficulty"
            onChange={(event) => {
              const selected = event.currentTarget.value as CampaignDifficulty;
              setDifficulty(selected);
              onDifficultyChange(selected);
            }}
          >
            <option value="easy">{text(strings, 'TXT_EASY', '简单')}</option>
            <option value="medium">{text(strings, 'TXT_MEDIUM', '中等')}</option>
            <option value="hard">{text(strings, 'TXT_HARD', '困难')}</option>
          </select>
        </label>
      </header>
      <div className="campaign-mission-index-columns">
        {sides.filter((side) => missions.some((mission) => mission.side === side)).map((side) => (
          <section className={side} key={side}>
            <h2>{sideFallbacks[side]}</h2>
            {missions.filter((mission) => mission.side === side).map((mission) => (
              <button
                key={mission.id}
                type="button"
                disabled={Boolean(startingId)}
                data-testid={`campaign-mission-${mission.id}`}
                onClick={() => void start(mission)}
              >
                <span>{String(mission.order).padStart(2, '0')}</span>
                <strong>{text(strings, mission.uiNameKey, mission.sourceName)}</strong>
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
