import { createElement, Fragment } from 'react';
import type { CancellationTokenSource } from '@puzzl/core/lib/async/cancellation';
import type { CampaignResourceManager } from '../../../engine/campaignRes/CampaignResourceManager';
import { DownloadInProgress } from '../../component/DownloadInProgress';
import type { MessageBoxApi } from '../../component/MessageBoxApi';

export type ReplayCampaignResources = Pick<CampaignResourceManager, 'isReady' | 'inspect' | 'install'>;
export type ReplayResourceMessageBox = Pick<InstanceType<typeof MessageBoxApi>, 'component' | 'show' | 'updateText' | 'destroy'>;

export async function prepareCampaignReplayResources(
  resources: ReplayCampaignResources,
  box: ReplayResourceMessageBox,
  strings: StringLookup,
  cancellation: CancellationTokenSource,
): Promise<boolean> {
  const { token } = cancellation;
  const inspection = await resources.inspect(token);
  token.throwIfCancelled();
  if (inspection.state === 'ready') return true;

  let dialog: typeof box.component;
  let dismissPrompt: (() => void) | undefined;
  const closeDialog = () => {
    if (dialog && box.component === dialog) box.destroy();
    dialog = undefined;
  };
  token.register(() => {
    dismissPrompt?.();
    closeDialog();
  });

  let installing = false;
  let cancelledByUser = false;
  try {
    const sizeMb = Math.ceil(inspection.totalBytes / (1024 * 1024));
    const approved = await new Promise<boolean>(resolve => {
      dismissPrompt = () => resolve(false);
      box.show(strings.get('GUI:CampaignReplayDownloadPrompt', sizeMb), [
        { label: strings.get('GUI:CampaignReplayInstall'), onClick: () => resolve(true) },
        { label: strings.get('GUI:Back'), onClick: dismissPrompt },
      ], { onDispose: reason => { if (reason === 'dismissed') dismissPrompt?.(); } });
      dialog = box.component;
    });
    dismissPrompt = undefined;
    token.throwIfCancelled();
    if (!approved) return false;

    installing = true;
    const cancelInstall = () => {
      if (!installing || token.isCancelled()) return;
      cancelledByUser = true;
      cancellation.cancel();
    };
    box.show(strings.get('GUI:CampaignReplayPreparing'), strings.get('GUI:Cancel'), cancelInstall, {
      onDispose: reason => { if (reason === 'dismissed') cancelInstall(); },
    });
    dialog = box.component;
    let downloading = false;
    let progress = 0;
    const updateProgress = () => {
      if (token.isCancelled() || box.component !== dialog) return;
      box.updateText(downloading ? createElement(
        Fragment, null, strings.get('TS:DownloadingPg', progress), ' ',
        createElement(DownloadInProgress, { strings }),
      ) : strings.get('GUI:CampaignReplayPreparing'));
    };
    await resources.install({
      cancelToken: token,
      onDownloadStateChange: active => { downloading = active; updateProgress(); },
      onProgress: (_loaded, _total, percent) => { progress = percent; updateProgress(); },
    });
    token.throwIfCancelled();
    return true;
  } catch (error) {
    if (cancelledByUser) return false;
    throw error;
  } finally {
    installing = false;
    closeDialog();
  }
}
