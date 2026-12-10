import { AllianceStatus } from '../../Alliances';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';
import { matchesScenarioHouseId, resolveScenarioHouse } from '../ScenarioHouse';

type AllyPlayer = {
  country?: { name: string };
  scenarioAliases?: string[];
  scenarioHouseId?: number;
};
type MakeAllyGame = {
  getAllPlayers(): AllyPlayer[];
  scenarioTeamRuntime?: {
    makeScenarioAllies(first: AllyPlayer, second: AllyPlayer): void;
  };
  alliances: {
    areAllied(first: AllyPlayer, second: AllyPlayer): boolean;
    setAlliance(
      first: AllyPlayer,
      second: AllyPlayer,
      status: AllianceStatus,
      scenarioDefined?: boolean,
      sharesVision?: boolean,
    ): unknown;
  };
  onAllianceChange(alliance: unknown, player: AllyPlayer, added: boolean): void;
};

export class MakeAllyExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRefWithHouseName> {
  private readonly houseId: number;

  constructor(action: TriggerActionWithParams, trigger: TriggerRefWithHouseName) {
    super(action, trigger);
    this.houseId = Number(action.params[1]);
  }

  execute(game: MakeAllyGame): void {
    const owner = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
    const ally = game.getAllPlayers().find((player) => matchesScenarioHouseId(player, this.houseId));
    if (!owner || !ally || owner === ally) return;
    if (game.alliances.areAllied(owner, ally)) return;
    // Native MakeAlly clears the caller's AngerNode/EnemyHouse selection. The
    // reverse direction is intentionally left to the other House.
    game.scenarioTeamRuntime?.makeScenarioAllies(owner, ally);
    const alliance = game.alliances.setAlliance(owner, ally, AllianceStatus.Formed, true, true);
    game.onAllianceChange(alliance, owner, true);
  }
}
