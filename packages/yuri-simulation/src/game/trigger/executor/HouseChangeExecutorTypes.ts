export type HouseChangePlayer = {
  country?: { name?: string; id?: number };
  startLocation?: number;
  scenarioHouseId?: number;
  scenarioAliases?: string[];
  defeated: boolean;
  getOwnedObjects(includeLimbo: boolean): Iterable<object>;
};
export type HouseChangeRuntime = {
  map: { startingLocations: unknown[] };
  getAllPlayers(): HouseChangePlayer[];
  isAssetRedistributionEnabled(): boolean;
  alliances: { getAllies(player: HouseChangePlayer): HouseChangePlayer[] };
  changeObjectOwner(gameObject: object, player: HouseChangePlayer, scripted?: boolean): void;
};
