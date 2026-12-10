export function getUltraLowResourcesSearchOverride(): boolean | undefined {
  if (typeof window === 'undefined') return undefined;
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(window.location.search);
  } catch (_error) {
    return undefined;
  }
  for (const key of ['ultraLowResources', 'ultraLowResourceMode', 'lowResourceMode']) {
    if (!params.has(key)) continue;
    const value = params.get(key)?.trim().toLowerCase();
    if (!value || ['1', 'true', 'yes', 'on'].includes(value)) return true;
    if (['0', 'false', 'no', 'off'].includes(value)) return false;
  }
  return undefined;
}

export type UltraLowResourceOptions = {
  graphics?: {
    ultraLowResources?: {
      value?: boolean;
    };
  };
};

export function isUltraLowResourceMode(generalOptions?: UltraLowResourceOptions): boolean {
  const override = getUltraLowResourcesSearchOverride();
  if (override !== undefined) return override;
  return !!generalOptions?.graphics?.ultraLowResources?.value;
}
