import { matchesScenarioHouseId } from '../ScenarioHouse';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type ScenarioEndPlayer = {
  country?: { id?: number; name?: string };
  scenarioHouseId?: number;
};

type ScenarioEndGame = {
  endScenario(won: boolean): void;
  localPlayer?: ScenarioEndPlayer;
  getAllPlayers?: () => ScenarioEndPlayer[];
  alliances?: { areAllied(first: ScenarioEndPlayer, second: ScenarioEndPlayer): boolean };
};

export class ScenarioEndExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  constructor(action: TriggerActionWithParams, trigger: TriggerRef, private readonly won: boolean) {
    super(action, trigger);
  }

  execute(game: ScenarioEndGame): void {
    const houseId = Number(this.action.params?.[1]);
    const players = typeof game.getAllPlayers === 'function' ? game.getAllPlayers() : [];
    const localPlayer = game.localPlayer;
    const namedHouse = Number.isFinite(houseId)
      ? players.find((player) => matchesScenarioHouseId(player, houseId))
      : undefined;
    let won = this.won;
    if (localPlayer && namedHouse) {
      const onNamedSide =
        localPlayer === namedHouse ||
        matchesScenarioHouseId(localPlayer, houseId) ||
        game.alliances?.areAllied(localPlayer, namedHouse) === true;
      won = this.won ? onNamedSide : !onNamedSide;
    }
    game.endScenario(won);
  }
}
