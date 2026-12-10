/** Keep version fields only. Embedded WebView user agents may contain device and session identifiers. */
export function getToyGeometryEnvironment(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): {
  iosVersion?: string;
  bilibiliVersion?: string;
  bilibiliBuild?: string;
} | undefined {
  const system = /\b(?:CPU (?:iPhone )?|iPhone )OS (\d{1,3}(?:[_.]\d{1,3}){1,3})(?=\s|$)/i.exec(ua)?.[1];
  const bilibiliSystem = /\bos\/ios\b/i.test(ua)
    ? /\bosVer\/(\d{1,3}(?:\.\d{1,3}){1,3})(?=\s|$)/i.exec(ua)?.[1]
    : undefined;
  const iosVersion = (system ?? bilibiliSystem)?.replace(/_/g, '.');
  const bilibiliVersion = /\b(?:bili|BiliApp)\/(\d{1,3}(?:\.\d{1,3}){1,3})(?=[\s;)]|$)/i.exec(ua)?.[1];
  const bilibiliBuild = /\bBiliApp\/(\d{5,12})(?=[\s;)]|$)/i.exec(ua)?.[1];
  return iosVersion || bilibiliVersion || bilibiliBuild ? { iosVersion, bilibiliVersion, bilibiliBuild } : undefined;
}
