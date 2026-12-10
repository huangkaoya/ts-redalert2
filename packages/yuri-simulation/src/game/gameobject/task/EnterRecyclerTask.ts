import { BuildStatus, type BuildingRuntime } from '../Building';
import { LocomotorType } from '../../type/LocomotorType';
import { MovementZone } from '../../type/MovementZone';
import { UnitRecycleEvent, type UnitRecycleEventPayload } from '../../event/UnitRecycleEvent';
import { EnterBuildingTask } from './EnterBuildingTask';
import type {
  EnterBuildingGame,
  EnterBuildingTarget,
  EnterBuildingUnit,
} from './EnterBuildingTaskTypes';

export interface RecyclerAgent extends EnterBuildingUnit {
  rules: { movementZone: MovementZone; locomotor: LocomotorType; engineer: boolean };
  owner: unknown;
  isInfantry(): boolean;
}
export interface RecyclerTarget extends EnterBuildingTarget {
  rules: { cloning: boolean; grinding: boolean };
  isDestroyed: boolean;
  buildStatus: number;
  owner: unknown;
  startGrindingAnimation(game: BuildingRuntime): void;
}
export interface RecyclerGame extends EnterBuildingGame<RecyclerTarget>, Pick<BuildingRuntime, 'currentTick' | 'rules' | 'art'> {
  sellTrait: { computeRefundValue(agent: RecyclerAgent): number; sell(agent: RecyclerAgent): void };
  events: { dispatch(event: UnitRecycleEventPayload<RecyclerAgent>): void };
}

let __export_EnterRecyclerTask: typeof EnterRecyclerTask;
class EnterRecyclerTask extends EnterBuildingTask<RecyclerGame, RecyclerTarget, RecyclerAgent> {
  constructor(game: RecyclerGame, target: RecyclerTarget, private readonly scriptedGrinder = false) {
    super(game, target);
  }

  isAllowed(e: RecyclerAgent): boolean {
    return (
      (this.scriptedGrinder ? this.target.rules.grinding :
        e.rules.movementZone !== MovementZone.Fly &&
        e.rules.locomotor !== LocomotorType.Chrono &&
        !e.rules.engineer &&
        0 < this.game.sellTrait.computeRefundValue(e) &&
        ((e.isInfantry() && this.target.rules.cloning) || this.target.rules.grinding)) &&
      !this.target.isDestroyed &&
      this.target.buildStatus === BuildStatus.Ready &&
      e.owner === this.target.owner
    );
  }
  onEnter(agent: RecyclerAgent): void {
    const grinding = this.target.rules.grinding;
    if (grinding) this.target.startGrindingAnimation(this.game);
    this.game.sellTrait.sell(agent);
    this.game.events.dispatch(new UnitRecycleEvent(agent, grinding));
  }
}
__export_EnterRecyclerTask = EnterRecyclerTask;
export { __export_EnterRecyclerTask as EnterRecyclerTask };
