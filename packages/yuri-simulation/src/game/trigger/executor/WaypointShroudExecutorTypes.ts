export type WaypointShroudRuntime<Tile, Combatant> = {
  map: { getTileAtWaypoint(waypoint: number): Tile | undefined };
  getCombatants(): Iterable<Combatant>;
  localPlayer?: Combatant;
  mapShroudTrait: { getPlayerShroud(combatant: Combatant): { revealAround(tile: Tile, radius: number): void; unrevealAround(tile: Tile, radius: number): void } | undefined };
  rules: { general: { revealTriggerRadius: number } };
};
