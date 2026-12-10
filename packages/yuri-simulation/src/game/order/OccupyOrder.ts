import { PointerType } from '../../engine/type/PointerType';
import { EnterRecyclerTask } from '../gameobject/task/EnterRecyclerTask';
import type { RecyclerAgent, RecyclerGame, RecyclerTarget } from '../gameobject/task/EnterRecyclerTask';
import { EnterHospitalTask } from '../gameobject/task/EnterHospitalTask';
import type {
  EnterHospitalGame,
  EnterHospitalTile,
  HospitalTarget,
  HospitalUnit,
} from '../gameobject/task/EnterHospitalTask';
import {
  GarrisonBuildingTask,
  type GarrisonAgent,
  type GarrisonGame,
  type GarrisonOwner,
  type GarrisonTarget,
} from '../gameobject/task/GarrisonBuildingTask';
import {
  InfiltrateBuildingTask,
  type InfiltrateAgent,
  type InfiltrateGame,
  type InfiltrateTarget,
} from '../gameobject/task/InfiltrateBuildingTask';
import { RangeHelper } from '../gameobject/unit/RangeHelper';
import { LocomotorType } from '../type/LocomotorType';
import { MovementZone } from '../type/MovementZone';
import { Order } from './Order';
import { OrderFeedbackType } from './OrderFeedbackType';
import { OrderType } from './OrderType';

/**
 * Occupy source: enter-* agents with a single owner/moveTrait/tile surface.
 * `tile` is {@link EnterHospitalTile} (has z) so Hospital + RangeBuildingLike both work.
 */
export interface OccupySource
  extends Omit<GarrisonAgent, 'owner' | 'moveTrait' | 'tile' | 'rules' | 'isInfantry'>,
    Omit<RecyclerAgent, 'owner' | 'rules' | 'moveTrait' | 'tile'>,
    Omit<InfiltrateAgent, 'rules' | 'moveTrait' | 'tile'>,
    Omit<HospitalUnit, 'rules' | 'moveTrait' | 'tile'> {
  owner: GarrisonOwner;
  tile: EnterHospitalTile;
  moveTrait: HospitalUnit['moveTrait'];
  mindControllerTrait?: { isActive(): boolean };
  rules: RecyclerAgent['rules'] &
    InfiltrateAgent['rules'] &
    HospitalUnit['rules'] & {
      occupier: boolean;
    };
  isUnit(): boolean;
}

/**
 * Occupy target: enter-* building contracts with optional garrison discriminant
 * so process() can narrow into GarrisonBuildingTask vs InfiltrateBuildingTask.
 * Tile is hospital/move tile (superset of MapTilePosition) for unique identity.
 */
export interface OccupyTarget
  extends Omit<GarrisonTarget, 'garrisonTrait' | 'rules' | 'tile' | 'buildStatus' | 'warpedOutTrait'>,
    Omit<RecyclerTarget, 'rules' | 'tile' | 'owner'>,
    Omit<InfiltrateTarget, 'rules' | 'tile'>,
    Omit<HospitalTarget, 'tile'> {
  owner: GarrisonOwner;
  tile: EnterHospitalTile;
  isSpawned: boolean;
  garrisonTrait?: GarrisonTarget['garrisonTrait'];
  rules: RecyclerTarget['rules'] &
    InfiltrateTarget['rules'] & {
      maxNumberOccupants: number;
    };
}

/**
 * Occupy order game: intersection of enter-* task games + sell/friendly checks.
 */
export type OccupyGame = GarrisonGame &
  RecyclerGame &
  InfiltrateGame &
  EnterHospitalGame & {
    sellTrait: { computeRefundValue(source: OccupySource): number };
    areFriendly(source: OccupySource, target: OccupyTarget): boolean;
  };

interface OccupyOrderTarget {
  obj?: OccupyTarget;
}

interface OccupyTask {
  target: OccupyTarget | GarrisonTarget | RecyclerTarget | InfiltrateTarget | HospitalTarget;
  isCancelling(): boolean;
}

type OccupyGarrisonTarget = OccupyTarget & { garrisonTrait: NonNullable<OccupyTarget['garrisonTrait']> };

function isOccupyGarrisonTarget(target: OccupyTarget): target is OccupyGarrisonTarget {
  return !!target.garrisonTrait;
}

export class OccupyOrder extends Order<OccupySource, OccupyOrderTarget> {
  private readonly game: OccupyGame;

  constructor(game: OccupyGame) {
    (super(OrderType.Occupy), (this.game = game), (this.targetOptional = false), (this.terminal = true), (this.feedbackType = OrderFeedbackType.Capture));
  }

  getPointerType(isMinimapHover: boolean): PointerType {
    return isMinimapHover
      ? this.isAllowed()
        ? PointerType.OccupyMini
        : PointerType.NoActionMini
      : this.isAllowed()
        ? PointerType.Occupy
        : PointerType.NoOccupy;
  }

  isValid(): boolean {
    const target = this.target!.obj;
    const source = this.sourceObject!;
    if (!target?.isSpawned || !target.isBuilding() || !source.isUnit()) return false;
    return (
      this.isUnitRecycle(source, target) ||
      (source.isInfantry() &&
        (target.isBuilding() && target.hospitalTrait
          ? this.game.areFriendly(source, target) && source.isInfantry()
          : target.garrisonTrait
            ? target.garrisonTrait.canBeOccupied() &&
              source.rules.occupier &&
              !(target.garrisonTrait.units.length && target.garrisonTrait.units[0].owner !== source.owner) &&
              !source.mindControllableTrait?.isActive() &&
              !source.mindControllerTrait?.isActive()
            : !(!target.rules.spyable || !source.rules.infiltrate || this.game.areFriendly(source, target))))
    );
  }

  isUnitRecycle(source: OccupySource, target: OccupyTarget): boolean {
    return source.owner === target.owner && ((source.isInfantry() && target.rules.cloning) || target.rules.grinding) && !source.rules.engineer;
  }

  isAllowed(): boolean {
    const target = this.target!.obj!;
    const source = this.sourceObject!;
    return this.isUnitRecycle(source, target)
      ? source.rules.movementZone !== MovementZone.Fly &&
          source.rules.locomotor !== LocomotorType.Chrono &&
          0 < this.game.sellTrait.computeRefundValue(source)
      : target.hospitalTrait
        ? source.healthTrait.health < 100 && source.rules.movementZone !== MovementZone.Fly
        : !target.garrisonTrait || target.garrisonTrait.units.length < target.rules.maxNumberOccupants;
  }

  process(): OccupyTask[] {
    const target = this.target!.obj!;
    const source = this.sourceObject!;
    if (this.isUnitRecycle(source, target)) {
      return [new EnterRecyclerTask(this.game, target)];
    }
    if (target.hospitalTrait) {
      return [new EnterHospitalTask(this.game, target)];
    }
    if (isOccupyGarrisonTarget(target)) {
      return [new GarrisonBuildingTask(this.game, target)];
    }
    return [new InfiltrateBuildingTask(this.game, target)];
  }

  onAdd(tasks: unknown[], queued: unknown): boolean {
    if (!queued) {
      const task = tasks.find(
        (candidate): candidate is OccupyTask => candidate instanceof GarrisonBuildingTask || candidate instanceof InfiltrateBuildingTask,
      );
      const target = this.target!.obj!;
      if (this.isValid() && this.isAllowed() && task && !task.isCancelling() && task.target === target)
        if (
          new RangeHelper(this.game.map.tileOccupation).isInTileRange(
            this.sourceObject!,
            target,
            0,
            Math.SQRT2,
          )
        )
          return false;
    }
    return true;
  }
}
