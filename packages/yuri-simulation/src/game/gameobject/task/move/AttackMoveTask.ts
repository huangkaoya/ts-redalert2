import { MovementZone } from '../../../type/MovementZone';
import { MoveState, CollisionState } from '../../trait/MoveTrait';
import { MoveTask } from './MoveTask';
import type { MapTilePosition } from '../../../map/TileTypes';
import type { MoveTaskGame, MoveTaskOptions } from './MoveTaskTypes';
import type { MoveTaskMethodUnit } from './MoveTaskTypes';

type AttackMoveGame = MoveTaskGame;

interface AttackMoveWeapon {
  getCooldownTicks(): number;
}

interface AttackMoveTarget {
  tile: MapTilePosition;
}

type AttackMoveScanResult = { target?: AttackMoveTarget; wallTile?: MapTilePosition; weapon?: AttackMoveWeapon };

interface AttackMoveSource extends MoveTaskMethodUnit {
  rules: { movementZone: MovementZone; balloonHover: boolean; manualReload: boolean };
  ammoTrait?: { ammo: number };
  attackTrait?: {
    isDisabled(): boolean;
    selectDefaultWeapon(source: AttackMoveSource): AttackMoveWeapon | undefined;
    scanForTarget(source: AttackMoveSource, weapon: AttackMoveWeapon, game: AttackMoveGame): AttackMoveScanResult;
    createAttackTask(
      game: AttackMoveGame,
      target: AttackMoveTarget | undefined,
      tile: MapTilePosition,
      weapon: AttackMoveWeapon,
      options: { holdGround: boolean; passive: boolean; nativeWall?: boolean },
    ): unknown;
  };
  moveTrait: {
    moveState: number;
    velocity: { set(x: number, y: number, z: number): unknown };
    currentWaypoint: unknown;
    collisionState: number;
  };
}

let __export_AttackMoveTask: typeof r;
class r extends MoveTask {
  attackPerformed: boolean;
  passedFirstWaypoint: boolean;
  declare isAttackMove: boolean;

  constructor(
    game: AttackMoveGame,
    target: MapTilePosition,
    onBridge: boolean,
    options?: MoveTaskOptions,
  ) {
    (super(game, target, onBridge, options), (this.isAttackMove = !0), (this.attackPerformed = !1), (this.passedFirstWaypoint = !1));
  }
  duplicate(): r {
    return new r(this.game, this.targetTile, this.toBridge, this.options);
  }
  onTick(i: AttackMoveSource): boolean {
    if (
      (i.moveTrait.moveState === MoveState.Moving && (this.passedFirstWaypoint = !0),
      i.moveTrait.moveState === MoveState.ReachedNextWaypoint &&
        i.attackTrait &&
        !i.attackTrait.isDisabled() &&
        (i.rules.movementZone !== MovementZone.Fly || !i.rules.balloonHover) &&
        (!i.ammoTrait || i.ammoTrait.ammo || !i.rules.manualReload) &&
        !this.isCancelling())
    ) {
      let e = i.attackTrait!.selectDefaultWeapon(i);
      if (e && (this.passedFirstWaypoint || (e && !e.getCooldownTicks()))) {
        var r = i.attackTrait!.scanForTarget(i, e, this.game);
        if (r.weapon && (r.target || r.wallTile)) {
          const { target, weapon, wallTile } = r;
          if (!weapon.getCooldownTicks()) {
            const r = i.attackTrait!.createAttackTask(this.game, target, target?.tile ?? wallTile!, weapon, {
              holdGround: !0,
              passive: !0,
              nativeWall: !!wallTile,
            });
            return (
              this.children.push(r),
              (this.useChildTargetLines = !0),
              (this.attackPerformed = !0),
              i.moveTrait.velocity.set(0, 0, 0),
              (i.moveTrait.currentWaypoint = void 0),
              (i.moveTrait.collisionState = CollisionState.Waiting),
              !1
            );
          }
        }
      }
      if (this.attackPerformed) {
        if (!i.isSpawned) {
          if (!this.forceCancel(i)) throw new Error('Force cancel failed');
          return !0;
        }
        ((this.attackPerformed = !1),
          (this.passedFirstWaypoint = !1),
          (this.useChildTargetLines = !1),
          (i.moveTrait.collisionState = CollisionState.Resolved),
          this.updateTarget(this.targetTile, this.toBridge));
      }
    }
    return super.onTick(i);
  }
}
__export_AttackMoveTask = r;
export { __export_AttackMoveTask as AttackMoveTask };
