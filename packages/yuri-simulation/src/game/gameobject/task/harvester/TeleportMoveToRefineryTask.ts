import { LocomotorType } from '../../../type/LocomotorType';
import { MoveState } from '../../trait/MoveTrait';
import { ZoneType } from '../../unit/ZoneType';
import { MoveTask } from '../move/MoveTask';
import type { MapTilePosition } from '../../../map/TileTypes';
import type {
  TeleportCondition,
  TeleportMoveToRefineryGame,
  TeleportMoveToRefineryMiner,
} from './TeleportMoveToRefineryTaskTypes';
export type {
  TeleportCondition,
  TeleportMoveToRefineryGame,
  TeleportMoveToRefineryMiner,
} from './TeleportMoveToRefineryTaskTypes';

let __export_TeleportMoveToRefineryTask: typeof n;
class n extends MoveTask {
  declare game: TeleportMoveToRefineryGame;
  teleportTile: MapTilePosition;
  teleportCondition: TeleportCondition | undefined;

  constructor(
    e: TeleportMoveToRefineryGame,
    t: MapTilePosition,
    i: MapTilePosition | undefined,
    r: TeleportCondition | undefined,
  ) {
    (super(e, i ?? t, !1, {
      closeEnoughTiles: i ? void 0 : 0,
      strictCloseEnough: !i,
    }),
      (this.teleportTile = t),
      (this.teleportCondition = r));
  }
  onStart(e: TeleportMoveToRefineryMiner): void {
    if ((super.onStart(e), !e.harvesterTrait || e.rules.locomotor !== LocomotorType.Chrono))
      throw new Error(`Vehicle ${e.name} is not a chrono miner`);
  }
  onTick(e: TeleportMoveToRefineryMiner): boolean {
    return (
      !e.moveTrait.isDisabled() &&
      (!(
        this.isCancelling() ||
        e.moveTrait.moveState !== MoveState.ReachedNextWaypoint ||
        e.tile === this.teleportTile ||
        !this.tryTeleportToRefinery(e)
      ) ||
        (!0 === super.onTick(e) &&
          (this.isCancelling() || e.tile === this.teleportTile || this.tryTeleportToRefinery(e), !0)))
    );
  }
  tryTeleportToRefinery(e: TeleportMoveToRefineryMiner): boolean {
    return (
      (!this.teleportCondition || !1 !== this.teleportCondition(e, this.teleportTile)) &&
      !this.game.map.terrain.findObstacles(
        {
          tile: this.teleportTile,
          onBridge: void 0,
        },
        e,
      ).length &&
      (e.moveTrait.teleportUnitToTile(this.teleportTile, void 0, !0, !0, this.game),
      e.zone === ZoneType.Air && ((e.zone = ZoneType.Ground), (e.position.tileElevation = 0)),
      !0)
    );
  }
}
__export_TeleportMoveToRefineryTask = n;
export { __export_TeleportMoveToRefineryTask as TeleportMoveToRefineryTask };
