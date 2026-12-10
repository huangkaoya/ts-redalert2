import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef, type TriggerPlayerRef, type TriggerPlayersRuntime } from '../TriggerCondition';
import { matchesScenarioHouseId } from '../ScenarioHouse';

type HousePlayer = TriggerPlayerRef & {
  country?: { name: string; id?: number };
  scenarioHouseId?: number;
};
type HouseDiscoveryGame = TriggerPlayersRuntime<HousePlayer> & {
  mapShroudTrait: {
    watchHouseDiscovery(house: HousePlayer): void;
    wasHouseDiscovered(house: HousePlayer): boolean;
  };
};

/** Event 5 reads the House's latched discovery state (RA2 1.006 0x006E6685). */
export class HouseDiscoveredCondition extends TriggerCondition<TriggerEventRef, TriggerConditionRef, HousePlayer> {
  private readonly houseId: number;
  private house?: HousePlayer;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    super(event, trigger);
    this.houseId = Number(event.params[1]);
  }

  init(game: HouseDiscoveryGame): void {
    this.house = game.getAllPlayers().find((player) => matchesScenarioHouseId(player, this.houseId));
    if (this.house) game.mapShroudTrait.watchHouseDiscovery(this.house);
  }

  check(game: HouseDiscoveryGame): boolean {
    return this.house !== undefined && game.mapShroudTrait.wasHouseDiscovered(this.house);
  }
}
