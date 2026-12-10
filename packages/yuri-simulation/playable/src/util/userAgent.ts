export function isIos(): boolean {
  const device = globalThis.navigator;
  if (!device) return false;
  return /iPad|iPhone|iPod/i.test(device.userAgent) || /iPad|iPhone|iPod/i.test(device.platform) ||
    (/MacIntel/i.test(device.platform) && device.maxTouchPoints > 1);
}

const mobilePlatform = /iPad|iPhone|iPod|Android|HarmonyOS|OpenHarmony|Windows Phone/i;

export function isMobileDevice(): boolean {
  const device = globalThis.navigator as (Navigator & {
    userAgentData?: { mobile?: boolean; platform?: string };
  }) | undefined;
  if (!device) return false;

  const { userAgent, platform, maxTouchPoints, userAgentData } = device;
  if (
    userAgentData?.mobile === true ||
    mobilePlatform.test(userAgent) ||
    mobilePlatform.test(platform) ||
    mobilePlatform.test(userAgentData?.platform ?? '') ||
    /\bMobile\b/i.test(userAgent)
  ) return true;

  // An iPad requesting desktop sites reports MacIntel and a desktop Safari UA.
  // Desktop Chromium can also report multiple touch points in emulation.
  return platform === 'MacIntel' &&
    maxTouchPoints > 1 &&
    /\bMacintosh\b.*\bAppleWebKit\//i.test(userAgent) &&
    !/\b(?:Chrome|Chromium|Edg|Firefox|OPR)\//i.test(userAgent) &&
    !/^(?:macOS|Windows|Linux|Chrome OS)$/i.test(userAgentData?.platform ?? '');
}

export function isIpad(): boolean {
  return /iPad/i.test(navigator.userAgent) || (/MacIntel/i.test(navigator.platform) && !!navigator.maxTouchPoints);
}

export function isMac(): boolean {
  return navigator.platform.includes('Mac');
}

export function isMacFirefox(): boolean {
  return isMac() && navigator.userAgent.toLowerCase().indexOf('firefox') !== -1;
}

export function isDesktopShell(): boolean {
  return /\bElectron\//i.test(globalThis.navigator?.userAgent ?? '');
}
