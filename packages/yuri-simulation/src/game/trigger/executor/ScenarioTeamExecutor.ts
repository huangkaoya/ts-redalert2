import { parseOptionalScenarioTeamId } from '../../../data/map/team/parseOptionalScenarioTeamId';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type ScenarioTeamGame = {
  scenarioTeamRuntime?: {
    createTeam(teamId: string, targets: Iterable<object>, aiTriggerId?: string, deferIfUnavailable?: boolean): void;
    reinforceTeam(teamId: string, waypoint?: number, chrono?: boolean): void;
  };
};

export type ScenarioTeamActionMode = 'create' | 'reinforce-team-waypoint' | 'reinforce-waypoint' | 'reinforce-chrono';

export class ScenarioTeamExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  private readonly teamId: string | undefined;
  private readonly waypoint: number;

  constructor(action: TriggerActionWithParams, trigger: TriggerRef, private readonly mode: ScenarioTeamActionMode) {
    super(action, trigger);
    this.teamId = parseOptionalScenarioTeamId(action.params[1]);
    this.waypoint = Number(action.params[6]);
  }

  execute(game: ScenarioTeamGame, targets: Iterable<object>): void {
    const runtime = game.scenarioTeamRuntime;
    if (!runtime) return;
    if (!this.teamId) {
      console.warn(`Scenario team action ${this.mode} has no team id`);
      return;
    }
    switch (this.mode) {
      case 'create':
        runtime.createTeam(this.teamId, targets, undefined, true);
        break;
      case 'reinforce-team-waypoint':
        runtime.reinforceTeam(this.teamId);
        break;
      case 'reinforce-waypoint':
        runtime.reinforceTeam(this.teamId, this.waypoint);
        break;
      case 'reinforce-chrono':
        runtime.reinforceTeam(this.teamId, this.waypoint, true);
        break;
    }
  }
}
