import { getBattleShpFrameCount, type BattleShpFiles } from '../../art/getBattleShpFrameCount';
import type { GameArt, GameRules } from '../../GameContracts';
import type { InfantryMutationSystem } from './InfantryMutationSystem';

export async function prepareBattleInfantryMutations(
  game: { art: GameArt; rules: GameRules; infantryMutations: InfantryMutationSystem },
  files: BattleShpFiles | undefined,
): Promise<void> {
  const name = game.rules.audioVisual?.infantryMutate;
  if (!name || !files) return;
  const animation = game.art.getAnimation?.(name);
  if (!animation) return;
  const frames = await getBattleShpFrameCount(files, animation.imageName);
  if (frames !== undefined) game.infantryMutations.registerAnimation(animation.art, frames);
}
