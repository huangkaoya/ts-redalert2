import { Order } from './Order';
import { OrderType } from './OrderType';
import { PointerType } from '../../engine/type/PointerType';
import { BuildStatus } from '../gameobject/Building';
import { ReturnOreTask } from '../gameobject/task/harvester/ReturnOreTask';
import { OrderFeedbackType } from './OrderFeedbackType';
import { MoveToDockTask } from '../gameobject/task/MoveToDockTask';
import { MovementZone } from '../type/MovementZone';
import type { DockOrderBuilding, DockOrderGame, DockTargetRef, DockUnit } from './DockOrderTypes';
import type { CreatedOrderTask } from './OrderFactoryTypes';

export type { DockOrderBuilding, DockOrderGame, DockTargetRef, DockUnit } from './DockOrderTypes';

let __export_DockOrder: typeof c;
class c extends Order<DockUnit, DockTargetRef> {
  private readonly game: DockOrderGame;

  constructor(game: DockOrderGame) {
    super(OrderType.Dock);
    ((this.game = game), (this.targetOptional = !1), (this.feedbackType = OrderFeedbackType.Move));
  }

  getPointerType(isMinimapHover: boolean): PointerType {
    return isMinimapHover ? this.isAllowed() ? PointerType.OccupyMini : PointerType.NoActionMini : this.isAllowed() ? PointerType.Occupy : PointerType.NoOccupy;
  }

  isValid(): boolean {
    const target = this.target!.obj;
    const source = this.sourceObject!;
    if (!target?.isBuilding() || target.isDestroyed || !target.dockTrait || target.buildStatus !== BuildStatus.Ready || !source.isUnit() || target.warpedOutTrait.isActive()) return !1;
    const ordinaryDock = !(target.rules.refinery || target.unitRepairTrait);
    return this.game.areFriendly(source, target) && target.dockTrait.isValidUnitForDock(source) && !target.dockTrait.isDocked(source) && !(target.unitRepairTrait && !source.rules.dock.includes(target.name) && 100 === source.healthTrait.health) && (!ordinaryDock || 0 < (target.dockTrait.getAvailableDockCount() ?? 0) || target.dockTrait.hasReservedDockForUnit(source));
  }

  /**
   * UnitClass::MouseOverObject (gamemd 0x74018D): a MovementZone=Fly vehicle
   * gets NoEnter over any building that answered QueryCanEnter with yes.
   *
   * Not YR: a Landable= one (NightHawk) is let through here by project
   * decision, so it can be serviced at a depot.
   */
  isAllowed(): boolean {
    const source = this.sourceObject!;
    return !(source.isVehicle() && source.rules.movementZone === MovementZone.Fly && !source.rules.landable);
  }

  process(): CreatedOrderTask[] {
    const target = this.target!.obj!;
    const source = this.sourceObject!;
    if (target.rules.refinery && source.isVehicle() && source.harvesterTrait) {
      return [new ReturnOreTask(this.game, target, !0, !0)];
    }
    return [new MoveToDockTask(this.game, target)];
  }
}
__export_DockOrder = c;
export { __export_DockOrder as DockOrder };
