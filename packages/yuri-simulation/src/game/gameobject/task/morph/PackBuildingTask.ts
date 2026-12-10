import { BuildStatus } from '../../Building';
import { Task } from '../system/Task';
import { WaitMinutesTask } from '../system/WaitMinutesTask';
import type { PackBuildingGame, PackBuildingObject } from './PackBuildingTaskTypes';

export type { PackBuildingGame, PackBuildingObject } from './PackBuildingTaskTypes';

class PackBuildingTaskImpl extends Task<PackBuildingObject> {
  game: PackBuildingGame;
  constructor(game: PackBuildingGame) {
    super();
    this.game = game;
  }
  onTick(building: PackBuildingObject): boolean {
    return !(
      building.buildStatus !== BuildStatus.BuildDown &&
      (building.setBuildStatus(BuildStatus.BuildDown, this.game), !building.rules.wall)
    ) || (this.children.push(new WaitMinutesTask(this.game.rules.general.buildupTime)), !1);
  }
}

export const PackBuildingTask: typeof PackBuildingTaskImpl = PackBuildingTaskImpl;
export type PackBuildingTask = PackBuildingTaskImpl;
