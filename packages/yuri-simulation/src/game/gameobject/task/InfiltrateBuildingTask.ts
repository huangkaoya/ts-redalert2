import { BuildingInfiltrationEvent, type BuildingInfiltrationEventPayload } from '../../event/BuildingInfiltrationEvent';
import { EnterBuildingTask } from './EnterBuildingTask';
import type { AgentInfiltrationTrait } from '../trait/AgentTraitTypes';
import type {
  EnterBuildingGame,
  EnterBuildingTarget,
  EnterBuildingUnit,
} from './EnterBuildingTaskTypes';

export interface InfiltrateAgent extends EnterBuildingUnit {
  rules: { infiltrate: boolean };
  agentTrait?: AgentInfiltrationTrait<InfiltrateAgent, InfiltrateTarget, InfiltrateGame>;
}
export interface InfiltrateTarget extends EnterBuildingTarget {
  rules: { spyable: boolean };
  isDestroyed: boolean;
}
export interface InfiltrateGame extends EnterBuildingGame<InfiltrateTarget> {
  areFriendly(agent: InfiltrateAgent, target: InfiltrateTarget): boolean;
  unspawnObject(agent: InfiltrateAgent): void;
  events: { dispatch(event: BuildingInfiltrationEventPayload<InfiltrateTarget, InfiltrateAgent>): void };
}

let __export_InfiltrateBuildingTask: typeof InfiltrateBuildingTask;
class InfiltrateBuildingTask extends EnterBuildingTask<InfiltrateGame, InfiltrateTarget, InfiltrateAgent> {
  constructor(
    game: InfiltrateGame,
    target: InfiltrateTarget,
    private readonly onEntered?: (agent: InfiltrateAgent) => void,
  ) {
    super(game, target);
  }

  isAllowed(e: InfiltrateAgent): boolean {
    return (
      e.rules.infiltrate &&
      this.target.rules.spyable &&
      !this.target.isDestroyed &&
      !this.game.areFriendly(e, this.target)
    );
  }
  onEnter(e: InfiltrateAgent): void {
    (this.game.unspawnObject(e),
      e.agentTrait?.infiltrate(e, this.target, this.game),
      this.game.events.dispatch(new BuildingInfiltrationEvent(this.target, e)),
      this.onEntered?.(e));
  }
}
__export_InfiltrateBuildingTask = InfiltrateBuildingTask;
export { __export_InfiltrateBuildingTask as InfiltrateBuildingTask };
