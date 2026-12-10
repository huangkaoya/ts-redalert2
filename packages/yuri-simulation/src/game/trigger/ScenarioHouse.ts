/** CountryType identity used by FinalAlert's numeric House parameters. */
export interface ScenarioHouseRef {
  country?: { id?: number; name?: string };
  scenarioHouseName?: string;
  scenarioAliases?: string[];
  scenarioHouseId?: number;
}

export const MULTIPLAYER_HOUSE_ID_START = 4475;
const MULTIPLAYER_HOUSE_COUNT = 8;

export function matchesScenarioHouseId(player: ScenarioHouseRef | undefined, houseId: number): boolean {
  if (!player) return false;
  if (houseId === -1) return true;
  if (houseId >= MULTIPLAYER_HOUSE_ID_START && houseId < MULTIPLAYER_HOUSE_ID_START + MULTIPLAYER_HOUSE_COUNT) {
    return player.scenarioHouseId === houseId;
  }
  // A campaign's [Countries] and [Houses] are independent ordered lists and
  // their numeric ids can collide. The game/FinalAlert parameter refers to
  // CountryType; scenarioHouseId is only a compatibility fallback for tests
  // or old maps that do not expose a numeric CountryType.
  const id = player.country?.id ?? player.scenarioHouseId;
  return id === houseId;
}

export function matchesScenarioHouseName(player: ScenarioHouseRef | undefined, houseName: string | undefined): boolean {
  return !!player && !!houseName &&
    (player.country?.name === houseName || player.scenarioAliases?.includes(houseName) === true);
}

/** A trigger's authored CountryType takes precedence over legacy aliases. */
export function resolveScenarioHouse<Player extends ScenarioHouseRef>(
  players: readonly Player[],
  name: string | undefined,
): Player | undefined {
  if (!name) return undefined;
  return players.find(player => player.country?.name === name) ??
    players.find(player => player.scenarioHouseName === name) ??
    players.find(player => player.scenarioAliases?.includes(name));
}
