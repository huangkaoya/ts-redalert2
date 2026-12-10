export const FORCE_GAME_RES_PROMPT_KEY = '_r_forceGameResPrompt';

function sessionStore(): Storage | undefined {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

export function requestForcedGameResPrompt(): void {
  sessionStore()?.setItem(FORCE_GAME_RES_PROMPT_KEY, '1');
}

export function consumeForcedGameResPrompt(): boolean {
  const store = sessionStore();
  if (!store?.getItem(FORCE_GAME_RES_PROMPT_KEY)) return false;
  store.removeItem(FORCE_GAME_RES_PROMPT_KEY);
  return true;
}
