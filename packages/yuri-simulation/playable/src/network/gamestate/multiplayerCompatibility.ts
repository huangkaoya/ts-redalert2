// Change this revision when builds can simulate the same multiplayer inputs differently.
// The rules hash in replay headers and GSERV metadata stays independent of the lobby gate.
const yuriSimulationRevision = 0xed7b26b2;

export function getMultiplayerCompatibilityHash(rulesHash: number): number {
  return (rulesHash ^ yuriSimulationRevision) >>> 0;
}
