import { AttackTask } from '../task/AttackTask';
import { MoveTask } from '../task/move/MoveTask';
import type { MoveTaskGame } from '../task/move/MoveTaskTypes';
import {
  RangeHelper,
  type RangeGameObject,
  type RangeLocation,
  type RangeRules,
  type RangeTileOccupation,
  type RangeWeapon,
} from '../unit/RangeHelper';
import { AttackState } from './AttackTrait';
import type { MapTilePosition3d } from '../../map/TileTypes';
import { NotifyTick } from './interface/NotifyTick';

export interface SpawnLinkTargetObject {}
export interface SpawnLinkTarget {
  obj?: SpawnLinkTargetObject;
  tile: MapTilePosition3d;
  equals(target: SpawnLinkTarget): boolean;
}
export interface SpawnLinkWeapon extends RangeWeapon {
  rules: RangeWeapon['rules'] & { spawner: boolean };
  targeting: {
    canTarget(object: SpawnLinkTargetObject | undefined, tile: MapTilePosition3d, game: SpawnLinkGame, force: boolean, manual: boolean): boolean;
  };
}
export interface SpawnLinkMoveTask {
  cancel(): void;
  updateTarget(tile: MapTilePosition3d, toBridge: boolean): void;
}
export interface SpawnLinkTask {
  cancel(): void;
  requestTargetUpdate(target: SpawnLinkTarget): void;
}
export interface SpawnLinkChild {
  tile: MapTilePosition3d;
  ammo: number;
  attackTrait?: {
    currentTarget?: SpawnLinkTarget;
    attackState: number;
    createAttackTask(
      game: SpawnLinkGame,
      object: SpawnLinkTargetObject | undefined,
      tile: MapTilePosition3d,
      weapon: SpawnLinkWeapon,
      options: { force: boolean },
    ): unknown;
  };
  primaryWeapon?: SpawnLinkWeapon;
  unitOrderTrait: {
    getCurrentTask(): SpawnLinkTask | SpawnLinkMoveTask | undefined;
    cancelAllTasks(): void;
    addTask(task: unknown): void;
  };
}
export type SpawnLinkParent = RangeGameObject & {
  tile: MapTilePosition3d;
  onBridge: boolean;
  attackTrait?: { currentTarget?: SpawnLinkTarget };
  armedTrait?: { getWeapons(): SpawnLinkWeapon[] };
  isUnit(): boolean;
  unitOrderTrait: { getCurrentTask(): unknown };
};
export interface SpawnLinkGame extends MoveTaskGame {
  map: MoveTaskGame['map'] & { tileOccupation: RangeTileOccupation };
  rules: RangeRules;
}

let __export_SpawnLinkTrait: typeof r;
class r {
  parent: SpawnLinkParent | undefined;
  setParent(e: SpawnLinkParent): void {
    this.parent = e;
  }
  getParent(): SpawnLinkParent | undefined {
    return this.parent;
  }
  [NotifyTick.onTick](r: SpawnLinkChild, s: SpawnLinkGame): void {
    if (this.parent && r.attackTrait && r.primaryWeapon) {
      const e = this.parent.attackTrait?.currentTarget;
      const t = r.unitOrderTrait.getCurrentTask();
      const i = new RangeHelper(s.map.tileOccupation);
      const a = this.parent.armedTrait?.getWeapons().find((weapon) => weapon.rules.spawner);
      r.ammo &&
      !(e && r.attackTrait.currentTarget
        ? e.equals(r.attackTrait.currentTarget)
        : e === r.attackTrait.currentTarget ||
          (!e &&
            this.parent.isUnit() &&
            (this.parent.unitOrderTrait.getCurrentTask() instanceof MoveTask ||
              this.parent.unitOrderTrait.getCurrentTask() instanceof AttackTask))) &&
      (!e || (a && i.isInWeaponRange(this.parent, (e.obj ?? e.tile) as RangeLocation, a, s.rules)))
        ? e && r.primaryWeapon.targeting.canTarget(e.obj, e.tile, s, !0, !1)
          ? !t || t instanceof MoveTask
            ? (r.unitOrderTrait.cancelAllTasks(),
              r.unitOrderTrait.addTask(
                r.attackTrait.createAttackTask(s, e.obj, e.tile, r.primaryWeapon, {
                  force: !0,
                }),
              ))
            : r.attackTrait.attackState !== AttackState.Idle && (t as SpawnLinkTask).requestTargetUpdate(e)
          : t
            ? t instanceof MoveTask || (t as SpawnLinkTask).cancel()
            : this.tryMoveToParent(r, this.parent, s)
        : this.tryMoveToParent(r, this.parent, s);
    }
  }
  tryMoveToParent(t: SpawnLinkChild, i: SpawnLinkParent, r: SpawnLinkGame): void {
    if (t.tile !== i.tile) {
      const e = t.unitOrderTrait.getCurrentTask();
      e
        ? e instanceof MoveTask && (e as SpawnLinkMoveTask).updateTarget(i.tile, !!i.isUnit() && i.onBridge)
        : t.unitOrderTrait.addTask(
            new MoveTask(r, i.tile, !!i.isUnit() && i.onBridge, {
              closeEnoughTiles: 0,
              strictCloseEnough: !0,
            }),
          );
    }
  }
}
__export_SpawnLinkTrait = r;
export { __export_SpawnLinkTrait as SpawnLinkTrait };
