import React from 'react';
import type { MainMenuStrings } from '../MainMenuScreenTypes';
import { DownloadInProgress } from '../../../component/DownloadInProgress';
import { CampaignCinemaModeControl, type CampaignCinemaModeChoice } from './CampaignCinemaModeControl';

export type CampaignResourceGateState = 'checking' | 'prompt' | 'downloading' | 'error';

export interface CampaignResourceGateProps {
  state: CampaignResourceGateState;
  strings: MainMenuStrings;
  /** Total pack bytes from the verified campaign manifest. */
  manifestSize?: number;
  /** Download completion percentage in the inclusive range 0..100. */
  progress?: number;
  downloading?: boolean;
  errorMessage?: string;
  cinemaModeChoice?: CampaignCinemaModeChoice;
  onInstall(): void | Promise<void>;
  onCancel(): void | Promise<void>;
  onRetry(): void | Promise<void>;
  onBack(): void | Promise<void>;
}

function text(strings: MainMenuStrings, key: string, fallback: string, ...args: unknown[]): string {
  const value = strings.get(key, ...args);
  return value === key ? fallback : value;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mib = bytes / (1024 * 1024);
  return mib >= 10 ? `${Math.round(mib)} MiB` : `${mib.toFixed(1)} MiB`;
}

function action(handler: () => void | Promise<void>): () => void {
  return () => void handler();
}

export function CampaignResourceGate({
  state,
  strings,
  manifestSize,
  progress = 0,
  downloading = false,
  errorMessage,
  cinemaModeChoice,
  onInstall,
  onCancel,
  onRetry,
  onBack,
}: CampaignResourceGateProps): React.ReactElement {
  const boundedProgress = Math.max(0, Math.min(100, progress));
  const size = manifestSize === undefined ? '' : formatBytes(manifestSize);
  const sizeLabel = size
    ? text(strings, 'GUI:CampaignResourceSize', `下载大小：约 ${size}`, size)
    : '';

  return (
    <section
      className={`campaign-resource-gate ${state}`}
      data-testid="campaign-resource-gate"
      data-state={state}
      aria-labelledby="campaign-resource-title"
    >
      <div className="campaign-resource-gate-panel" data-testid={`campaign-resource-${state}`}>
        <div className="campaign-resource-emblem" aria-hidden="true">★</div>
        <h2 id="campaign-resource-title">
          {text(strings, 'GUI:CampaignResourceTitle', '战役资源')}
        </h2>

        {state === 'checking' && (
          <>
            <p role="status" aria-live="polite">
              {text(strings, 'GUI:CampaignResourceChecking', '正在检查战役资源...')}
            </p>
            <progress className="campaign-resource-progress indeterminate" data-testid="campaign-resource-progress" />
          </>
        )}

        {state === 'prompt' && (
          <>
            <p>{cinemaModeChoice
              ? text(strings, 'GUI:YuriCampaignResourcePrompt', '战役地图和界面资源会单独安装。沉浸模式会按需加载影片。')
              : text(strings, 'GUI:CampaignResourcePrompt', '战役使用独立资源包。安装后即可游玩训练、盟军和苏军战役。')}
            </p>
            {sizeLabel && <p className="campaign-resource-size" data-testid="campaign-resource-size">{sizeLabel}</p>}
            {cinemaModeChoice && <CampaignCinemaModeControl strings={strings} {...cinemaModeChoice} />}
            <div className="campaign-resource-actions">
              <button type="button" data-testid="campaign-resource-install" onClick={action(onInstall)}>
                {text(strings, 'GUI:CampaignResourceInstall', '安装战役资源')}
              </button>
              <button type="button" data-testid="campaign-resource-back" onClick={action(onBack)}>
                {text(strings, 'GUI:Back', '返回')}
              </button>
            </div>
          </>
        )}

        {state === 'downloading' && (
          <>
            {downloading ? <DownloadInProgress strings={strings} /> : (
              <p role="status">{text(strings, 'GUI:CampaignResourceChecking', '正在检查战役资源...')}</p>
            )}
            {sizeLabel && <p className="campaign-resource-size" data-testid="campaign-resource-size">{sizeLabel}</p>}
            <progress
              className="campaign-resource-progress"
              data-testid="campaign-resource-progress"
              max={100}
              value={boundedProgress}
              aria-label={downloading
                ? text(strings, 'GUI:CampaignResourceDownloading', '正在下载战役资源...')
                : text(strings, 'GUI:CampaignResourceChecking', '正在检查战役资源...')}
            />
            <strong className="campaign-resource-percent" data-testid="campaign-resource-percent">
              {Math.floor(boundedProgress)}%
            </strong>
            <div className="campaign-resource-actions">
              <button type="button" data-testid="campaign-resource-cancel" onClick={action(onCancel)}>
                {text(strings, 'GUI:CampaignResourceCancel', '取消')}
              </button>
            </div>
          </>
        )}

        {state === 'error' && (
          <>
            <p role="alert">
              {errorMessage || text(
                strings,
                'GUI:CampaignResourceError',
                '战役资源加载失败，请检查网络后重试。',
              )}
            </p>
            <div className="campaign-resource-actions">
              <button type="button" data-testid="campaign-resource-retry" onClick={action(onRetry)}>
                {text(strings, 'GUI:CampaignResourceRetry', '重试')}
              </button>
              <button type="button" data-testid="campaign-resource-back" onClick={action(onBack)}>
                {text(strings, 'GUI:Back', '返回')}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
