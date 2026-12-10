import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';

type SelectedTarget = { isSpawned?: boolean };
type SelectionGame = { getUnitSelection(): { isSelected(target: object): boolean } };

export class SelectedByPlayerCondition extends TriggerCondition<TriggerEventRef, TriggerConditionRef, never, SelectedTarget> {
  check(game: SelectionGame): SelectedTarget[] {
    const selection = game.getUnitSelection();
    return this.targets.filter((target) => target.isSpawned !== false && selection.isSelected(target));
  }
}
