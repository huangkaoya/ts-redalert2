import { PointerType } from '../../../../engine/type/PointerType';
import { Coords } from '../../../../game/Coords';
import { isNotNullOrUndefined } from '../../../../util/typeGuard';
import { EventDispatcher } from '../../../../util/event';
import type { EventLike } from '../../../../util/event';
import { MoveOrder } from '../../../../game/order/MoveOrder';
import { orderPriorities } from '../../../../game/order/orderPriorities';
import { RepeatCaptureOrder } from '../../../../game/order/RepeatCaptureOrder';
import { OrderFactory } from '../../../../game/order/OrderFactory';
import { AttackOrder } from '../../../../game/order/AttackOrder';
import { Target } from '../../../../game/Target';
import type { TargetTileOccupation } from '../../../../game/Target';
import { AttackMoveOrder } from '../../../../game/order/AttackMoveOrder';
import { OrderFeedbackType } from '../../../../game/order/OrderFeedbackType';
import { GuardAreaOrder } from '../../../../game/order/GuardAreaOrder';
import type { CreatedOrder } from '../../../../game/order/OrderFactoryTypes';
import type { MoveOrderSelection } from '../../../../game/order/MoveOrderTypes';
import type { InteractiveUnitSelectionHandler } from './UnitSelectionTypes';
import type {
  DefaultActionAudioVisualRules,
  DefaultActionFactoryGame,
  DefaultActionFactoryMap,
  DefaultActionFactoryPlayer,
  DefaultActionHoveredObject,
  DefaultActionKeyboardModifiers,
  DefaultActionObject,
  DefaultActionOrderEvent,
  DefaultActionRenderableManager,
} from './DefaultActionHandlerTypes';

export type {
  DefaultActionAudioVisualRules,
  DefaultActionFactoryGame,
  DefaultActionFactoryMap,
  DefaultActionFactoryPlayer,
  DefaultActionHoveredObject,
  DefaultActionKeyboardModifiers,
  DefaultActionObject,
  DefaultActionOrderEvent,
  DefaultActionRenderableManager,
} from './DefaultActionHandlerTypes';

type ActionPlayer = DefaultActionFactoryPlayer;
type ActionObject = DefaultActionObject;
type ActionGame = DefaultActionFactoryGame;
type ActionMap = DefaultActionFactoryMap;
type HoveredObject = DefaultActionHoveredObject;
type KeyboardModifiers = DefaultActionKeyboardModifiers;

type DefaultOrder = CreatedOrder & {
  sourceObject: ActionObject | undefined;
  getPointerType(isMinimapHover: boolean, selected?: ActionObject[]): PointerType;
  set(sourceObject: ActionObject, target: OrderTarget): DefaultOrder;
};

type OrderTarget = InstanceType<typeof Target>;

/** Unique order ctor bridge — same shape as WorldInteractionFactory.constructInteraction. */
function constructOrder(
  Ctor: new (...args: any[]) => object,
  ...args: any[]
): DefaultOrder {
  return new Ctor(...args) as DefaultOrder;
}

class SelectAction {
  private force = false;
  private allowTypeSelect = false;

  constructor(
    private readonly game: ActionGame,
    private readonly unitSelectionHandler: InteractiveUnitSelectionHandler<ActionObject>,
    private readonly currentPlayer: ActionPlayer | undefined,
    private readonly toggleSelect = false,
  ) {}

  setForce(force: boolean): this {
    this.force = force;
    return this;
  }

  setTypeSelect(allowTypeSelect: boolean): this {
    this.allowTypeSelect = allowTypeSelect;
    return this;
  }

  getPointerType(): PointerType {
    return PointerType.Select;
  }

  isAllowed(): boolean {
    return true;
  }

