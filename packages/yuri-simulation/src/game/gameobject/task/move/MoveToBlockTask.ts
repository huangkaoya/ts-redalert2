import { MoveResult } from '../../trait/MoveTrait';
import { Task } from '../system/Task';
import { MoveTask } from './MoveTask';
import type { MapTilePosition } from '../../../map/TileTypes';
import type { MoveTaskGame } from './MoveTaskTypes';

type MoveToBlockGame = MoveTaskGame;

interface MoveToBlockTarget {
  tile: MapTilePosition;
  centerTile: MapTilePosition;
}

interface MoveToBlockSource {
  isSpawned: boolean;
  moveTrait: { lastMoveResult: number };
  attackTrait?: {
    isDisabled(): boolean;
    selectWeaponVersus(source: MoveToBlockSource, target: MoveToBlockTarget, game: MoveToBlockGame, force: boolean): unknown;
    createAttackTask(
      game: MoveToBlockGame,
      target: MoveToBlockTarget,
      tile: MapTilePosition,
      weapon: unknown,
      options: { force: boolean },
    ): Task<MoveToBlockSource>;
  };
}

let __export_MoveToBlockTask: typeof a;
class a extends Task<MoveToBlockSource> {
  game: MoveToBlockGame;
  target: MoveToBlockTarget;
  attackPerformed: boolean;

  constructor(e: MoveToBlockGame, t: MoveToBlockTarget) {
    (super(),
      (this.game = e),
      (this.target = t),
      (this.preventOpportunityFire = !1),
      (this.useChildTargetLines = !0),
      (this.attackPerformed = !1));
  }
  onStart(e: MoveToBlockSource): void {
    this.children.push(
      new MoveTask(this.game, this.target.centerTile, !1, {
        closeEnoughTiles: 1,
        pathFinderIgnoredBlockers: [this.target],
        stopOnBlocker: this.target,
      }),
    );
  }
  onTick(e: MoveToBlockSource): boolean {
    if (this.attackPerformed || this.isCancelling() || !e.attackTrait || e.attackTrait.isDisabled()) return !0;
    if (e.moveTrait.lastMoveResult !== MoveResult.CloseEnough) return !0;
    var t = e.attackTrait.selectWeaponVersus(e, this.target, this.game, !0);
    return (
      !t ||
      (this.children.push(
        e.attackTrait.createAttackTask(this.game, this.target, this.target.tile, t, {
          force: !0,
        }),
      ),
      !(this.attackPerformed = !0))
    );
  }
}
__export_MoveToBlockTask = a;
export { __export_MoveToBlockTask as MoveToBlockTask };
