import { Task, type TaskChildSlot } from './system/Task';
import { RangeHelper } from '../unit/RangeHelper';
import { WaitMinutesTask } from './system/WaitMinutesTask';
import { WeaponType } from '../../WeaponType';
import { MoveInWeaponRangeTask } from './move/MoveInWeaponRangeTask';
import { FacingUtil } from '../unit/FacingUtil';
import { TurnTask } from './TurnTask';
import { WaitTicksTask } from './system/WaitTicksTask';
import * as T from '../trait/AttackTrait';
import { GameObject } from '../GameObject';
import { LosHelper } from '../unit/LosHelper';
import { MoveResult } from '../trait/MoveTrait';
import * as S from '../../GameSpeed';
import * as w from '../../Coords';
import { ObjectType } from '../../../engine/type/ObjectType';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import { MovePositionHelper, type MovePositionBridge } from '../unit/MovePositionHelper';
import { ZoneType } from '../unit/ZoneType';
import { MovementZone } from '../../type/MovementZone';
import * as r from './system/TaskStatus';
import { MoveTask } from './move/MoveTask';
import { Vector3 } from '../../math/Vector3';
import { Vector2 } from '../../math/Vector2';
import { isYuriEngine } from '../../yuri/isYuriEngine';
import { hasHostileWall } from '../nativeWalls';
import { isScenarioSessionFromGameOpts } from '../../ai/AiControlPolicy';
import { canGarrisonBuilding } from '../../garrison/GarrisonAdmission';
import { GarrisonBuildingTask, type GarrisonAgent, type GarrisonGame, type GarrisonTarget } from './GarrisonBuildingTask';
import type {
  AttackGame,
  AttackObject,
  AttackOwner,
  AttackPosition,
  AttackTarget,
  AttackTaskOptions,
  AttackTile,
  AttackVector3,
  AttackWeapon,
} from './AttackTaskTypes';
/** Move-in-range child used by AttackTask (real class, not a parallel duck). */
type AttackMoveTask = InstanceType<typeof MoveInWeaponRangeTask>;

function isAttackMoveTask(child: TaskChildSlot): child is AttackMoveTask {
  return child instanceof MoveInWeaponRangeTask;
}

function isMoveTaskChild(child: TaskChildSlot): child is MoveTask {
  return child instanceof MoveTask;
}

export type {
  AttackGame,
  AttackObject,
  AttackOwner,
  AttackPosition,
  AttackTarget,
  AttackTaskOptions,
  AttackTile,
  AttackVector3,
  AttackWeapon,
} from './AttackTaskTypes';

const isAttackObject = (target: AttackObject | AttackTile): target is AttackObject => target instanceof GameObject;

const P = 3;
const I = 11.25;
const k = 4 * I;
class o extends Task<AttackObject> {
    declare forceDropTarget: boolean;
    declare game: AttackGame;
    declare initialIndirectTarget: boolean;
    declare initialSelfPosition: AttackPosition | undefined;
    declare initialTargetOwner: AttackOwner | undefined;
    declare lastInRangeSelfPosition: AttackVector3;
    declare lastInRangeTargetPosition: AttackVector3;
    declare lastSelfMoveTargetTile: AttackTile | undefined;
    declare lastSelfTileBeforeMove: AttackTile | undefined;
    declare lastTargetTpCheck: number | undefined;
    declare lastValidTargetPosition: AttackPosition | undefined;
    declare losHelper: InstanceType<typeof LosHelper>;
    declare moveAttempts: number;
    declare moveExecuted: boolean;
    declare needsTargetUpdate: AttackTarget | undefined;
    declare needsTargetWeaponUpdate: AttackWeapon | undefined;
    declare options: AttackTaskOptions;
    declare rangeCheckCooldown: number;
    declare rangeHelper: RangeHelper;
    declare target: AttackTarget;
    declare targetLinesConfig: { isAttack?: boolean; pathNodes: AttackPosition[]; target?: AttackObject };
    declare weapon: AttackWeapon;
    declare private enteringGarrison: boolean | undefined;