  isValidTarget(target: ActionObject | undefined): boolean {
    if (!target?.isTechno()) return false;
    if (
      this.currentPlayer &&
      (target.isInfantry() || target.isVehicle()) &&
      target.disguiseTrait?.hasTerrainDisguise() &&
      !this.game.alliances.haveSharedIntel(this.currentPlayer, target.owner)
    )
      return false;
    const selected = this.unitSelectionHandler.getSelectedUnits();
    const firstSelected = selected[0];
    return (
      !(
        !this.toggleSelect &&
        selected.some((unit) => unit.isUnit()) &&
        this.currentPlayer &&
        !this.currentPlayer.isObserver &&
        firstSelected &&
        target.isTechno() &&
        !this.game.areFriendly(firstSelected, target) &&
        firstSelected.owner.isControlledBy(this.currentPlayer)
      ) &&
      target.rules.selectable &&
      (this.toggleSelect || this.force || (this.allowTypeSelect && selected.length === 1 && selected[0] === target) || !selected.includes(target))
    );
  }

  execute(target: ActionObject): void {
    if (this.allowTypeSelect) {
      const selected = this.unitSelectionHandler.getSelectedUnits();
      if (selected.length === 1 && selected[0] === target) {
        this.unitSelectionHandler.selectByType();
        return;
      }
    }
    if (this.toggleSelect) this.unitSelectionHandler.toggleSelection(target);
    else this.unitSelectionHandler.selectSingleUnit(target);
  }
}

export enum ActionFilter {
  All,
  SelectOnly,
  NoSelect,
}

export class DefaultActionHandler {
  private readonly _onOrder = new EventDispatcher<DefaultActionOrderEvent, DefaultActionHandler>();
  private selectAction!: SelectAction;
  private selectToggleAction: SelectAction | undefined;
  private forceMoveAction: DefaultOrder | undefined;
  private forceAttackAction: DefaultOrder | undefined;
  private attackMoveAction: DefaultOrder | undefined;
  private guardAreaAction: DefaultOrder | undefined;
  private defaultActions: Array<DefaultOrder | SelectAction> = [];
  private specialActions: Array<DefaultOrder | SelectAction> = [];
  private currentTarget: OrderTarget | undefined;
  private currentSelected: ActionObject[] | undefined;
  private mostSignificantAction: DefaultOrder | SelectAction | undefined;

  get onOrder(): EventLike<DefaultActionOrderEvent, DefaultActionHandler> {
    return this._onOrder.asEvent();
  }

  static factory(
    renderableManager: DefaultActionRenderableManager,
    unitSelection: MoveOrderSelection,
    unitSelectionHandler: InteractiveUnitSelectionHandler<ActionObject>,
    currentPlayer: ActionPlayer | undefined,
    map: ActionMap,
    game: ActionGame,
    audioVisualRules: DefaultActionAudioVisualRules,
  ): DefaultActionHandler {
    const handler = new DefaultActionHandler(renderableManager, currentPlayer, audioVisualRules, map.tileOccupation);
    const selectAction = new SelectAction(game, unitSelectionHandler, currentPlayer);
    handler.selectAction = selectAction;
    if (currentPlayer && !currentPlayer.isObserver) {
      handler.defaultActions = [
        ...orderPriorities.map((orderType) => new OrderFactory(game, map).create(orderType, unitSelection) as DefaultOrder),
        selectAction,
        constructOrder(MoveOrder, game, map, unitSelection),
      ];
      handler.selectToggleAction = new SelectAction(game, unitSelectionHandler, currentPlayer, true);
      handler.forceMoveAction = constructOrder(MoveOrder, game, map, unitSelection, true);
      handler.forceAttackAction = constructOrder(AttackOrder, game, { forceAttack: true });
      handler.attackMoveAction = constructOrder(AttackMoveOrder, game, map);
      handler.guardAreaAction = constructOrder(GuardAreaOrder, game, true);
      handler.specialActions = [
        handler.selectToggleAction,
        handler.forceMoveAction,
        handler.forceAttackAction,
        handler.attackMoveAction,
        handler.guardAreaAction,
      ];
    } else {
      handler.defaultActions = [selectAction];
      handler.specialActions = [];
    }
    return handler;
  }

