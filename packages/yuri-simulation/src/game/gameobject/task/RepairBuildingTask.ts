import { BuildingRepairFullEvent, type BuildingRepairFullEventPayload } from '../../event/BuildingRepairFullEvent';
import { BridgeRepairEvent, type BridgeRepairEventPayload } from '../../event/BridgeRepairEvent';
import { UnitConsumedEvent } from '../../event/UnitConsumedEvent';
import { EnterBuildingTask } from './EnterBuildingTask';
import type { MapTilePosition } from '../../map/TileTypes';
import type {
  EnterBuildingGame,
  EnterBuildingTarget,
  EnterBuildingUnit,
} from './EnterBuildingTaskTypes';

export interface RepairOwner { isCombatant(): boolean; }
export interface RepairAgent extends EnterBuildingUnit {
  rules: { engineer: boolean };
  owner: RepairOwner;
}
export interface RepairTarget extends EnterBuildingTarget {
  cabHutTrait?: { canRepairBridge(): boolean; repairBridge(game: RepairGame, owner: RepairOwner): void };
  isDestroyed: boolean;
  rules: { repairable: boolean };
  healthTrait: { health: number; healToFull(agent: RepairAgent, game: RepairGame): void };
  owner: RepairOwner;
  garrisonTrait?: unknown;
  centerTile: MapTilePosition;
}
export interface RepairGame extends EnterBuildingGame<RepairTarget> {
  unspawnObject(agent: RepairAgent): void;
  areFriendly(agent: RepairAgent, target: RepairTarget): boolean;
  events: {
    dispatch(
      event:
        | BridgeRepairEventPayload<RepairOwner, MapTilePosition>
        | BuildingRepairFullEventPayload<RepairTarget, RepairOwner>
        | UnitConsumedEvent<RepairAgent>,
    ): void;
  };
}

let __export_RepairBuildingTask: typeof RepairBuildingTask;
class RepairBuildingTask extends EnterBuildingTask<RepairGame, RepairTarget, RepairAgent> {
  constructor(
    game: RepairGame,
    target: RepairTarget,
    private readonly onEntered?: (agent: RepairAgent) => void,
  ) {
    super(game, target);
  }

  isAllowed(e: RepairAgent): boolean {
    return this.target.cabHutTrait
      ? this.target.cabHutTrait.canRepairBridge()
      : e.rules.engineer &&
          !this.target.isDestroyed &&
          this.target.rules.repairable &&
          this.target.healthTrait.health < 100 &&
          ((!this.target.owner.isCombatant() && !!this.target.garrisonTrait) || this.game.areFriendly(e, this.target));
  }
  onEnter(e: RepairAgent): void {
    (this.game.unspawnObject(e),
      this.target.cabHutTrait
        ? (this.target.cabHutTrait.repairBridge(this.game, e.owner),
          this.game.events.dispatch(new BridgeRepairEvent(e.owner, this.target.centerTile)))
        : (this.target.healthTrait.healToFull(e, this.game),
          this.game.events.dispatch(new BuildingRepairFullEvent(this.target, e.owner))));
    this.game.events.dispatch(new UnitConsumedEvent(e));
    this.onEntered?.(e);
  }
}
__export_RepairBuildingTask = RepairBuildingTask;
export { __export_RepairBuildingTask as RepairBuildingTask };
