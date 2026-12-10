import { ActionType } from './ActionType';

const battleActions: ReadonlySet<number> = new Set([
  ActionType.NoAction,
  ActionType.PlaceBuilding,
  ActionType.SellObject,
  ActionType.ToggleRepair,
  ActionType.SelectUnits,
  ActionType.OrderUnits,
  ActionType.UpdateQueue,
  ActionType.ToggleAlliance,
  ActionType.ActivateSuperWeapon,
  ActionType.PingLocation,
  ActionType.SetTestFullMap,
]);

/** House commands available to the local control surface and its recording. */
export function isSkirmishTestBattleAction(actionType: number): boolean {
  return battleActions.has(actionType);
}