  constructor(
    private readonly renderableManager: DefaultActionRenderableManager,
    private readonly currentPlayer: ActionPlayer | undefined,
    private readonly audioVisualRules: DefaultActionAudioVisualRules,
    private readonly tileOccupation: TargetTileOccupation,
  ) {}

  private createOrderTarget(hover: HoveredObject): OrderTarget {
    return new Target(hover.gameObject, hover.tile, this.tileOccupation);
  }

  private getDefaultAction(
    sourceObject: ActionObject | undefined,
    selected: ActionObject[],
    hover: HoveredObject,
    target: OrderTarget,
    filter: ActionFilter,
    force: boolean,
    allowTypeSelect: boolean,
    keyboardEvent: KeyboardModifiers | undefined,
    minimap: boolean,
  ): DefaultOrder | SelectAction | undefined {
    const hoveredObject = hover.gameObject;
    const selectAction = this.selectAction.setForce(force).setTypeSelect(false);
    if (!sourceObject || !sourceObject.owner.isControlledBy(this.currentPlayer) || sourceObject.rules.spawned)
      return !minimap && filter !== ActionFilter.NoSelect && selectAction.isValidTarget(hoveredObject) ? selectAction : undefined;
    if (filter !== ActionFilter.NoSelect && !minimap && keyboardEvent?.shiftKey && !keyboardEvent.ctrlKey && this.selectToggleAction?.isValidTarget(hoveredObject))
      return this.selectToggleAction;
    if (filter === ActionFilter.SelectOnly)
      return !minimap && selectAction.setTypeSelect(allowTypeSelect).isValidTarget(hoveredObject) ? selectAction : undefined;
    const allWarpedOut = selected.every((unit) => unit.warpedOutTrait.isActive());
    if (keyboardEvent?.ctrlKey && !allWarpedOut) {
      if (keyboardEvent.shiftKey) {
        if (this.attackMoveAction?.set(sourceObject, target).isValid()) return this.attackMoveAction;
      } else if (keyboardEvent.altKey) {
        if (this.guardAreaAction?.set(sourceObject, target).isValid()) return this.guardAreaAction;
      } else if (this.forceAttackAction?.set(sourceObject, target).isValid()) return this.forceAttackAction;
    }
    if (keyboardEvent?.altKey && !allWarpedOut && this.forceMoveAction?.set(sourceObject, target).isValid()) return this.forceMoveAction;
    for (const action of this.defaultActions) {
      if (action instanceof SelectAction) {
        if (filter !== ActionFilter.NoSelect && !minimap && action.setForce(force).setTypeSelect(false).isValidTarget(hoveredObject)) return action;
      } else if (!allWarpedOut && (!minimap || action.minimapAllowed) && !(action.singleSelectionRequired && selected.length > 1)) {
        if (action.set(sourceObject, target).isValid()) return action;
      }
    }
    return minimap && !allWarpedOut && this.forceMoveAction?.set(sourceObject, target).isValid() ? this.forceMoveAction : undefined;
  }

  private updateMostSignificantAction(
    selected: ActionObject[],
    hover: HoveredObject,
    target: OrderTarget,
    filter: ActionFilter,
    force: boolean,
    allowTypeSelect: boolean,
    keyboardEvent: KeyboardModifiers | undefined,
    minimap: boolean,
  ): DefaultOrder | SelectAction | undefined {
    if (!selected.length) return this.getDefaultAction(undefined, selected, hover, target, filter, force, allowTypeSelect, keyboardEvent, minimap);
    const candidates = selected
      .map((unit) => {
        const action = this.getDefaultAction(unit, selected, hover, target, filter, force, allowTypeSelect, keyboardEvent, minimap);
        return action ? { unit, action } : undefined;
      })
      .filter(isNotNullOrUndefined);
    if (!candidates.length) return undefined;
    return candidates.reduce<DefaultOrder | SelectAction | undefined>((best, candidate) =>
      !best ||
      this.specialActions.includes(candidate.action as DefaultOrder) ||
      this.defaultActions.indexOf(candidate.action) < this.defaultActions.indexOf(best) ||
      (!(best instanceof SelectAction) &&
        best.sourceObject!.rules.leadershipRating < candidate.unit.rules.leadershipRating &&
        this.defaultActions.indexOf(candidate.action) === this.defaultActions.indexOf(best))
        ? candidate.action instanceof SelectAction
          ? candidate.action
          : candidate.action.set(candidate.unit, target)
        : best,
      undefined,
    );
  }

