import { PointerType } from '../../engine/type/PointerType';
import { CallbackTask } from '../gameobject/task/system/CallbackTask';
import { LocomotorType } from '../type/LocomotorType';
import { Order } from './Order';
import { OrderType } from './OrderType';

interface StopOrderGame {}

interface StopOrderSource {
  isSpawned: boolean;
  rules: { locomotor: LocomotorType };
  moveTrait: { speedPenalty: number };
  rallyTrait?: { getRallyPoint(): unknown };
  unitRepairTrait?: { resetRallyPoint(source: StopOrderSource, game: StopOrderGame): void };
  factoryTrait?: { resetRallyPoint(source: StopOrderSource, game: StopOrderGame): void };
  isTechno(): boolean;
  isUnit(): boolean;
  isBuilding(): boolean;
}

let __export_StopOrder: typeof o;
class o extends Order<StopOrderSource, undefined> {
  game: StopOrderGame;

  constructor(game: StopOrderGame) {
    (super(OrderType.Stop), (this.game = game), (this.getPointerType = () => PointerType.NoAction));
  }
  isValid(): boolean {
    return this.sourceObject!.isTechno();
  }
  isAllowed(): boolean {
    return !0;
  }
  process() {
    return [
      new CallbackTask<StopOrderSource>((source) => {
        !source.isUnit() ||
          (source.rules.locomotor !== LocomotorType.Vehicle && source.rules.locomotor !== LocomotorType.Ship) ||
          (source.moveTrait.speedPenalty = 0);
      }),
    ];
  }
  onAdd(sourceObjects: StopOrderSource[], target: undefined): boolean {
    let source = this.sourceObject!;
    return (
      target ||
        !sourceObjects.length ||
        !source.isUnit() ||
        (source.rules.locomotor !== LocomotorType.Vehicle && source.rules.locomotor !== LocomotorType.Ship) ||
        (source.moveTrait.speedPenalty = 0.5),
      source.isBuilding() &&
        source.rallyTrait?.getRallyPoint() &&
        (source.unitRepairTrait?.resetRallyPoint(source, this.game), source.factoryTrait?.resetRallyPoint(source, this.game)),
      !0
    );
  }
}
__export_StopOrder = o;
export { __export_StopOrder as StopOrder };
