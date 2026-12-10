import { BoxedVar } from './BoxedVar';
import type { EventLike } from './event';

export const CONTENT_SAFETY_CHAT_NOTICE = '【当前处于内容安全模式，自定义备注、聊天功能暂不可用，感谢理解】';
export const CONTENT_SAFETY_CUSTOM_MAP_LABEL = '【非官方地图】';

type ContentSafetyTriggerSource = 'url' | 'config' | 'console' | 'container' | string;

const activeSources = new Set<ContentSafetyTriggerSource>();
let explicitUrlOverride: boolean | undefined;
const contentSafetyState = new BoxedVar<boolean>(false);

function parseBooleanQuery(value: string | null): boolean | undefined {
  if (value === null) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === '1' || normalized === 'true' || normalized === 'on' || normalized === 'yes') return true;
  if (normalized === '0' || normalized === 'false' || normalized === 'off' || normalized === 'no') return false;
  return undefined;
}

function readUrlSafetyOverride(search?: string): boolean | undefined {
  try {
    const rawSearch = search ?? (typeof window !== 'undefined' ? window.location.search : '');
    if (!rawSearch) return undefined;
    const params = new URLSearchParams(rawSearch);
    const contentSafety = parseBooleanQuery(params.get('contentSafety'));
    if (contentSafety !== undefined) return contentSafety;
    return parseBooleanQuery(params.get('safeMode'));
  } catch {
    return undefined;
  }
}

function recomputeContentSafetyState(): void {
  const next = explicitUrlOverride !== undefined ? explicitUrlOverride : activeSources.size > 0;
  contentSafetyState.value = next;
}

export function initContentSafetyFromUrl(search?: string): boolean {
  explicitUrlOverride = readUrlSafetyOverride(search);
  if (explicitUrlOverride === true) {
    activeSources.add('url');
  } else {
    activeSources.delete('url');
  }
  recomputeContentSafetyState();
  return contentSafetyState.value;
}

export function enableContentSafetyMode(source: ContentSafetyTriggerSource = 'container'): void {
  activeSources.add(source);
  recomputeContentSafetyState();
}

export function disableContentSafetyMode(source?: ContentSafetyTriggerSource): void {
  if (source === undefined) {
    activeSources.clear();
    explicitUrlOverride = undefined;
  } else {
    activeSources.delete(source);
    if (source === 'url') explicitUrlOverride = undefined;
  }
  recomputeContentSafetyState();
}

export function setContentSafetyModeFromConfig(enabled: boolean | undefined): void {
  if (enabled) activeSources.add('config');
  else activeSources.delete('config');
  recomputeContentSafetyState();
}

export function setContentSafetyModeFromConsole(enabled: boolean): void {
  if (enabled) {
    activeSources.add('console');
    if (explicitUrlOverride === false) explicitUrlOverride = undefined;
  } else {
    activeSources.delete('console');
  }
  recomputeContentSafetyState();
}

export function isContentSafetyMode(): boolean {
  return contentSafetyState.value;
}

export function getContentSafetyVar(): BoxedVar<boolean> {
  return contentSafetyState;
}

export function getOnContentSafetyChange(): EventLike<boolean, BoxedVar<boolean>> {
  return contentSafetyState.onChange;
}

export function isServerSystemNotice(
  message: { from?: string; text?: string },
  serverName?: string,
): boolean {
  const from = message.from?.trim();
  if (serverName && from === serverName) return true;
  return (message.text ?? '').startsWith('[系统]');
}

export function getSafeRoomDescription(description: string | undefined, hostMuted?: boolean): string | undefined {
  if (hostMuted || isContentSafetyMode()) return undefined;
  return description;
}

export function getSafeMapTitle(title: string, official: boolean): string {
  if (!official && isContentSafetyMode()) {
    return CONTENT_SAFETY_CUSTOM_MAP_LABEL;
  }
  return title;
}

initContentSafetyFromUrl();