  getPointerType(minimap: boolean): PointerType {
    if (this.mostSignificantAction instanceof SelectAction) return this.mostSignificantAction.getPointerType();
    if (!this.currentSelected || !this.mostSignificantAction) return minimap ? PointerType.Mini : PointerType.Default;
    if (!this.mostSignificantAction.isAllowed()) {
      const sourceObject = this.mostSignificantAction.sourceObject!;
      for (const unit of this.currentSelected) {
        this.mostSignificantAction.set(unit, this.currentTarget!);
        if (this.mostSignificantAction.isValid() && this.mostSignificantAction.isAllowed()) return this.mostSignificantAction.getPointerType(minimap, this.currentSelected);
      }
      this.mostSignificantAction.set(sourceObject, this.currentTarget!);
    }
    return this.mostSignificantAction.getPointerType(minimap, this.currentSelected);
  }

  update(hover: HoveredObject, selected: ActionObject[], force: boolean, keyboardEvent: KeyboardModifiers | undefined, minimap = false): void {
    const target = (this.currentTarget = this.createOrderTarget(hover));
    this.currentSelected = selected;
    this.mostSignificantAction = this.updateMostSignificantAction(selected, hover, target, ActionFilter.All, force, false, keyboardEvent, minimap);
  }

  execute(
    hover: HoveredObject,
    selected: ActionObject[],
    filter: ActionFilter,
    force: boolean,
    allowTypeSelect: boolean,
    keyboardEvent: KeyboardModifiers | undefined,
    minimap = false,
  ): boolean {
    const target = (this.currentTarget = this.createOrderTarget(hover));
    this.currentSelected = selected;
    this.mostSignificantAction = this.updateMostSignificantAction(selected, hover, target, filter, force, allowTypeSelect, keyboardEvent, minimap);
    if (!this.mostSignificantAction) return false;
    const allowed = this.mostSignificantAction.isAllowed();
    if (allowed) {
      if (
        this.mostSignificantAction instanceof MoveOrder ||
        (this.mostSignificantAction instanceof AttackMoveOrder && !target.obj?.isTechno()) ||
        this.mostSignificantAction instanceof GuardAreaOrder
      )
        this.renderableManager.createTransientAnim(this.audioVisualRules.moveFlash, (renderable) => {
          renderable.setPosition(
            Coords.tile3dToWorld(target.tile.rx + 0.5, target.tile.ry + 0.5, target.tile.z + (target.getBridge()?.tileElevation ?? 0)),
          );
        });
      else if (!(this.mostSignificantAction instanceof SelectAction) && !selected.includes(hover.gameObject!)) hover.entity?.highlight?.();
    }
    if (this.mostSignificantAction instanceof SelectAction) this.mostSignificantAction.execute(hover.gameObject!);
    else {
      let orderTarget = target;
      if (this.mostSignificantAction instanceof RepeatCaptureOrder) {
        const facility = this.mostSignificantAction.getFacility();
        if (!facility) return false;
        orderTarget = new Target(facility as unknown as ActionObject, facility.tile, this.tileOccupation);
      }
      this._onOrder.dispatch(this, {
        orderType: this.mostSignificantAction.orderType,
        terminal: this.mostSignificantAction.terminal,
        feedbackType: allowed ? this.mostSignificantAction.feedbackType : OrderFeedbackType.None,
        feedbackUnit: allowed ? this.mostSignificantAction.sourceObject : undefined,
        target: orderTarget,
      });
    }
    return true;
  }
}
