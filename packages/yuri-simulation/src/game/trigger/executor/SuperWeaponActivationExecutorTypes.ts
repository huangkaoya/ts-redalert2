import type { SuperWeaponType } from '../../type/SuperWeaponType';
import type { TriggerCountryPlayerRef } from '../TriggerCondition';

export type SuperWeaponPlayer = TriggerCountryPlayerRef & { defeated: boolean };
export type SuperWeaponRule = { type: SuperWeaponType };
export type SuperWeaponActivationRuntime<Tile> = {
  map: { getTileAtWaypoint(waypoint: string | number): Tile | undefined };
  getAllPlayers(): SuperWeaponPlayer[];
  rules: { superWeaponRules: { values(): Iterable<SuperWeaponRule> } };
  traits: { get(trait: object): { activateEffect(rule: SuperWeaponRule, player: SuperWeaponPlayer, game: SuperWeaponActivationRuntime<Tile>, tile: Tile, target: undefined, force: boolean): void } };
};
