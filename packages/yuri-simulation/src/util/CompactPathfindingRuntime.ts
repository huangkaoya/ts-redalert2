let readEnabled: () => boolean = () => false;

/** Explicit user preference; independent of the resource-compression switch. */
export function configureCompactPathfindingRuntime(read: () => boolean): void {
  readEnabled = read;
}

export function isCompactPathfindingEnabled(): boolean {
  return readEnabled();
}

export function parseCompactPathfindingPreference(value: string | undefined): boolean {
  if (value === undefined || value === '0') return false;
  if (value === '1') return true;
  throw new Error(`Invalid compact pathfinding preference "${value}"`);
}
