import type { GameArt, GameRules } from '../GameContracts';
import { GameSpeed } from '../GameSpeed';
import { getBattleShpFrameCount, type BattleShpFiles } from './getBattleShpFrameCount';

export interface DeploymentAnimation {
  image: string;
  start: number;
  end: number;
  ticksPerFrame: number;
  startSound?: string;
}

export async function prepareBattleDeploymentAnimations(
  game: { art: GameArt; rules: GameRules; deploymentAnimations: Map<string, DeploymentAnimation> },
  files: BattleShpFiles | undefined,
): Promise<void> {
  if (!files) return;
  const names = new Set([...game.rules.vehicleRules.values()].map(rule => rule.deployingAnim));
  for (const name of names) {
    if (!name) continue;
    const animation = game.art.getAnimation?.(name);
    if (!animation) throw new Error(`Missing deployment animation ${name}`);
    const frames = await getBattleShpFrameCount(files, animation.imageName);
    if (!frames) throw new Error(`Missing deployment animation image ${animation.imageName}`);
    const art = animation.art;
    const logicalFrames = Math.trunc(frames / (art.getBool('Shadow') ? 2 : 1));
    const rate = art.getNumber('Rate', 60 * GameSpeed.BASE_TICKS_PER_SECOND);
    game.deploymentAnimations.set(name, {
      image: name,
      start: art.getNumber('Start'),
      end: art.getNumber('End', logicalFrames),
      ticksPerFrame: rate > 0 ? Math.max(1, Math.trunc(60 * GameSpeed.BASE_TICKS_PER_SECOND / rate)) : 1,
      startSound: art.getString('StartSound') || undefined,
    });
  }
}