    constructor(e: AttackGame, t: AttackTarget, i: AttackWeapon, r: AttackTaskOptions = {}) {
      (super(),
        (this.game = e),
        (this.target = t),
        (this.weapon = i),
        (this.options = r),
        (this.moveExecuted = !1),
        (this.moveAttempts = 0),
        (this.rangeCheckCooldown = 0),
        (this.lastInRangeTargetPosition = new Vector3()),
        (this.lastInRangeSelfPosition = new Vector3()),
        (this.initialIndirectTarget = !1),
        (this.forceDropTarget = !1),
        (this.rangeHelper = new RangeHelper(e.map.tileOccupation)),
        (this.losHelper = new LosHelper(e.map.tiles, e.map.tileOccupation)),
        (this.targetLinesConfig = {
          pathNodes: [],
        }),
        this.updateTargetLines(this.target, !0));
    }
    private pushChild(task: TaskChildSlot): void {
      this.children.push(task);
    }
    duplicate() {
      return new o(this.game, this.target, this.weapon, this.options);
    }
    getWeapon() {
      return this.weapon;
    }
    setWeapon(e: AttackWeapon): void {
      this.weapon = e;
    }
    setForceAttack(e: boolean): void {
      this.options.force = e;
    }
    requestTargetUpdate(target: AttackTarget, weapon?: AttackWeapon): void {
      if (this.target.equals(target) && !this.needsTargetUpdate) return;
      this.needsTargetUpdate = target;
      this.needsTargetWeaponUpdate = weapon;
    }
    onTargetChange(e: AttackObject): void {
      let t = e.attackTrait,
        i = this.target;
      e.airstrikeTrait?.onTargetChanged(i.obj);
      ((t.currentTarget = i),
        (this.lastValidTargetPosition = i.obj
          ? {
              tile: i.tile,
              onBridge: i.getBridge(),
            }
          : void 0),
        (this.initialTargetOwner = i.obj?.isTechno() ? i.obj.owner : void 0),
        (this.initialIndirectTarget =
          !i.obj &&
          this.game.map.tileOccupation
            .getObjectsOnTile(i.tile)
            .some((e) => (e.isOverlay() && !e.isBridgePlaceholder()) || e.isTerrain())),
        this.updateTargetLines(i, !0));
    }
    updateTargetLines(e: AttackTarget, t: boolean): void {
      ((this.targetLinesConfig.target = e.obj),
        (this.targetLinesConfig.pathNodes = e.obj
          ? []
          : [
              {
                tile: e.tile,
                onBridge: e.getBridge(),
              },
            ]),
        (this.targetLinesConfig.isAttack = t));
    }
    onStart(t: AttackObject): void {
      if (!t.attackTrait) throw new Error(`Object ${t.name} has no attack trait`);
      const garrison = this.createAiGarrisonEntry(t);
      if (garrison) {
        t.attackTrait.beginAttackTask(t, this);
        this.enteringGarrison = true;
        this.useChildTargetLines = true;
        this.pushChild(garrison);
        return;
      }
      if (0 !== t.ammo) {
        t.attackTrait.beginAttackTask(t, this);
        let e = this.game.map.tileOccupation;
        let reachable: AttackTile | undefined;
        let fallback: AttackPosition | undefined;
        ((t.attackTrait.attackState = T.AttackState.CheckRange),
          this.onTargetChange(t),
          (this.initialSelfPosition = {
            tile: t.tile,
            onBridge: t.isUnit() && t.onBridge ? e.getBridgeOnTile(t.tile) : void 0,
          }),
          this.weapon.rules.limboLaunch &&
            t.isUnit() &&
            !this.target.obj &&
            ((this.forceDropTarget = !0),
            ({ reachable, fallback } = this.findReachableMeleePosition(
              this.target.tile,
              !!this.target.getBridge(),
              {
                width: 1,
                height: 1,
              },
              t,
            )),
            !reachable &&
              fallback &&
              ((this.lastValidTargetPosition = fallback),
              this.updateTargetLines(this.game.createTarget(fallback.onBridge, fallback.tile), !1))),
          this.weapon.rules.limboLaunch &&
            this.target.obj?.isTechno() &&
            t.isUnit() &&
            !this.rangeHelper.isInWeaponRange(t, this.target.obj, this.weapon, this.game.rules) &&
            (({ reachable, fallback } = this.findReachableMeleePosition(
              this.target.obj.tile,
              this.target.obj.isUnit() && this.target.obj.onBridge,
              this.target.obj.getFoundation(),
              t,
            )),
            reachable ||
              (1 < (t.unitOrderTrait.waypointPath?.waypoints?.length ?? 0)
                ? this.cancel()
                : ((this.forceDropTarget = !0),
                  fallback &&
                    ((this.lastValidTargetPosition = fallback),
                    this.updateTargetLines(this.game.createTarget(fallback.onBridge, fallback.tile), !1))))),
          this.rangeHelper.isInWeaponRange(t, this.target.obj ?? this.target.tile, this.weapon, this.game.rules) &&
            t.isUnit() &&
            !t.moveTrait.isDisabled() &&
            t.rules.movementZone === MovementZone.Fly &&
            t.zone !== ZoneType.Air &&
            (t.rules.hoverAttack || t.isAircraft()) &&
            this.pushChild(new MoveTask(this.game, t.tile, !1).setCancellable(!1)));
      } else this.cancel();
    }

