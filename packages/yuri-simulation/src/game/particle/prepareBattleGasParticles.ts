import { Warhead } from '../Warhead';
import { getBattleShpFrameCount, type BattleShpFiles } from '../art/getBattleShpFrameCount';
import type { GasCloudSystem } from './GasCloudSystem';
import type { GameArt, GameRules } from '../GameContracts';

/** Read the animation midpoint from the same mounted SHP used by presentation. */
export async function prepareBattleGasParticles(
  game: { gasClouds: GasCloudSystem; art: GameArt; rules: GameRules },
  files: BattleShpFiles | undefined,
): Promise<void> {
  const name = game.rules.audioVisual?.infantryVirus;
  if (!name || !game.rules.ini || !game.art.getAnimation) return;
  const art = game.art.getAnimation(name);
  if (!art.art.getString('SpawnsParticle')) return;
  // AnimClass::Start runs Middle immediately for types without an image midpoint.
  const frames = files ? (await getBattleShpFrameCount(files, art.imageName)) ?? 0 : 0;
  game.gasClouds.loadRules(game.rules.ini, (warhead) => new Warhead(game.rules.getWarhead(warhead)));
  game.gasClouds.registerAnimation(name, art.art, frames);
}
