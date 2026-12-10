import { createElement } from 'react';

const messageKey = 'GUI:DownloadInProgress';
const fallback = '资源正在下载中，请等待';

type DownloadStrings = { get(key: string): string };

export const downloadInProgressClassName = 'download-in-progress';

export function downloadInProgressText(strings: DownloadStrings): string {
  const text = strings.get(messageKey);
  return text && text !== messageKey ? text : fallback;
}

export function DownloadInProgress({ strings }: { strings: DownloadStrings }) {
  return createElement('span', { className: downloadInProgressClassName, role: 'status' }, downloadInProgressText(strings));
}
