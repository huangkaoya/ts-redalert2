import React from 'react';
import type { CampaignMission } from '../../../../game/campaign/CampaignMission';

export interface CampaignBriefingFormProps {
  mission: CampaignMission;
  strings: StringLookup;
}

function text(strings: StringLookup, key: string, fallback: string): string {
  const value = strings.get(key);
  return value === key ? fallback : value;
}

export function CampaignBriefingForm({ mission, strings }: CampaignBriefingFormProps): React.ReactElement {
  const briefing = mission.briefingKey ? text(strings, mission.briefingKey, '') : '';
  return (
    <div
      className={`campaign-briefing-form ${mission.side}`}
      data-testid="campaign-briefing"
      data-campaign-id={mission.id}
      data-source-background="BKGDLG.SHP/UIBKGD.PAL"
    >
      <h2 className="campaign-briefing-heading">
        {text(strings, 'GUI:Briefing', 'Briefing')}
        <span className="campaign-briefing-mission" data-testid="campaign-briefing-mission">
          {text(strings, mission.uiNameKey, mission.sourceName)}
        </span>
      </h2>
      <div className="campaign-briefing-content" data-testid="campaign-briefing-content">
        {briefing}
      </div>
    </div>
  );
}
