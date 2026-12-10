import { parseMemoryCompressionPreference } from '../../../util/MemoryCompressionProfile';
import { parseCompactPathfindingPreference } from '../../../util/CompactPathfindingRuntime';

export type BattleResourceMode = 'standard' | 'streaming' | 'minimal';

export const BATTLE_MEMORY_PREFERENCES_SCHEMA = 'battle-memory-v1';

export interface BattleMemoryPreferences {
  readonly memoryCompression: boolean;
  readonly compactPathfinding: boolean;
}

/** Resolve the same preferences before resource startup and when opening settings. */
export function readBattleMemoryPreferences(
  serialized: string | undefined,
  mobileDevice: boolean,
): BattleMemoryPreferences {
  const fields = serialized === undefined ? [] : serialized.split(',');
  if (fields.length > 11) throw new Error('Unsupported general options field count');
  const memoryCompression = parseMemoryCompressionPreference(fields[8]);
  const compactPathfinding = fields[9] === undefined ? mobileDevice : parseCompactPathfindingPreference(fields[9]);
  const schema = fields[10];
  if (schema !== undefined && schema !== BATTLE_MEMORY_PREFERENCES_SCHEMA)
    throw new Error(`Unsupported battle memory preferences schema "${schema}"`);
  return { memoryCompression, compactPathfinding };
}
