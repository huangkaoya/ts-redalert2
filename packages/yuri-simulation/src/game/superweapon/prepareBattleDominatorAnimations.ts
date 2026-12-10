import { getBattleShpFrameCount, type BattleShpFiles } from '../art/getBattleShpFrameCount';
import type { GameArt, GameRules } from '../GameContracts';
import { GameSpeed } from '../GameSpeed';

export interface DominatorAnimationTiming {
  frames: number;
  start: number;
  end: number;
  ticksPerFrame: number;
}

/** The sim follows the native SHP stage even when the renderer has no viewport or is streaming. */
export async function prepareBattleDominatorAnimations(
  game: { art: GameArt; rules: GameRules; dominatorAnimations: Map<string, DominatorAnimationTiming> },
  files: BattleShpFiles | undefined,
): Promise<void> {
  const { dominatorFirstAnim, dominatorSecondAnim } = game.rules.general;
  if (!dominatorFirstAnim || !dominatorSecondAnim || !files) return;
  for (const name of new Set([dominatorFirstAnim, dominatorSecondAnim])) {
    const animation = game.art.getAnimation?.(name);
    if (!animation) continue;
    const frames = await getBattleShpFrameCount(files, animation.imageName);
    if (frames === undefined) continue;
    const start = animation.art.getNumber('Start');
    const end = animation.art.getNumber('End', frames - 1);
    const rate = animation.art.getNumber('Rate', 60 * GameSpeed.BASE_TICKS_PER_SECOND);
    const ticksPerFrame = rate > 0 ? Math.max(1, Math.trunc(60 * GameSpeed.BASE_TICKS_PER_SECOND / rate)) : 1;
    game.dominatorAnimations.set(name, { frames, start, end, ticksPerFrame });
  }
}
