/** Build and runtime both opt in to experimental Toy-only diagnostics. */
export const TOY_DIAGNOSTIC_BUILD = typeof __RA2WEB_TOY_DIAGNOSTICS__ !== 'undefined' && __RA2WEB_TOY_DIAGNOSTICS__;

export function isToyDiagnosticBuild(): boolean {
  return TOY_DIAGNOSTIC_BUILD &&
    typeof location !== 'undefined' && /^\/toy(?:\/|$)/i.test(location.pathname);
}
