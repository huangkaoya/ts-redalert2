// Vite replaces this constant in the ranked bundle. Replay diagnostics load the TypeScript source through Vite's
// middleware runner instead, where no production build identity is injected; keep that path explicit and usable
// without pretending it is the exact packaged artifact.
export const HEADLESS_BUILD_ID =
  typeof __RA2WEB_HEADLESS_BUILD_ID__ === 'string'
    ? __RA2WEB_HEADLESS_BUILD_ID__
    : 'unbundled-headless-source';
