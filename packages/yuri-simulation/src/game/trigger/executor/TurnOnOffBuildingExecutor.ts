import * as GameObjectModule from '../../gameobject/GameObject';
import { TriggerExecutor, type TriggerActionRef, type TriggerRef } from '../TriggerExecutor';

type PoweredBuilding = { isBuilding(): boolean; poweredTrait?: { setTurnedOn(enabled: boolean): void } };
type GameObjectConstructor = new (...args: unknown[]) => PoweredBuilding;
const GameObject = GameObjectModule.GameObject as GameObjectConstructor;

let __export_TurnOnOffBuildingExecutor: typeof s;
class s extends TriggerExecutor<TriggerActionRef, TriggerRef> {
  turnOn: boolean;
  constructor(action: TriggerActionRef, trigger: TriggerRef, turnOn: boolean) { (super(action, trigger), (this.turnOn = turnOn)); }
  execute(_game: unknown, targets: Iterable<unknown>): void {
    for (const target of targets) target instanceof GameObject && target.isBuilding() && target.poweredTrait?.setTurnedOn(this.turnOn);
  }
}
__export_TurnOnOffBuildingExecutor = s;
export { __export_TurnOnOffBuildingExecutor as TurnOnOffBuildingExecutor };
