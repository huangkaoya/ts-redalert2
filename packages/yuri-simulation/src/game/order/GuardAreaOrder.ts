import { PointerType } from '../../engine/type/PointerType';
import { CallbackTask } from '../gameobject/task/system/CallbackTask';
import { GatherOreTask } from '../gameobject/task/harvester/GatherOreTask';
import type { GatherOreGame } from '../gameobject/task/harvester/GatherOreTaskTypes';
import { ReturnOreTask } from '../gameobject/task/harvester/ReturnOreTask';
import type { ReturnOreGame } from '../gameobject/task/harvester/ReturnOreTaskTypes';
import { MoveTask } from '../gameobject/task/move/MoveTask';
import type { MapTilePosition } from '../map/TileTypes';
import { MoveResult } from '../gameobject/trait/MoveTrait';
import { Order } from './Order';
import { OrderFeedbackType } from './OrderFeedbackType';
import { OrderType } from './OrderType';
import type { CreatedOrderTask } from './OrderFactoryTypes';

interface GuardTarget {
  tile: MapTilePosition;
  obj?: { tileElevation: number };
  getBridge(): unknown;
}

interface GuardSource {
  isUnit(): boolean;
  isVehicle(): boolean;
  isSpawned: boolean;
  owner: unknown;
  rules: { moveToShroud: boolean };
  moveTrait?: { isDisabled(): boolean; lastMoveResult: number };
  harvesterTrait?: { lastOreSite: unknown; isFull(): boolean };
  guardMode: boolean;
}

/**
 * Guard order game: Gather/Return ore + MoveTask + shroud checks.
 * Extends shared harvester games so task construction needs no never bridge.
 */
export type GuardGame = GatherOreGame &
  ReturnOreGame & {
    rules: { general: { closeEnough: number } };
    mapShroudTrait: {
      getCommandShroud(owner: unknown): {
        isShrouded(tile: MapTilePosition, elevation: number | undefined): boolean;
      } | undefined;
    };
  };

export class GuardAreaOrder extends Order<GuardSource, GuardTarget> {
  private readonly game: GuardGame;
  private readonly targeted: boolean;

  constructor(game: GuardGame, targeted: boolean) {
    super(targeted ? OrderType.GuardArea : OrderType.Guard);
    ((this.game = game),
      (this.targeted = targeted),
      (this.getPointerType = (isMinimapHover) =>
        isMinimapHover
          ? this.isAllowed()
            ? PointerType.GuardMini
            : PointerType.NoActionMini
          : this.isAllowed()
            ? PointerType.Guard
            : PointerType.NoMove),
      (this.terminal = !0),
      (this.targetOptional = !targeted),
      (this.minimapAllowed = targeted),
      (this.feedbackType = targeted ? OrderFeedbackType.Move : OrderFeedbackType.None));
  }

  isValid(): boolean {
    const source = this.sourceObject!;
    return (
      source.isUnit() &&
      (!!this.targetOptional || !source.moveTrait!.isDisabled()) &&
      !(
        this.target &&
        this.game.mapShroudTrait.getCommandShroud(source.owner)?.isShrouded(this.target.tile, this.target.obj?.tileElevation) &&
        !source.rules.moveToShroud
      )
    );
  }

  isAllowed(): boolean {
    return !0;
  }

  process(): CreatedOrderTask[] {
    const targetTile = this.targeted ? this.target!.tile : undefined;
    const source = this.sourceObject!;
    const tasks: CreatedOrderTask[] = [];
    if (targetTile) {
      tasks.push(
        new MoveTask(this.game, targetTile, !!this.target!.getBridge(), {
          closeEnoughTiles: this.game.rules.general.closeEnough,
        }),
      );
    }
    if (source.isVehicle() && source.harvesterTrait) {
      tasks.push(
        new CallbackTask(() => {
          source.harvesterTrait!.lastOreSite = undefined;
        }),
        source.harvesterTrait.isFull()
          ? new ReturnOreTask(this.game, undefined, undefined, !0)
          : new GatherOreTask(this.game, undefined, !0),
      );
    } else {
      tasks.push(
        new CallbackTask(() => {
          (targetTile && ![MoveResult.Success, MoveResult.CloseEnough].includes(source.moveTrait?.lastMoveResult as number)) ||
            (source.guardMode = !0);
        }),
      );
    }
    return tasks;
  }
}
