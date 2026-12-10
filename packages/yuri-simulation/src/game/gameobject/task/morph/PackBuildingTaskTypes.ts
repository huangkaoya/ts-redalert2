import type { TaskTarget } from '../system/Task';
import type { BuildStatusTarget } from '../BuildingTaskTypes';
import type { BuildStatus } from '../../Building';

/** Game facet required by {@link PackBuildingTask} (build-down wait uses buildupTime). */
export interface PackBuildingGame {
  rules: { general: { buildupTime: number } };
}

/** Building target for pack / sell unplace. */
export interface PackBuildingObject extends TaskTarget, BuildStatusTarget<PackBuildingGame> {
  buildStatus: BuildStatus;
  rules: { wall: boolean };
}