    private createAiGarrisonEntry(unit: AttackObject): InstanceType<typeof GarrisonBuildingTask> | undefined {
      if (this.options.passive || !unit.owner.aiTriggerDifficulty || !unit.isInfantry()) return;
      const game = this.game as AttackGame & GarrisonGame & { gameOpts?: { campaignId?: string; gameMode?: number } };
      if (!game.gameOpts || isScenarioSessionFromGameOpts(game.gameOpts)) return;
      const infantry = unit as AttackObject & GarrisonAgent & { c4?: boolean; rules: { infiltrate?: boolean } };
      const building = this.target.obj as (AttackObject & GarrisonTarget & {
        c4ChargeTrait?: object;
        rules: { invisibleInGame?: boolean };
      }) | undefined;
      // Infantry Mission_Attack checks the existing demolition and spy
      // branches before dispatching an allowed Occupier to Capture.
      if (!building || infantry.rules.infiltrate ||
          (infantry.c4 && building.c4ChargeTrait && !building.rules.invisibleInGame) ||
          !canGarrisonBuilding(infantry, building, game.map)) return;
      return GarrisonBuildingTask.forAi(game, building);
    }
    findReachableMeleePosition(r: AttackTile, e: boolean, t: { height: number; width: number }, s: AttackObject): { fallback: AttackPosition | undefined; reachable: AttackTile | undefined } {
      let i = this.game.map,
        a = i.tileOccupation,
        n = e ? a.getBridgeOnTile(r) : void 0,
        o = new MovePositionHelper(i),
        l = s.rules.movementZone === MovementZone.Fly,
        c = (e: AttackTile, t: MovePositionBridge | undefined) =>
          l ||
          (0 < i.terrain.getPassableSpeed(e, s.rules.speedType, s.isInfantry(), !!t) &&
            o.isEligibleTile(e, t, n, r) &&
            !i.terrain.findObstacles(
              {
                tile: e,
                onBridge: t,
              },
              s,
            ).length),
        h: AttackPosition | undefined,
        u = new RadialTileFinder(i.tiles, i.mapBounds, r, t, 1, Math.ceil(this.weapon.rules.range), (e) => {
          let t = !1;
          var i;
          return (
            c(e, void 0) &&
              ((h = h ?? {
                tile: e,
                onBridge: void 0,
              }),
              (t = !0)),
            void 0 !== e.onBridgeLandType &&
              ((i = a.getBridgeOnTile(e)),
              c(e, i) &&
                ((h = h ?? {
                  tile: e,
                  onBridge: i,
                }),
                (t = !0))),
            !!t && this.rangeHelper.isInWeaponRange(s, r, this.weapon, this.game.rules, e)
          );
        });
      return {
        reachable: u.getNextTile(),
        fallback: h,
      };
    }
    onEnd(e: AttackObject): void {
      if (!e.attackTrait.endAttackTask(this)) return;
      e.airstrikeTrait?.onTargetChanged(undefined);
      (e.isVehicle() && e.turretTrait && (e.turretTrait.desiredFacing = e.direction),
        (e.attackTrait.attackState = T.AttackState.Idle),
        (e.attackTrait.currentTarget = void 0));
      var t = this.game.rules.general.prism.type;
      (e.isBuilding() &&
        e.name === t &&
        this.weapon.type !== WeaponType.Secondary &&
        this.countSupportBeamsAndFireDownTowers(e, t),
        this.weapon.rules.limboLaunch && e.attackTrait.expirePassiveScanCooldown(),
        (e.isInfantry() || e.isVehicle()) && (e.isFiring = !1),
        this.weapon.hasBurstsLeft() && this.weapon.resetBursts());
    }
    forceCancel(t: AttackObject): boolean {
      if (t.rules.movementZone !== MovementZone.Fly) return !1;
      if (!this.cancellable || this.children.some((e) => !e.cancellable)) return !1;
      if (this.status === r.TaskStatus.Running || this.status === r.TaskStatus.Cancelling) {
        if (this.children.filter(isMoveTaskChild).some((e) => !e.forceCancel(t))) return !1;
        (this.onEnd(t), (t.isInfantry() || t.isVehicle()) && (t.isFiring = !1));
      }
      return ((this.status = r.TaskStatus.Cancelled), !0);
    }
    onTick(r: AttackObject): boolean {
      if (this.enteringGarrison) return true;
      if (this.options.nativeWall && !hasHostileWall(this.game.map.getObjectsOnTile(this.target.tile), r,
        (source, wall) => this.game.areFriendly(source, wall))) return true;
      let s = r.attackTrait;
      (r.isInfantry() || r.isVehicle()) && s.attackState !== T.AttackState.Firing && (r.isFiring = !1);
      let t = this.target.obj,
        a = this.children.find(isAttackMoveTask);
      if (this.isCancelling() && s.attackState !== T.AttackState.FireUp)
        return !r.airSpawnTrait?.isLaunchingMissiles() && (a?.cancel(), !0);
      if (
        t && !this.needsTargetUpdate && this.weapon.warhead.rules.isLocomotor &&
        r.locomotorLiftTrait?.getTarget() === t
      ) {
        // The active lift owns its victim until release, including after the
        // victim leaves the ground and moves inside the weapon's minimum range.
        return s.isDisabled() || !this.game.isValidTarget(t) || this.shouldDropTarget(t);
      }
      let n = !1;
      if (s.attackState === T.AttackState.FireUp) {
        if (s.isDisabled()) return !0;
        ((s.attackState = T.AttackState.Firing), (n = !0));
      }
      if (s.attackState === T.AttackState.Firing) {
        if (
          this.initialIndirectTarget &&
          !this.game.map
            .getObjectsOnTile(this.target.tile)
            .find((e) => (e.isOverlay() && !e.isBridgePlaceholder()) || e.isTerrain())
        )
          return (this.cancel(), this.onTick(r));
        if (n) {
          var o = this.target.obj || this.target.tile;
          if (
            !this.game.isValidTarget(this.target.obj) ||
            this.shouldDropTarget(this.target.obj) ||
            !this.weapon.targeting.canTarget(
              this.target.obj,
              this.target.tile,
              this.game,
              !!this.options.force,
              !!this.options.passive,
            ) ||
            !this.rangeHelper.isInWeaponRange(r, o, this.weapon, this.game.rules) ||
            !this.losHelper.hasLineOfSight(r, o, this.weapon)
          )
            return ((s.attackState = T.AttackState.CheckRange), this.onTick(r));
        }
        if (this.weapon.rules.limboLaunch) {
          if ((t?.isVehicle() || t?.isAircraft()) && t.parasiteableTrait?.isInfested()) return !0;
          if (r.rules.movementZone !== MovementZone.Fly && t?.isUnit() && t.zone === ZoneType.Air) return !0;
        }
        if (
          this.target.tile.onBridgeLandType &&
          r.tile.onBridgeLandType &&
          r.isUnit() &&
          (this.game.map.tileOccupation.getBridgeOnTile(this.target.tile)?.isHighBridge() ||
            this.game.map.tileOccupation.getBridgeOnTile(r.tile)?.isHighBridge())
        )
          if (
            (t ? t.isUnit() && (t.zone === ZoneType.Air || t.onBridge) : this.target.isBridge()) !==
            (r.zone === ZoneType.Air || r.onBridge)
          )
            return !0;
        let damageMultiplier = 1;
        const prismType = this.game.rules.general.prism.type;
        if (r.isBuilding() && r.name === prismType && this.weapon.type !== WeaponType.Secondary)
          damageMultiplier =
            1 +
            this.countSupportBeamsAndFireDownTowers(r, prismType) * this.game.rules.general.prism.supportModifier;
        if (this.weapon.rules.spawner && (r.isVehicle() || r.isAircraft()) && r.parasiteableTrait?.isParalyzed())
          return !0;
        if (0 === r.ammo) return (r.isAircraft() && (r.rules.fighter || r.rules.spawned) && a?.cancel(), !0);
        let i = !1;
        if (this.weapon.rules.limboLaunch) {
          let moveChild: MoveTask | AttackMoveTask | undefined = a;
          if (!moveChild) {
            let e = r.unitOrderTrait.getCurrentTask();
            if (e && e !== this && s.getOpportunityFireTask() === this) {
              if (!(e instanceof MoveTask)) return (e.cancel(), !1);
              moveChild = e;
            }
          }
          if (moveChild) {
            if (!moveChild.forceCancel(r)) return !1;
            ((r.moveTrait.lastTargetOffset = void 0), (r.moveTrait.lastVelocity = void 0));
          }
          i = !0;
        }
        r.gattlingTrait?.noteFiring();
        const firedTarget = this.target;
        this.weapon.fire(firedTarget, this.game, damageMultiplier);
        if (r.owner.aiTriggerDifficulty && r.rules.distributedFire && (r.isBuilding() || this.options.passive)) {
          s.rememberNativeDistributedShot?.(firedTarget);
          return true;
        }
        return i
          ? !0
          : !!this.weapon.rules.fireOnce ||
              !(!this.options.passive || !r.rules.distributedFire) ||
              ((s.attackState = T.AttackState.JustFired), !1);
      }
      if (s.attackState === T.AttackState.JustFired)
        return ((s.attackState = T.AttackState.PrepareToFire), this.onTick(r));
      if (this.needsTargetUpdate) {
        this.target = this.needsTargetUpdate;
        t = this.target.obj;
        this.needsTargetUpdate = void 0;
        if (this.needsTargetWeaponUpdate && this.needsTargetWeaponUpdate !== this.weapon) {
          if (this.weapon.hasBurstsLeft()) this.weapon.resetBursts();
          this.setWeapon(this.needsTargetWeaponUpdate);
          s.attackState = T.AttackState.CheckRange;
        }
        this.needsTargetWeaponUpdate = void 0;
        this.onTargetChange(r);
        if (!t) a?.retarget(this.target.tile, !!this.target.getBridge());
      }
      if (t?.isTechno() && t.replacedBy) {
        this.target = this.game.createTarget(t.replacedBy, t.replacedBy.tile);
        t = t.replacedBy;
        this.onTargetChange(r);
      }
      let i = this.game.isValidTarget(t) && !this.shouldDropTarget(t);
      if (i) {
        let e = this.weapon.targeting.canTarget(
          t,
          this.target.tile,
          this.game,
          !!this.options.force,
          !!this.options.passive,
        );
        if (!e || !r.armedTrait.isEquippedWithWeapon(this.weapon)) {
          const selectedWeapon = s.selectWeaponVersus(r, this.target, this.game, this.options.force, this.options.passive);
          if (selectedWeapon) {
            if ((this.setWeapon(selectedWeapon), s.attackState !== T.AttackState.CheckRange))
              return ((s.attackState = T.AttackState.CheckRange), this.onTick(r));
            e = !0;
          } else e = !1;
        }
        i = e;
      }
      if (
        (i &&
          (() => {
            const lastTargetTeleportCheck = this.lastTargetTpCheck;
            if (t?.isUnit() && lastTargetTeleportCheck && t.moveTrait.lastTeleportTick >= lastTargetTeleportCheck) {
              ((i = !1), (this.rangeCheckCooldown = 0));
            } else this.lastTargetTpCheck = this.game.currentTick;
          })(),
        i &&
          t &&
          (this.lastValidTargetPosition = {
            tile: t.tile,
            onBridge: this.target.getBridge(),
          }),
        i || (this.targetLinesConfig.isAttack = !1),
        s.attackState === T.AttackState.CheckRange)
      ) {
        if (0 < this.rangeCheckCooldown) return (this.rangeCheckCooldown--, !1);
        const rangeTarget = this.target.obj ? (i ? this.target.obj : this.lastValidTargetPosition!.tile) : this.target.tile;
        const movementTargetTile = this.target.obj
          ? i
            ? this.getRangeCheckTile(this.target.obj)
            : this.lastValidTargetPosition!.tile
          : this.target.tile;
        if (
          !this.rangeHelper.isInWeaponRange(r, rangeTarget, this.weapon, this.game.rules) ||
          !this.losHelper.hasLineOfSight(r, rangeTarget, this.weapon) ||
          (r.isUnit() &&
            r.rules.balloonHover &&
            !r.rules.hoverAttack &&
            !a &&
            r.tile !== movementTargetTile &&
            !this.options.holdGround) ||
          (r.isAircraft() && this.weapon.projectileRules.iniRot <= 1 && !a)
        ) {
          if (r.isUnit() && !this.options.holdGround && this.game.map.isWithinBounds(movementTargetTile)) {
            if (a) {
              if (a.target !== this.target.obj || i) {
                if (
                  i &&
                  this.target.obj &&
                  this.rangeHelper.tileDistance(this.target.obj, this.lastSelfMoveTargetTile!) > this.weapon.range
                )
                  (a.retarget(this.target.obj, !!this.target.getBridge()),
                    (this.lastSelfTileBeforeMove = r.tile),
                    (this.lastSelfMoveTargetTile = this.target.obj?.tile ?? this.target.tile));
                else {
                  if (
                    void 0 !== this.options.leashTiles &&
                    this.rangeHelper.tileDistance(this.initialSelfPosition!.tile, r.tile) > this.options.leashTiles
                  )
                    return (a.cancel(), !0);
                  const targetMoveSpeed = isAttackObject(rangeTarget) && rangeTarget.isUnit() ? rangeTarget.moveTrait.baseSpeed : 0;
                  const cooldownTicks = Math.ceil(
                      (this.rangeHelper.tileDistance(r, rangeTarget) - (this.weapon.range + 1)) /
                        ((r.moveTrait.baseSpeed + targetMoveSpeed) / w.Coords.LEPTONS_PER_TILE),
                    );
                  0 < cooldownTicks && (this.rangeCheckCooldown = Math.min(S.GameSpeed.BASE_TICKS_PER_SECOND, cooldownTicks));
                }
              } else {
                let e;
                ((e =
                  void 0 !== this.options.leashTiles
                    ? this.game.createTarget(this.initialSelfPosition!.onBridge, this.initialSelfPosition!.tile)
                    : this.game.createTarget(this.lastValidTargetPosition!.onBridge, this.lastValidTargetPosition!.tile)),
                  (s.currentTarget = e),
                  a.retarget(e.tile, e.isBridge()),
                  this.updateTargetLines(e, !1));
              }
              return !1;
            }
            if (!r.moveTrait || r.moveTrait.isDisabled()) return !0;
            if (this.isCancelling()) return !0;
            if (
              (r.tile === this.lastSelfTileBeforeMove ||
              (this.moveExecuted && r.moveTrait.lastMoveResult === MoveResult.Fail)
                ? this.moveAttempts++
                : (this.moveAttempts = 0),
              this.weapon.rules.limboLaunch &&
                r.defaultToGuardArea &&
                t &&
                this.moveExecuted &&
                r.moveTrait.lastMoveResult === MoveResult.Fail &&
                this.rangeHelper.isInRange(r, t, 0, r.armedTrait.computeGuardScanRange(this.weapon), !0))
            )
              return !0;
            if (this.moveAttempts > P) return !0;
            0 < this.moveAttempts && this.pushChild(new WaitMinutesTask(1 / 60));
            const moveTarget = rangeTarget;
            const moveBridge = t && !i ? this.lastValidTargetPosition!.onBridge : this.target.getBridge();
            return (
              (a = new MoveInWeaponRangeTask(this.game, moveTarget, !!moveBridge, this.weapon)),
              (a.blocking = !1),
              this.pushChild(a),
              (this.moveExecuted = !0),
              (this.lastSelfTileBeforeMove = r.tile),
              (this.lastSelfMoveTargetTile = isAttackObject(moveTarget) ? moveTarget.tile : moveTarget),
              this.onTick(r)
            );
          }
          return !0;
        }
        if (
          ((this.moveExecuted = !1),
          (this.moveAttempts = 0),
          a &&
            ((r.rules.balloonHover && !r.rules.hoverAttack) ||
              r.rules.fighter ||
              r.rules.spawned ||
              (r.rules.movementZone === MovementZone.Fly &&
                !this.rangeHelper.isInRange2(
                  r,
                  this.target.obj ?? this.target.tile,
                  this.weapon.minRange,
                  this.weapon.range - 1,
                )) ||
              a.cancel()),
          a && (r.isInfantry() || this.weapon.rules.spawner))
        )
          return !1;
        if (a?.children.some((e) => !e.cancellable) && this.weapon.rules.limboLaunch) return !1;
        if (
          a &&
          a.shouldAirStrafe(r) &&
          this.target.obj?.isUnit() &&
          this.target.obj.moveTrait.isMoving() &&
          1 < this.weapon.range &&
          !this.rangeHelper.isInRange2(r, this.target.obj, this.weapon.minRange, this.weapon.range - 1)
        )
          return !1;
        s.attackState = T.AttackState.PrepareToFire;
      }
      if (s.attackState !== T.AttackState.PrepareToFire) return !1;
      if (!i || s.isDisabled()) return (a?.cancel(), !0);
      const targetWorldCoords = this.target.getWorldCoords();
      const selfWorldPosition = r.position.worldPosition;
      if (
        !(
          this.lastInRangeTargetPosition.length() &&
          this.lastInRangeTargetPosition.equals(targetWorldCoords) &&
          this.lastInRangeSelfPosition.length() &&
          this.lastInRangeSelfPosition.equals(selfWorldPosition)
        )
      )
        return (
          this.lastInRangeTargetPosition.copy(targetWorldCoords),
          this.lastInRangeSelfPosition.copy(selfWorldPosition),
          (s.attackState = T.AttackState.CheckRange),
          this.onTick(r)
        );
      if (!(this.weapon.rules.omniFire || (r.rules.omniFire && r.rules.fighter))) {
        const facingVector = new Vector3().copy(targetWorldCoords).sub(selfWorldPosition);
        const desiredFacing = FacingUtil.fromMapCoords(new Vector2(facingVector.x, facingVector.z));
        const turnThreshold = this.weapon.projectileRules.rot ? k : I;
        if ((r.isVehicle() || r.isBuilding()) && r.turretTrait) {
          r.turretTrait.desiredFacing = desiredFacing;
          if (Math.abs(desiredFacing - r.turretTrait.facing) >= turnThreshold) {
            // Native building and unit FireError::Facing arms continue charging Gattling weapons.
            if (r.gattlingTrait && this.losHelper.hasLineOfSight(r, this.target.obj || this.target.tile, this.weapon)) {
              r.gattlingTrait.noteFiring();
            }
            return !1;
          }
        } else if (Math.abs(desiredFacing - r.direction) >= turnThreshold) {
          if (r.isAircraft()) return ((r.direction = FacingUtil.tick(r.direction, desiredFacing, r.rules.rot).facing), !1);
          if (a) return !1;
          if (this.options.disallowTurning) return !0;
          if (r.isVehicle()) return (this.pushChild(new TurnTask(desiredFacing)), !1);
          r.direction = desiredFacing;
        }
      }
      if (!this.losHelper.hasLineOfSight(r, this.target.obj || this.target.tile, this.weapon))
        return ((s.attackState = T.AttackState.CheckRange), this.onTick(r));
      r.gattlingTrait?.noteFiring();
      if (s.isOnCooldown(r, this.game.currentTick)) return !1;
      if (isYuriEngine() && this.weapon.rules.decloakToFire && r.submergibleTrait &&
          !r.submergibleTrait.prepareToFire(r, this.game)) return !1;
      if (this.weapon.warhead.rules.temporal && r.temporalTrait.getTarget() === this.target.obj) return !1;
      if (this.weapon.rules.suicide && this.weapon.type !== WeaponType.DeathWeapon)
        return (
          this.game.destroyObject(r, {
            player: r.owner,
            obj: r,
            weapon: this.weapon,
          }),
          !0
        );
      const supportPrismType = this.game.rules.general.prism.type;
      return (
        r.isBuilding() &&
          r.name === supportPrismType &&
          this.weapon.type !== WeaponType.Secondary &&
          this.fireUpPrismSupportTowers(r, supportPrismType),
        (r.isInfantry() || r.isVehicle()) && (r.isFiring = !0),
        r.art.fireUp
          ? ((r.isInfantry() && r.suppressionTrait?.isSuppressed()) ||
              this.pushChild(new WaitTicksTask(r.art.fireUp).setCancellable(!1)),
            (s.attackState = T.AttackState.FireUp),
            !1)
          : ((s.attackState = T.AttackState.Firing), this.onTick(r))
      );
    }
    getRangeCheckTile(target: AttackObject): AttackTile {
      return target.isBuilding()
        ? this.game.map.isWithinBounds(target.centerTile)
          ? target.centerTile
          : this.getInBoundsFoundationTile(target) ?? target.tile
        : target.tile;
    }
    getInBoundsFoundationTile(target: AttackObject): AttackTile | undefined {
      return this.game.map.tileOccupation
        .calculateTilesForGameObject(target.tile, target)
        .find((tile) => this.game.map.isWithinBounds(tile));
    }
    shouldDropTarget(e: AttackObject | undefined): boolean {
      return Boolean(
        this.forceDropTarget ||
        (e?.isTechno() &&
          ((this.weapon.rules.limboLaunch &&
            (((e.isVehicle() || e.isAircraft()) && e.parasiteableTrait?.isInfested()) ||
              e.invulnerableTrait.isActive())) ||
            (e.warpedOutTrait.isInvulnerable() && !this.weapon.warhead.rules.temporal) ||
            this.initialTargetOwner !== e.owner))
      );
    }
    fireUpPrismSupportTowers(t: AttackObject, i: string): void {
      var e;
      for (e of t.owner
        .getOwnedObjectsByType(ObjectType.Building)
        .filter(
          (e): e is AttackObject & { secondaryWeapon: AttackWeapon } =>
            e.name === i &&
            !!e.secondaryWeapon &&
            !e.unitOrderTrait.hasTasks() &&
            e.attackTrait &&
            !e.attackTrait.isDisabled() &&
            !e.attackTrait.isOnCooldown(e, this.game.currentTick),
        )
        .filter((e) => this.rangeHelper.isInWeaponRange(e, t, e.secondaryWeapon, this.game.rules))
        .slice(0, this.game.rules.general.prism.supportMax))
        e.unitOrderTrait.addTask(
          e.attackTrait.createAttackTask(this.game, t, t.centerTile, e.secondaryWeapon, {
            passive: !0,
          }),
        );
    }
    countSupportBeamsAndFireDownTowers(t: AttackObject, i: string): number {
      var e,
        r = t.owner
          .getOwnedObjectsByType(ObjectType.Building)
          .filter((e) => e.name === i && e.attackTrait?.currentTarget?.obj === t);
      for (e of r) e.unitOrderTrait.getCurrentTask()?.cancel();
      return Math.min(this.game.rules.general.prism.supportMax, r.length);
    }
    getTargetLinesConfig(): { isAttack?: boolean; pathNodes: AttackPosition[]; target?: AttackObject } {
      return this.targetLinesConfig;
    }
}
export const AttackTask: typeof o = o;
export type AttackTask = o;
