import { PointerType } from '../../engine/type/PointerType';
import { GatherOreTask } from '../gameobject/task/harvester/GatherOreTask';
import { OrderFeedbackType } from './OrderFeedbackType';
import { Order } from './Order';
import { OrderType } from './OrderType';
import type { GatherOrderGame, GatherOrderSource, GatherOrderTarget } from './GatherOrderTypes';
import type { CreatedOrderTask } from './OrderFactoryTypes';

export type { GatherOrderGame, GatherOrderSource, GatherOrderTarget, GatherOrderTile } from './GatherOrderTypes';

let __export_GatherOrder: typeof o;
class o extends Order<GatherOrderSource, GatherOrderTarget> {
  game: GatherOrderGame;

  constructor(e: GatherOrderGame) {
    (super(OrderType.Gather),
      (this.game = e),
      (this.targetOptional = !1),
      (this.feedbackType = OrderFeedbackType.Move));
  }
  getPointerType(e: boolean): PointerType {
    return e ? PointerType.AttackMini : PointerType.AttackNoRange;
  }
  isValid(): boolean {
    return (
      !(
        !this.sourceObject!.isVehicle() ||
        !this.sourceObject!.harvesterTrait ||
        this.sourceObject!.moveTrait.isDisabled() ||
        this.game.mapShroudTrait
          .getCommandShroud(this.sourceObject!.owner)
          ?.isShrouded(this.target!.tile, this.target!.obj?.tileElevation)
      ) && this.target!.isOre
    );
  }
  isAllowed(): boolean {
    return !0;
  }
  process(): CreatedOrderTask[] {
    return [new GatherOreTask(this.game, this.target!.tile, !0)];
  }
}
__export_GatherOrder = o;
export { __export_GatherOrder as GatherOrder };
