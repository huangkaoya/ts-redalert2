import { Vector2 } from '../../math/Vector2';
import { bresenham } from '../../../util/bresenham';
import { isNotNullOrUndefined } from '../../../util/typeGuard';
import { MoveTask } from '../task/move/MoveTask';
import type { MoveTaskGame } from '../task/move/MoveTaskTypes';
import { CallbackTask } from '../task/system/CallbackTask';
import { TaskGroup } from '../task/system/TaskGroup';
import type { MapTilePosition3d } from '../../map/TileTypes';
import type { NeutralPlayer } from '../../EconomyTypes';
import { NotifyTick } from './interface/NotifyTick';

export interface UnlandableTaskQueue {
  isIdle(): boolean;
  addTask(task: unknown): void;
}
export interface UnlandableObject {
  isSpawned: boolean;
  owner: NeutralPlayer;
  name: string;
  tile: MapTilePosition3d;
  unitOrderTrait: UnlandableTaskQueue;
}
export interface UnlandableGame extends MoveTaskGame {
  rules: { general: { paradrop: { paradropPlane: string } } };
  map: MoveTaskGame['map'] & {
    tiles: {
      getMapSize(): { width: number; height: number };
      getByMapCoords(x: number, y: number): MapTilePosition3d | undefined;
    };
  };
  generateRandom(): number;
  unspawnObject(object: UnlandableObject): void;
}

let __export_UnlandableTrait: typeof c;
class c {
  enabled: boolean;
  constructor() {
    this.enabled = !0;
  }
  setEnabled(e: boolean): void {
    this.enabled = e;
  }
  [NotifyTick.onTick](e: UnlandableObject, t: UnlandableGame): void {
    let i: MapTilePosition3d;
    this.enabled &&
      (e.owner.isNeutral || e.name === t.rules.general.paradrop.paradropPlane) &&
      e.unitOrderTrait.isIdle() &&
      ((i = this.chooseExitTile(e.tile, t)),
      e.unitOrderTrait.addTask(
        new TaskGroup<UnlandableObject>(
          new MoveTask(t, i, !1, {
            allowOutOfBoundsTarget: !0,
          }),
          new CallbackTask<UnlandableObject>((unit) => t.unspawnObject(unit)),
        ).setCancellable(!1),
      ));
  }
  chooseExitTile(e: MapTilePosition3d, t: UnlandableGame): MapTilePosition3d {
    const i = t.map.tiles.getMapSize();
    const r =
      0.5 < t.generateRandom()
        ? new Vector2(Math.floor(i.width / 2), 0)
        : new Vector2(0, Math.floor(i.height / 2));
    const s = new Vector2(e.rx, e.ry);
    const a = bresenham(s.x, s.y, r.x, r.y)
      .map((e) => t.map.tiles.getByMapCoords(e.x, e.y))
      .filter(isNotNullOrUndefined);
    if (!a.length) throw new Error('No valid exit tile found');
    return a[a.length - 1];
  }
}
__export_UnlandableTrait = c;
export { __export_UnlandableTrait as UnlandableTrait };
