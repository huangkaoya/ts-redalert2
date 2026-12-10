import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';
import { matchesScenarioHouseId, resolveScenarioHouse } from '../ScenarioHouse';

type EnemyPlayer = { country?: { name: string }; scenarioAliases?: string[]; scenarioHouseId?: number };
type MakeEnemyGame = {
  getAllPlayers(): EnemyPlayer[];
  scenarioTeamRuntime?: {
    makeScenarioEnemies(first: EnemyPlayer, second: EnemyPlayer, reciprocal?: boolean): void;
  };
  alliances: {
    areAllied(first: EnemyPlayer, second: EnemyPlayer): boolean;
    findByPlayers(first: EnemyPlayer, second: EnemyPlayer): unknown;
    breakAlliance(first: EnemyPlayer, second: EnemyPlayer): void;
  };
  onAllianceChange(alliance: unknown, player: EnemyPlayer, added: false): void;
};

export class MakeEnemyExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRefWithHouseName> {
  execute(game: MakeEnemyGame): void {
    const owner = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
    const enemy = game.getAllPlayers().find((player) => matchesScenarioHouseId(player, Number(this.action.params[1])));
    if (!owner || !enemy || owner === enemy) return;
    const wasAllied = game.alliances.areAllied(owner, enemy);
    // Native MakeEnemy always raises owner -> enemy anger. The reverse node is
    // raised only when the action actually breaks an existing alliance.
    game.scenarioTeamRuntime?.makeScenarioEnemies(owner, enemy, wasAllied);
    if (!wasAllied) return;
    const alliance = game.alliances.findByPlayers(owner, enemy);
    game.alliances.breakAlliance(owner, enemy);
    game.onAllianceChange(alliance, owner, false);
  }
}
