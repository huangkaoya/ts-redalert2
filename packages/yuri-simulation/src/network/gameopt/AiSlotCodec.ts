import { AiDifficulty } from '../../game/gameopts/GameOpts';

// WOL GAMEOPT options carry the exact controller. Keep the established IDs
// so existing Yuri peers and server-created rooms interpret the same AI.
// Retired controller IDs still decode to their original values.
// Game creation checks supported controllers before simulation.
const wireIds: ReadonlyMap<number, number> = new Map([
  [AiDifficulty.NativeEasy, 5],
  [AiDifficulty.NativeMedium, 6],
  [AiDifficulty.NativeBrutal, 7],
  [8, 1],
  [9, 3],
  [10, 4],
  [AiDifficulty.GameApiTrainingDummy, 2],
]);
const difficultiesByWireId = new Map([...wireIds].map(([difficulty, id]) => [id, difficulty]));
difficultiesByWireId.set(0, AiDifficulty.NativeBrutal);

export function encodeAiDifficulty(difficulty: number): number {
  return wireIds.get(difficulty) ?? difficulty;
}

export function decodeAiDifficulty(id: number): number {
  return difficultiesByWireId.get(id) ?? id;
}

// A WOL slot snapshot predates scripted controllers and only publishes a
// supported occupancy token. A full options row supersedes its hint.
const slotHints: ReadonlyMap<string, number> = new Map([
  ['@EasyAI@', AiDifficulty.NativeEasy],
  ['@MediumAI@', AiDifficulty.NativeMedium],
  ['@HardAI@', AiDifficulty.NativeBrutal],
  ['@MediumSeaAI@', 9],
  ['@AdvancedAI@', 10],
]);
const slotTokens = new Map<number, string>([...slotHints].map(([token, hint]) => [hint, token]));
slotTokens.set(8, '@MediumAI@');
slotTokens.set(AiDifficulty.GameApiTrainingDummy, '@EasyAI@');

export function getAiSlotHint(token: string): number | undefined {
  return slotHints.get(token);
}

export function getAiSlotToken(difficulty: number): string | undefined {
  return slotTokens.get(difficulty);
}
