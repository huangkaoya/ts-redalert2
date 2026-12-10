import React from 'react';
import { resolveCampaignAssetUrl } from '../../../../game/campaign/CampaignAssetResolver';
import { getCampaignMissionByMapName } from '../../../../game/campaign/CampaignMission';
import { DownloadInProgress } from '../../../component/DownloadInProgress';

export interface CampaignLoadingScreenProps {
  mapName: string;
  progress: number;
  resourcesDownloading?: boolean;
  strings: StringLookup;
  viewport: ScreenRect;
}

function text(strings: StringLookup, key: string, fallback: string): string {
  const value = strings.get(key);
  return value === key ? fallback : value;
}

export function CampaignLoadingScreen({
  mapName,
  progress,
  resourcesDownloading,
  strings,
  viewport,
}: CampaignLoadingScreenProps): React.ReactElement {
  const boundedProgress = Math.max(0, Math.min(100, progress));
  const progressWidth = Math.floor((456 * boundedProgress) / 100);
  const mission = getCampaignMissionByMapName(mapName);
  const loadMessage = text(
    strings,
    mission?.loadMessageKey ?? 'LoadMsg:TRN01',
    mission?.sourceName ?? '军事行动：基本作战训练 - 地点：最高机密',
  );
  const loadBriefing = mission?.loadBriefingKey ? text(strings, mission.loadBriefingKey, '') : '';
  const side = mission?.side ?? 'training';
  const loadingImagePath = mission?.loadingImage ?? 'campaign/ui/loading/ls800b01.png';
  return (
    <div
      className={`campaign-loading-screen ${side}`}
      data-testid="campaign-loading-screen"
      data-layout="ra2-campaign-load-800x600"
      data-side={side}
      style={{ left: viewport.x, top: viewport.y, width: viewport.width, height: viewport.height }}
    >
      <img
        className="campaign-loading-title-art"
        data-testid="campaign-loading-title-art"
        data-resource-path="campaign/ui/loading-title-large.png"
        src={resolveCampaignAssetUrl('campaign/ui/loading-title-large.png', 'image/png')}
        alt=""
      />
      <img
        className="campaign-loading-art"
        data-testid="campaign-loading-art"
        data-resource-path={loadingImagePath}
        src={resolveCampaignAssetUrl(loadingImagePath, 'image/png')}
        alt=""
      />
      <img
        className="campaign-loading-border-art"
        data-testid="campaign-loading-border-art"
        data-resource-path="campaign/ui/loading-border-large.png"
        src={resolveCampaignAssetUrl('campaign/ui/loading-border-large.png', 'image/png')}
        alt=""
      />
      <div className="campaign-loading-title" data-testid="campaign-loading-title">
        {loadMessage}
      </div>
      {loadBriefing && (
        <div className="campaign-loading-briefing" data-testid="campaign-loading-briefing">
          {loadBriefing}
        </div>
      )}
      {resourcesDownloading && (
        <div style={{ position: 'absolute', left: 172, top: 540, width: 456, textAlign: 'center', padding: 3, background: 'rgba(0, 0, 0, .7)' }}>
          <DownloadInProgress strings={strings} />
        </div>
      )}
      <div
        className="campaign-loading-progress"
        data-testid="campaign-loading-progress"
        role="progressbar"
        aria-label={text(strings, 'GUI:LoadingEx', '加载中...')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.floor(boundedProgress)}
      >
        <div className="campaign-loading-progress-fill" style={{ width: progressWidth }} />
      </div>
    </div>
  );
}
