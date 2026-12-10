import { isNotNullOrUndefined } from '../../../util/typeGuard';
import { ArmorType } from '../../type/ArmorType';
import { LandTargeting } from '../../type/LandTargeting';
import { LandType } from '../../type/LandType';
import { ZoneType } from '../unit/ZoneType';
import { AttackTask } from '../task/AttackTask';
import { SideType } from '../../SideType';
import { NotifyTick } from './interface/NotifyTick';
import { RangeHelper } from '../unit/RangeHelper';
import { NotifyDamage } from './interface/NotifyDamage';
import { TaskRunner } from '../task/system/TaskRunner';
import { Target } from '../../Target';
import { MoveTask } from '../task/move/MoveTask';
import { MoveNextToTask } from '../task/move/MoveNextToTask';
import { CallbackTask } from '../task/system/CallbackTask';
import { MoveResult } from './MoveTrait';
import { MovementZone } from '../../type/MovementZone';
import { Coords } from '../../Coords';
import { NotifyTeleport } from './interface/NotifyTeleport';
import { VhpScan } from '../../type/VhpScan';
import { LosHelper } from '../unit/LosHelper';
import { Vector2 } from '../../math/Vector2';
import { Box2 } from '../../math/Box2';
import type { Task } from '../task/system/Task';
import type * as TargetModule from '../../Target';
import type { NativeThreatCoefficients } from '../../rules/general/ThreatRules';
import type {
  AttackTraitGame,
  AttackTraitObject,
  AttackTraitScanResult,
  AttackTraitTarget,
  AttackTraitTile,
  AttackTraitTileCollection,
  AttackTraitTileOccupation,
  AttackTraitWeapon,
} from './AttackTraitTypes';
import { isYuriEngine } from '../../yuri/isYuriEngine';
import { WeaponType } from '../../WeaponType';
import { canDesignateAirstrike } from '../airstrike';
import { hasHostileWall } from '../nativeWalls';
import { nativeTeamDistance } from '../../ai/NativeTeamThreatTargets';
import { NativeDistributedFire } from '../../ai/NativeDistributedFire';
import { nativeNoBridgeRecord } from '../../map/NativeMovementZones';
import { nativeEngineerCandidate, stopsNativeEngineerCellWalk } from '../../ai/NativeEngineerTarget';
import { isScenarioSessionFromGameOpts } from '../../ai/AiControlPolicy';
import { canGarrisonBuilding } from '../../garrison/GarrisonAdmission';
import { addChopped, divideChoppedIntegers, fnv32a, multiplyChopped } from '../../../util/math';
import type { AttackObject, AttackTaskOptions } from '../task/AttackTaskTypes';

type RuntimeTarget = InstanceType<typeof TargetModule.Target>;

function resolveRa2GarrisonWeapon(e: AttackTraitObject): AttackTraitWeapon | undefined {
  return e.owner.country.side === SideType.GDI
    ? e.primaryWeapon
    : (e.secondaryWeapon ?? e.primaryWeapon);
}


export enum AttackState {
  Idle = 0,
  CheckRange = 1,
  PrepareToFire = 2,
  FireUp = 3,
  Firing = 4,
  JustFired = 5,
}

export class AttackTrait {
    disabled: boolean;
    private powerDisabled = false;
    private locomotorDisabled = false;
    attackState: AttackState;
    passiveScanCooldownTicks: number;
    taskRunner: TaskRunner<AttackObject>;
    distributedFireHistory: Map<AttackTraitObject, number>;
    private nativeDistributedFire?: NativeDistributedFire<AttackTraitObject | AttackTraitTile>;
    rangeHelper: RangeHelper;
    losHelper: InstanceType<typeof LosHelper>;
    opportunityFireTask: Task<AttackTraitObject> | undefined;
    private activeAttackTask?: Task<AttackObject>;
    retaliateTarget: AttackTraitObject | undefined;
    currentTarget: AttackTraitTarget | undefined;
    /** Cached occupy weapon for the current YR firing occupant. */
    yuriOccupyWeapon: AttackTraitWeapon | undefined;

    constructor(e: AttackTraitTileCollection, t: AttackTraitTileOccupation) {
      ((this.disabled = !1),
        (this.attackState = AttackState.Idle),
        (this.passiveScanCooldownTicks = 0),
        (this.taskRunner = new TaskRunner()),
        (this.distributedFireHistory = new Map()),
        (this.rangeHelper = new RangeHelper(t)),
        (this.losHelper = new LosHelper(e, t)),
        (this.yuriOccupyWeapon = undefined));
    }

    private refreshYuriOccupyWeapon(
      e: AttackTraitObject,
      rules: AttackTraitObject['armedTrait']['rules'],
    ): AttackTraitWeapon | undefined {
      const garrison = e.garrisonTrait;
      if (!garrison?.canYuriOccupyFire()) {
        this.yuriOccupyWeapon = undefined;
        return undefined;
      }
      garrison.syncCombatDamage({
        occupyWeaponRange: rules.combatDamage.occupyWeaponRange,
        occupyDamageMultiplier: rules.combatDamage.occupyDamageMultiplier,
        occupyRofMultiplier: rules.combatDamage.occupyRofMultiplier,
      });
      const weaponName = garrison.getFiringOccupyWeaponName();
      if (!weaponName) {
        this.yuriOccupyWeapon = undefined;
        return undefined;
      }
      if (this.yuriOccupyWeapon?.name === weaponName) return this.yuriOccupyWeapon;
      // ArmedTrait owns WeaponGameObject; avoid re-typing Building as WeaponGameObject here.
      this.yuriOccupyWeapon = e.armedTrait.createWeaponByName(
        weaponName,
        WeaponType.Primary,
      );
      return this.yuriOccupyWeapon;
    }
    isIdle(): boolean {
      return this.attackState === AttackState.Idle;
    }
    isDisabled(): boolean {
      return this.disabled || this.powerDisabled || this.locomotorDisabled;
    }
    setDisabled(e: boolean): void {
      this.disabled = e;
    }
    setPowerDisabled(disabled: boolean): void {
      this.powerDisabled = disabled;
    }
    setLocomotorDisabled(disabled: boolean, object: AttackTraitObject): void {
      this.locomotorDisabled = disabled;
      if (disabled) this.resetAttackMission(object);
    }
    resetAttackMission(object: AttackTraitObject): void {
      this.interruptOpportunityFire(object);
      this.activeAttackTask = undefined;
      this.retaliateTarget = undefined;
      this.currentTarget = undefined;
      this.attackState = AttackState.Idle;
    }

    beginAttackTask(object: AttackObject, task: Task<AttackObject>): void {
      // UnitOrder starts AttackTask children before AttackTrait ticks its
      // standalone opportunity fire. The old task must finish before the
      // new one sets CheckRange or its onEnd can clear the new combat state.
      if (task !== this.opportunityFireTask) this.interruptOpportunityFire(object);
      this.activeAttackTask = task;
    }

    endAttackTask(task: Task<AttackObject>): boolean {
      if (this.activeAttackTask && this.activeAttackTask !== task) return false;
      this.activeAttackTask = undefined;
      return true;
    }

    private interruptOpportunityFire(object: AttackObject): void {
      const task = this.opportunityFireTask;
      if (!task) return;
      this.opportunityFireTask = undefined;
      this.taskRunner.interruptAll([task], object);
    }
    isOnCooldown(e: AttackTraitObject, tick: number): boolean {
      if (isYuriEngine() && e.garrisonTrait?.canYuriOccupyFire()) return e.garrisonTrait.isOccupyRearming(tick);
      let t = [e.primaryWeapon, e.secondaryWeapon],
        i = this.usesDeployAttackModes(e) ? e.armedTrait?.getDeployFireWeapon() : undefined;
      return (
        i?.rules.areaFire && !i.rules.fireOnce && (t = t.filter((e) => e !== i)),
        t.some((e) => 0 < (e?.getCooldownTicks() ?? 0))
      );
    }
    expirePassiveScanCooldown(): void {
      this.passiveScanCooldownTicks = 0;
    }
    increasePassiveScanCooldown(e: number): void {
      this.passiveScanCooldownTicks += e;
    }
    cancelOpportunityFire(): void {
      this.opportunityFireTask?.cancel();
    }
    getOpportunityFireTask(): Task<AttackTraitObject> | undefined {
      return this.opportunityFireTask;
    }
    private usesDeployAttackModes(object: AttackTraitObject): boolean {
      return (object.isInfantry() || object.isVehicle()) && object.rules.deployFire && !object.rules.firesPrimaryOnDeploy;
    }
    selectDefaultWeapon(e: AttackTraitObject): AttackTraitWeapon | undefined {
      let i: AttackTraitWeapon | undefined;
      if (this.usesDeployAttackModes(e)) {
        let t = e.armedTrait?.getDeployFireWeapon();
        i = e.deployerTrait?.isDeployed()
          ? t && !t.rules.areaFire
            ? t
            : void 0
          : [e.primaryWeapon, e.secondaryWeapon].find((e) => e !== t);
      } else if (e.isBuilding() && e.garrisonTrait) {
        if (isYuriEngine()) {
          i = e.armedTrait ? this.refreshYuriOccupyWeapon(e, e.armedTrait.rules) : undefined;
        } else {
          i = e.garrisonTrait.isOccupied() ? resolveRa2GarrisonWeapon(e) : undefined;
        }
      } else
        i = e.isBuilding() && e.overpoweredTrait
          ? e.overpoweredTrait.getWeapon()
          : e.primaryWeapon;
      return i;
    }
    selectWeaponVersus(
      e: AttackTraitObject,
      t: AttackTraitObject | RuntimeTarget,
      i: AttackTraitGame,
      r = !1,
      s = !1,
      assumeDeployed?: boolean,
    ): AttackTraitWeapon | undefined {
      const a = t.tile as AttackTraitTile;
      const n: AttackTraitObject | undefined = t instanceof Target ? t.obj : t;
      const o = this.getAvailableWeapons(e, s, n?.isOverlay() || (r && !n), assumeDeployed);
      return this.selectWeaponFromList(e, n, a, o, i, r, s, !1);
    }
    selectWeaponFromList(
      e: AttackTraitObject,
      t: AttackTraitObject | undefined,
      i: AttackTraitTile,
      r: AttackTraitWeapon[],
      s: AttackTraitGame,
      a: boolean,
      n: boolean,
      o: boolean,
      transportController?: AttackTraitObject['owner'],
    ): AttackTraitWeapon | undefined {
      if (
        ((!t?.isInfantry() && !t?.isVehicle()) ||
          !t.disguiseTrait ||
          this.canAttackThroughDisguise(e, t, t.disguiseTrait, s, a, n, o)) &&
        (t?.isBuilding() &&
          t.overpoweredTrait &&
          t.owner === e.owner &&
          r.find((e) => e.warhead.rules.electricAssault) &&
          (r = r.filter((e) => e.warhead.rules.electricAssault)),
        !(n && t?.isAircraft() && t.missileSpawnTrait && t.zone !== ZoneType.Air))
      ) {
        var l = t?.isTechno() ? t.rules.armor : void 0;
        if (!n && canDesignateAirstrike(t)) {
          const flare = r.find(weapon => weapon.warhead.rules.airstrike);
          if (flare?.targeting.canTarget(t, i, s, a, n, transportController)) return flare;
        }
        if (t?.isBuilding() && t.rules.drainable) {
          const drain = r.find(weapon => weapon.rules.drainWeapon && weapon.targeting.canTarget(t, i, s, a, n, transportController));
          if (drain) return drain;
        }
        const selected = r.find((weapon) =>
          weapon.targeting.canTarget(t, i, s, a, n, transportController) &&
          (l === undefined || this.checkArmor(weapon.warhead.rules, l, false)),
        );
        // RA2 0x6C5590 and YR 0x6F7CA0 check passive eligibility after selecting a slot.
        if (selected && n && l !== undefined && !this.checkArmor(selected.warhead.rules, l, true)) return undefined;
        return selected;
      }
    }
    getAvailableWeapons(e: AttackTraitObject, t: boolean, i: boolean, assumeDeployed?: boolean): AttackTraitWeapon[] {
      if (this.locomotorDisabled) return [];
      let r: (AttackTraitWeapon | undefined)[];
      let s: AttackTraitWeapon | undefined;
      return (
        (r =
          this.usesDeployAttackModes(e) && e.armedTrait
            ? ((s = e.armedTrait.getDeployFireWeapon()),
              [
                (assumeDeployed ?? e.deployerTrait?.isDeployed())
                  ? // getDeployFireWeapon returns undefined when rules.deployFire names an
                    // empty weapon slot. selectDefaultWeapon and isOnCooldown both treat
                    // that as "no deploy-fire weapon"; this branch used to assert non-null.
                    s && !s.rules.areaFire
                    ? s
                    : void 0
                  : s === e.secondaryWeapon
                    ? e.primaryWeapon
                    : e.secondaryWeapon,
              ])
            : e.isBuilding() && e.garrisonTrait
              ? isYuriEngine()
                ? [e.armedTrait ? this.refreshYuriOccupyWeapon(e, e.armedTrait.rules) : undefined]
                : e.garrisonTrait.isOccupied()
                  ? [resolveRa2GarrisonWeapon(e)]
                  : []
              : e.isBuilding() && e.overpoweredTrait
                ? [e.overpoweredTrait.getWeapon()]
                : i || t
                  ? [e.primaryWeapon, !i && t && e.secondaryWeapon ? e.secondaryWeapon : void 0]
                  : [e.primaryWeapon, e.secondaryWeapon]),
        r.filter((e): e is AttackTraitWeapon => !!e && !e.rules.neverUse)
      );
    }
    canAttackThroughDisguise(
      e: AttackTraitObject,
      t: AttackTraitObject,
      i: NonNullable<AttackTraitObject['disguiseTrait']>,
      r: AttackTraitGame,
      s: boolean,
      a: boolean,
      n: boolean,
    ): boolean {
      if (!s && i.hasTerrainDisguise() && !r.areFriendly(e, t) && !e.owner.sharedDetectDisguiseTrait?.has(t)) return !1;
      if (a) {
        if (
          n &&
          t.moveTrait!.isIdle() &&
          !e.rules.detectDisguise &&
          !e.owner.sharedDetectDisguiseTrait?.has(t) &&
          !r.areFriendly(e, t)
        )
          return !1;
        var o = i.getDisguise();
        if (
          o?.owner &&
          !e.rules.detectDisguise &&
          !e.owner.sharedDetectDisguiseTrait?.has(t) &&
          (o.owner === e.owner || r.alliances.areAllied(e.owner, o.owner))
        )
          return !1;
      }
      return !0;
    }
    checkArmor(warhead: AttackTraitWeapon['warhead']['rules'], armor: ArmorType, passive: boolean): boolean {
      const verses = warhead.ivanBomb || warhead.bombDisarm || warhead.nukeMaker ? 1 : warhead.verses.get(armor);
      if (verses === undefined) {
        console.warn(`Unhandled ArmorType ${ArmorType[armor]} in warhead ${warhead.name} verses`);
        return false;
      }
      if (verses <= 0) return false;
      if (!passive) return true;
      return isYuriEngine() ? verses > Math.fround(0.02) : Math.trunc(100 * verses) !== 1;
    }
    createAttackTask(
      e: AttackTraitGame,
      t: AttackTraitObject | undefined,
      i: AttackTraitTile,
      r: AttackTraitWeapon,
      s: AttackTaskOptions,
    ): InstanceType<typeof AttackTask> {
      // AttackTraitGame/Weapon/Target are subtypes of Attack* — direct construct, no castBridge.
      return new AttackTask(e, e.createTarget(t, i), r, s);
    }
    [NotifyTick.onTick](a: AttackTraitObject, n: AttackTraitGame): void {
      let tasks: Task<AttackTraitObject>[];
      if (!this.isDisabled()) {
        if (
          (this.opportunityFireTask &&
            (!a.unitOrderTrait.hasTasks() ||
              (a.isUnit() && !a.unitOrderTrait.getTasks()[0].preventOpportunityFire) ||
              (a.unitOrderTrait.getTasks()[0] instanceof AttackTask
                ? this.interruptOpportunityFire(a)
                : this.opportunityFireTask.cancel()),
            this.opportunityFireTask &&
              ((tasks = [this.opportunityFireTask]),
              this.taskRunner.tick(tasks, a),
              tasks.length || (this.opportunityFireTask = void 0))),
          !this.opportunityFireTask && this.retaliateTarget)
        ) {
          const target = this.retaliateTarget;
          this.retaliateTarget = void 0;
          if (!n.scenarioTeamRuntime?.getScenarioTeamCombatFlags?.(a)?.suicide && n.isValidTarget(target)) {
            const weapon = this.selectWeaponVersus(a, target, n, false);
            if (weapon) {
              if (!a.unitOrderTrait.hasTasks()) {
                a.unitOrderTrait.addTask(this.createAttackTask(n, target, target.tile, weapon, {
                  holdGround: a.rules.movementZone === MovementZone.Fly ||
                    (a.guardMode && a.guardArea?.holdGround === true),
                }));
              } else {
                const current = this.getRetargetableNativeAttack(a, target, n, weapon);
                if (current) {
                  if (current.options.nativeWall) current.options.nativeWall = false;
                  current.requestTargetUpdate(n.createTarget(target, target.tile), weapon);
                }
              }
            }
          }
        }
        if (!this.opportunityFireTask && this.shouldPassiveAcquire(a, n))
          if (0 < this.passiveScanCooldownTicks) this.passiveScanCooldownTicks--;
          else {
            const areaGuard = a.guardMode && a.guardArea?.holdGround !== true;
            this.passiveScanCooldownTicks = areaGuard
              ? n.rules.general.guardAreaTargetingDelay
              : n.rules.general.normalTargetingDelay;
            let e = this.selectDefaultWeapon(a);
            const h = a.unitOrderTrait.hasTasks();
            let t: number | undefined,
              i: AttackTraitTile | undefined,
              r: number | undefined;
            if (!h && a.guardMode && e && a.owner.isCombatant()) {
              if (areaGuard) {
                t = a.armedTrait?.computeGuardScanRange(e);
                i = a.guardArea?.tile;
                r = 50;
              } else {
                t = a.rules.guardRange || undefined;
              }
            }
            let s = !1;
            // ElectricAssault is an automatic support action in RA2: a Tesla
            // Trooper standing near an overpowerable ally charges it before
            // ordinary passive enemy acquisition. SOV05 relies on this for
            // the otherwise switched-off Eiffel Tower.
            if (!h && a.secondaryWeapon?.warhead.rules.electricAssault) {
              const chargeWeapon = a.secondaryWeapon;
              const scan = this.scanForTarget(a, chargeWeapon, n, void 0, void 0, !0);
              if (scan.target && scan.weapon) {
                const chargeTask = this.createAttackTask(n, scan.target, scan.target.tile, scan.weapon, {
                  passive: !0,
                });
                a.unitOrderTrait.addTask(chargeTask);
                s = !0;
              }
            }
            if (!s && !h && e?.warhead.rules.bombDisarm) {
              const scan = this.scanForBombDisarmTarget(a, e, n, t, i);
              if (scan.target && scan.weapon) {
                const defuseTask = this.createAttackTask(n, scan.target, scan.target.tile, scan.weapon, {
                  holdGround: !areaGuard,
                  leashTiles: r,
                  passive: !0,
                });
                a.unitOrderTrait.addTask(defuseTask);
                s = !0;
                !a.guardMode ||
                  a.guardArea ||
                  (a.guardArea = {
                    tile: a.tile,
                    onBridge: !!a.isUnit() && a.onBridge,
                  });
                a.unitOrderTrait[NotifyTick.onTick](a, n);
              }
            }
            if (!s && e) {
              const scan = this.scanForTarget(a, e, n, t, i, false, undefined, !h && areaGuard);
              if (scan.target && (!scan.weapon || scan.garrison) && !h && areaGuard) {
                // AreaGuard calls Approach. Hunt independently queues Capture.
                const approach = new MoveNextToTask(n, scan.target);
                a.unitOrderTrait.addTask(approach as typeof approach & Task<AttackTraitObject>);
                s = !0;
              } else if (!scan.garrison && scan.weapon && (scan.target || scan.wallTile)) {
                const l = this.createAttackTask(n, scan.target, scan.target?.tile ?? scan.wallTile!, scan.weapon, {
                  holdGround: h || !areaGuard,
                  disallowTurning: h,
                  leashTiles: r,
                  passive: !0,
                  nativeWall: !!scan.wallTile,
                });
                h ? (this.opportunityFireTask = l) : a.unitOrderTrait.addTask(l);
                s = !0;
                h ||
                  !a.guardMode ||
                  a.guardArea ||
                  (a.guardArea = {
                    tile: a.tile,
                    onBridge: !!a.isUnit() && a.onBridge,
                  });
                s && !h && a.unitOrderTrait[NotifyTick.onTick](a, n);
              }
            }
            !s &&
              !h &&
              a.guardArea &&
              !a.guardArea.holdGround &&
              a.isUnit() &&
              a.moveTrait &&
              !a.moveTrait.isDisabled() &&
              a.guardArea.tile !== a.tile &&
              a.unitOrderTrait.addTasks(
                new MoveTask(n, a.guardArea.tile, a.guardArea.onBridge),
                new CallbackTask(() => {
                  ([MoveResult.Success, MoveResult.CloseEnough].includes(a.moveTrait!.lastMoveResult as MoveResult) ||
                    a.resetGuardModeToIdle(),
                    (a.guardArea = void 0));
                }),
              );
          }
      }
    }
    [NotifyDamage.onDamage](
      e: AttackTraitObject,
      t: AttackTraitGame,
      i: number,
      r: { obj?: AttackTraitObject; weapon?: AttackTraitWeapon } | undefined,
    ): void {
      this.isDisabled() ||
        (!this.retaliateTarget &&
          !this.opportunityFireTask &&
          r &&
          r.obj &&
          r.weapon &&
          this.shouldRetaliate(e, t, i, r.obj, r.weapon.warhead) &&
          (this.retaliateTarget = r.obj));
    }
    [NotifyTeleport.onBeforeTeleport](e: unknown, t: unknown, i: unknown, r: boolean): void {
      r ||
        ((this.attackState = AttackState.Idle),
        (this.activeAttackTask = undefined),
        (this.currentTarget = void 0),
        (this.retaliateTarget = void 0),
        (this.opportunityFireTask = void 0));
    }
    shouldPassiveAcquire(e: AttackTraitObject, game?: AttackTraitGame): boolean {
      if (this.activeAttackTask) return false;
      // YR-only: CanOccupyFire buildings often have no Primary; still acquire via OccupyWeapon.
      const hasPassiveWeapon =
        !!e.primaryWeapon ||
        !!(
          isYuriEngine() &&
          e.isBuilding() &&
          e.garrisonTrait?.canYuriOccupyFire() &&
          this.selectDefaultWeapon(e)
        );
      const team = game?.scenarioTeamRuntime?.getScenarioTeamCombatFlags?.(e);
      // Techno passive gate 0x0070929A admits an uncommitted AI Foot in
      // Mission=Move for Aggressive teams unless they are also Suicide.
      const aggressiveMove = team?.aggressive && !team.suicide && !this.currentTarget &&
        e.isUnit() && e.unitOrderTrait.getCurrentTask() instanceof MoveTask;
      if (
        (!e.owner.isCombatant() && e.rules.needsEngineer) ||
        (!aggressiveMove && !e.rules.canPassiveAquire && !e.berserkTrait?.isActive()) ||
        !hasPassiveWeapon ||
        (e.ammoTrait && !e.ammoTrait.ammo && e.rules.manualReload)
      )
        return !1;
      if (e.mindControllerTrait?.isAtCapacity()) return !1;
      if (aggressiveMove) return !0;
      var t = e.rules.opportunityFire || (e.rules.balloonHover && e.unitOrderTrait.getCurrentTask()?.isAttackMove);
      if (e.isUnit() && t) {
        if (e.unitOrderTrait.hasTasks() && e.unitOrderTrait.getTasks()[0].preventOpportunityFire) return !1;
      } else if (e.unitOrderTrait.hasTasks()) return !1;
      return !0;
    }
    shouldRetaliate(
      e: AttackTraitObject,
      t: AttackTraitGame,
      i: number,
      r: AttackTraitObject,
      s: AttackTraitWeapon['warhead'],
    ): boolean {
      const hasRetaliateWeapon =
        !!e.primaryWeapon ||
        !!(
          isYuriEngine() &&
          e.isBuilding() &&
          e.garrisonTrait?.canYuriOccupyFire() &&
          this.selectDefaultWeapon(e)
        );
      if (
        i < 1 ||
        t.areFriendly(e, r) ||
        t.scenarioTeamRuntime?.getScenarioTeamCombatFlags?.(e)?.suicide ||
        !e.rules.canRetaliate ||
        !hasRetaliateWeapon ||
        (e.ammoTrait && !e.ammoTrait.ammo && e.rules.manualReload) ||
        s.rules.temporal ||
        r.rules.missileSpawn ||
        !t.isValidTarget(r) ||
        ((r.isInfantry() || r.isVehicle()) && r.disguiseTrait && !e.rules.detectDisguise) ||
        e.mindControllerTrait?.isAtCapacity()
      )
        return !1;
      var a = this.selectWeaponVersus(e, r, t, !1);
      return !(
        !a ||
        (e.unitOrderTrait.hasTasks() && !this.getRetargetableNativeAttack(e, r, t, a)) ||
        (e.isBuilding() || r.isBuilding()
          ? this.rangeHelper.tileDistance(e, r)
          : this.rangeHelper.distance2(e, r) / Coords.LEPTONS_PER_TILE) > Math.max(a.range, e.sight)
      );
    }

    private getRetargetableNativeAttack(
      source: AttackTraitObject, target: AttackTraitObject, game: AttackTraitGame, weapon: AttackTraitWeapon,
    ): InstanceType<typeof AttackTask> | undefined {
      if (!source.owner.aiTriggerDifficulty) return;
      const task = source.unitOrderTrait.getCurrentTask();
      if (!(task instanceof AttackTask) || task.isCancelling()) return;
      const current = (task.needsTargetUpdate?.obj ?? task.target.obj) as AttackTraitObject | undefined;
      if (current === target) return;
      if (!current) return task;
      if (!game.isValidTarget(current)) return task;

      // ShouldRetaliate 0x00708A5A compares raw threat with the NullCoord distance
      // branch, before greatest-threat's integer/VHP/distributed-fire adjustments.
      const coefficients = game.rules.general.threat.getNativeCoefficients(source.rules.ini);
      const enemy = game.scenarioTeamRuntime?.getNativeAiEnemy(source.owner);
      const rate = (candidate: AttackTraitObject, selected: AttackTraitWeapon | undefined) => this.scoreNativeThreat(
        candidate, source, selected, this.getNativeThreatDistance(source, candidate) / Coords.LEPTONS_PER_TILE,
        game, coefficients, enemy,
      );
      return rate(target, weapon) >= rate(current, this.selectWeaponVersus(source, current, game)) ? task : undefined;
    }

    canAcquireNativeGarrison(
      source: AttackTraitObject, target: AttackTraitObject, game: AttackTraitGame, scan: 'flat' | 'cell' = 'flat',
    ): boolean {
      // Evaluate_Candidate's passive-house exception is a skirmish target
      // admission, not an order to scan the map for nearby garrisons.
      if (!source.owner.aiTriggerDifficulty || source.owner.scenarioPlayerControl === true ||
          !source.isInfantry() || !source.rules.occupier || !target.isBuilding() ||
          !game.gameOpts || isScenarioSessionFromGameOpts(game.gameOpts) ||
          game.scenarioTeamRuntime?.getScenarioTeamCombatFlags?.(source)?.baseDefense ||
          !(target.owner.scenarioMultiplayPassive || target.owner.country.rules?.multiplayPassive) ||
          target.rules.legalTarget === false || target.rules.invisibleInGame ||
          game.areFriendly(source, target) || !game.isValidTarget(target) ||
          !canGarrisonBuilding(source, target, game.map)) return false;
      // Greatest_Threat's flat Hunt/Quarry walk passes the scan origin's zone
      // to Evaluate_Candidate. Area Guard applies its zone in the cell walk.
      if (scan === 'cell') return true;
      const zone = source.rules.movementZone;
      const sourceZone = game.map.getNativeMovementZoneId?.(source.tile, zone, true);
      const targetZone = game.map.getNativeMovementZoneId?.(target.tile, zone, target.onBridge);
      return sourceZone === undefined || targetZone === undefined || sourceZone === targetZone;
    }
    scanForTarget(
      e: AttackTraitObject,
      t: AttackTraitWeapon,
      i: AttackTraitGame,
      r: number | undefined,
      s: AttackTraitTile | undefined,
      electricAssaultSupport = !1,
      firing?: { weapons: AttackTraitWeapon[]; rangeBonus: number; controller?: AttackTraitObject['owner'] },
      checkMovementZone = false,
    ): AttackTraitScanResult {
      let n: AttackTraitScanResult = {},
        o = Number.NEGATIVE_INFINITY;
      const threatRules = i.rules.general.threat;
      const controller = firing?.controller;
      const nativeCoefficients = e.owner.aiTriggerDifficulty || controller ? threatRules.getNativeCoefficients(e.rules.ini) : undefined;
      const enemy = nativeCoefficients ? i.scenarioTeamRuntime?.getNativeAiEnemy(e.owner) : undefined;
      const distributed = nativeCoefficients && e.rules.distributedFire && !electricAssaultSupport
        ? this.nativeDistributedFire ??= new NativeDistributedFire() : undefined;
      distributed?.beginScan();
      const selectedWeapons = distributed && new Map<AttackTraitObject, AttackTraitWeapon>();
      const occupyScanRange = isYuriEngine() && e.garrisonTrait?.canYuriOccupyFire() ? t.range + 1 : undefined;
      var l = firing?.weapons ?? this.getAvailableWeapons(e, !0, !1),
        scanWeaponRange = firing || e.gattlingTrait ? Math.max(t.range, ...l.map((weapon) => weapon.range)) : t.range,
        c =
          occupyScanRange ??
          r ??
          (e.rules.guardRange || scanWeaponRange) +
            (firing?.rangeBonus ?? 0) +
            1 +
            3 +
            i.rules.elevationModel.bonusCap +
            (t.projectileRules.isAntiAir ? e.rules.airRangeBonus : 0);
      // Greatest_Threat compares the signed GetWeaponRange values. InRange
      // interprets -2 separately when validating a candidate for firing.
      const wideRange = (e.rules.ini?.getNumber('TurretCount') ?? 0) > 0 && !e.gattlingTrait
        ? t.rules.iniRange
        : Math.max((e.primaryWeapon ?? t).rules.iniRange, e.secondaryWeapon?.rules.iniRange ?? 0);
      const nativeRadius = Math.trunc(occupyScanRange ?? r ??
        (e.rules.guardRange || Math.trunc(wideRange + (firing?.rangeBonus ?? 0)) + Math.trunc(e.rules.airRangeBonus || 0) + 1));
      if (nativeCoefficients && !firing && !electricAssaultSupport && e.isInfantry() && e.rules.engineer &&
        i.map?.tileOccupation?.getObjectsOnTile) return this.scanNativeEngineer(e, i, nativeRadius, r, s, checkMovementZone);
      const considerTarget = (d: AttackTraitObject): void => {
        if (controller && (controller === d.owner || i.alliances.areAllied(controller, d.owner))) return;
        if (
          electricAssaultSupport &&
          (!d.isBuilding() || !d.overpoweredTrait || d.owner !== e.owner)
        )
          return;
        const garrison = !!nativeCoefficients && !controller && !electricAssaultSupport &&
          this.canAcquireNativeGarrison(e, d, i, 'cell');
        var h,
          u = this.selectWeaponFromList(e, d, d.tile, l, i, !1, !0, !0, controller);
        if (u &&
          this.canAutoAcquireLandTarget(e, d, i) &&
          (!electricAssaultSupport || u.warhead.rules.electricAssault) &&
          (electricAssaultSupport || garrison || (nativeCoefficients && (u.rules.damage ?? 0) < 0) || this.canPassiveAcquire(d, i)) &&
          i.isValidTarget(d) &&
          (electricAssaultSupport
            // RA2 starts the automatic support order while the trooper is
            // merely close to the coil. AttackTask then walks the remaining
            // short distance into AssaultBolt range. Requiring exact weapon
            // range here leaves grouped SOV05 troopers one cell too far away.
            ? this.rangeHelper.isInRange(e, d, u.minRange, c, u.rules.cellRangefinding)
            : r && occupyScanRange === undefined
              ? this.rangeHelper.isInRange(e, d, u.minRange, r, u.rules.cellRangefinding) &&
                (!s || this.rangeHelper.isInRange2(s, d, 0, r))
              : this.rangeHelper.isInWeaponRange(e, d, u, i.rules, undefined, firing?.rangeBonus)) &&
          (electricAssaultSupport || this.losHelper.hasLineOfSight(e, d, u))) {
          h = (nativeCoefficients ? this.getNativeThreatDistance(e, d) : this.rangeHelper.distance3(e, d)) / Coords.LEPTONS_PER_TILE;
          h = nativeCoefficients
            ? this.computeNativeThreat(d, e, u, h, i, nativeCoefficients, enemy)
            : this.computeThreat(d, e, u, h, threatRules);
          if (distributed && Number.isFinite(h)) {
            distributed.offer(d, h);
            selectedWeapons!.set(d, u);
          }
          if (h > o) {
            n = { target: d, weapon: u, ...(garrison ? { garrison } : {}) };
            o = h;
          }
        }
      };
      if (nativeCoefficients && !electricAssaultSupport && i.map?.tileOccupation?.getObjectsOnTile) {
        let wall: { tile: AttackTraitTile; weapon: AttackTraitWeapon; score: number } | undefined;
        const considerWall = !firing && e.owner.nativeHouseDifficulty?.destroyWalls && t.warhead.rules.wall &&
          t.projectileRules.isAntiGround !== false ? (tile: AttackTraitTile, occupants: readonly AttackTraitObject[]) => {
            if (n.target || !hasHostileWall(occupants, e, (source, target) => i.areFriendly(source, target))) return;
            const weapon = this.selectWeaponFromList(e, undefined, tile, l, i, false, true, true);
            if (!weapon || !this.rangeHelper.isInWeaponRange(e, tile, weapon, i.rules) ||
              !this.losHelper.hasLineOfSight(e, tile, weapon)) return;
            const { x, y, z } = e.position.worldPosition;
            const score = Math.trunc((e.primaryWeapon?.range ?? 0) * Coords.LEPTONS_PER_TILE) - nativeTeamDistance(
              [x, z, Coords.worldToTileHeight(y) * 104],
              [(tile.rx + 0.5) * Coords.LEPTONS_PER_TILE, (tile.ry + 0.5) * Coords.LEPTONS_PER_TILE, 0],
            );
            if (score > (wall?.score ?? 0)) wall = { tile, weapon, score };
          } : undefined;
        this.scanNativeTargets(e, i, nativeRadius, l, (t.rules.damage ?? 0) < 0, controller, considerTarget, considerWall, ring => {
          if (n.target && (ring === Math.trunc(nativeRadius / 4) || ring === Math.trunc(nativeRadius / 2))) return true;
          if (!wall) return false;
          n = { wallTile: wall.tile, weapon: wall.weapon };
          return true;
        }, undefined, checkMovementZone);
      } else {
        for (const target of this.scanTechnosAround(e, c, i)) considerTarget(target);
      }
      if (distributed) {
        const selected = distributed.select();
        if (selected && 'isTechno' in selected.target) {
          const garrison = !controller && this.canAcquireNativeGarrison(e, selected.target, i, 'cell');
          return { target: selected.target, weapon: selectedWeapons!.get(selected.target), ...(garrison ? { garrison } : {}) };
        }
        return {};
      }
      return (
        n.target &&
          e.rules.distributedFire &&
          this.updateDistributedFireHistory(n as AttackTraitScanResult & { target: AttackTraitObject }),
        n
      );
    }
    private scanNativeEngineer(
      source: AttackTraitObject, game: AttackTraitGame, radius: number,
      guardRange?: number, guardTile?: AttackTraitTile, checkMovementZone = false,
    ): AttackTraitScanResult {
      const lost = game.scenarioTeamRuntime?.getNativeEngineerLostBuilding?.(source.owner, source) as AttackTraitObject | undefined;
      if (lost) return { target: lost };
      const conditionRed = game.rules.audioVisual?.conditionRed ?? 0.25;
      const weights = game.rules.general.threat.getNativeCoefficients(source.rules.ini);
      const enemy = game.scenarioTeamRuntime?.getNativeAiEnemy(source.owner);
      const areaGuard = source.guardMode && !source.guardArea?.holdGround;
      let target: AttackTraitObject | undefined;
      let bestScore = 0;
      this.scanNativeTargets(source, game, radius, [], false, undefined, candidate => {
        const allied = game.areFriendly(source, candidate);
        if (!game.isValidTarget(candidate) || !nativeEngineerCandidate(candidate, source.owner, allied, conditionRed) ||
          (guardRange !== undefined && (!this.rangeHelper.isInRange(source, candidate, 0, guardRange, false) ||
            (guardTile && !this.rangeHelper.isInRange2(guardTile, candidate, 0, guardRange))))) return;
        const distance = this.getNativeThreatDistance(source, candidate) / Coords.LEPTONS_PER_TILE;
        const weapon = this.selectWeaponVersus(source, candidate, game);
        const score = this.computeNativeThreat(candidate, source, weapon, distance, game, weights, enemy);
        if (score > bestScore) {
          target = candidate;
          bestScore = score;
        }
      }, undefined, ring => !!target && (ring === Math.trunc(radius / 4) || ring === Math.trunc(radius / 2)),
      candidate => areaGuard && stopsNativeEngineerCellWalk(candidate, candidate.owner, conditionRed), checkMovementZone);
      return { target };
    }
    /** Greatest_Threat 0x006F8DF0: airborne pre-pass and ordered ground rings. */
    private scanNativeTargets(
      source: AttackTraitObject,
      game: AttackTraitGame,
      radius: number,
      weapons: readonly AttackTraitWeapon[],
      healer: boolean,
      controller: AttackTraitObject['owner'] | undefined,
      considerTarget: (target: AttackTraitObject) => void,
      considerWall: ((tile: AttackTraitTile, occupants: readonly AttackTraitObject[]) => void) | undefined,
      endRing: (ring: number) => boolean,
      engineerStopsAt?: (candidate: AttackTraitObject) => boolean,
      checkMovementZone = false,
    ): void {
      if (radius <= 0) return;
      const center = source.isBuilding() ? source.centerTile : source.tile;
      const attacksAllies = source.rules.attackFriendlies || source.berserkTrait?.isActive();
      if (weapons.some((weapon) => weapon.projectileRules.isAntiAir)) {
        const air = game.scenarioTeamRuntime?.getNativeAirTargets?.(center, radius) as Iterable<AttackTraitObject> | undefined;
        for (const candidate of air ?? []) {
          if (candidate !== source && candidate.zone === ZoneType.Air && (controller || attacksAllies || !game.areFriendly(source, candidate))) {
            considerTarget(candidate);
          }
        }
        if (weapons.every((weapon) => weapon.projectileRules.isAntiGround === false)) return;
      }
      const map = game.map;
      // Greatest_Threat mask 2 restricts ground cells before scanning their
      // lists. The airborne pre-pass and separate wall candidate are retained.
      const movementZone = source.rules.movementZone;
      const scannerZone = checkMovementZone && !source.isBuilding() && !source.isAircraft()
        ? map.getNativeMovementZoneId?.(source.tile, movementZone, true) : undefined;
      const scanCell = (rx: number, ry: number): void => {
        if (rx < 0 || ry < 0) return;
        const tile = map.tiles.getByMapCoords(rx, ry);
        if (!tile) return;
        if (scannerZone !== undefined && scannerZone !== nativeNoBridgeRecord) {
          const candidateZone = map.getNativeMovementZoneId?.(tile, movementZone, true);
          if (candidateZone !== undefined && candidateZone !== scannerZone) {
            if (considerWall) considerWall(tile, map.tileOccupation.getObjectsOnTile(tile) as AttackTraitObject[]);
            return;
          }
        }
        const occupants = map.tileOccupation.getObjectsOnTile(tile) as AttackTraitObject[];
        const objects = occupants.filter(object => !object.isUnit() ||
          (game.scenarioTeamRuntime?.getNativeCombatZone?.(object) ?? object.zone) !== ZoneType.Air).reverse();
        const deck = objects.filter((object) => object.isTechno() && object.onBridge);
        // The native cell routine returns its first hostile Techno before
        // Evaluate_Candidate can reject it. Never try another from that cell.
        let target: AttackTraitObject | undefined;
        for (const occupant of deck.length ? deck : objects) {
          if (occupant === source) continue;
          if (!occupant.isTechno() || occupant.rules.wall) {
            target = undefined;
            continue;
          }
          target = occupant;
          const ally = game.areFriendly(source, occupant);
          if (healer ? ally && occupant.healthTrait.health < 100 : attacksAllies ||
            (controller ? controller === occupant.owner || game.alliances.areAllied(controller, occupant.owner) : !ally) ||
            engineerStopsAt?.(occupant)) break;
        }
        if (target && (healer || controller || attacksAllies || engineerStopsAt || !game.areFriendly(source, target))) considerTarget(target);
        considerWall?.(tile, objects);
      };
      for (let ring = 0; ring < radius; ring++) {
        for (let dx = -ring; dx <= ring; dx++) {
          for (const dy of [-ring, ring]) {
            scanCell(center.rx + dx, center.ry + dy);
          }
        }
        for (let dy = 1 - ring; dy < ring; dy++) {
          for (const dx of [-ring, ring]) {
            scanCell(center.rx + dx, center.ry + dy);
          }
        }
        if (endRing(ring)) return;
      }
    }
    scanForBombDisarmTarget(
      source: AttackTraitObject,
      weapon: AttackTraitWeapon,
      game: AttackTraitGame,
      guardScanRange: number | undefined,
      guardTile: AttackTraitTile | undefined,
    ): AttackTraitScanResult {
      let selected: AttackTraitScanResult = {};
      let bestTicks = Number.POSITIVE_INFINITY;
      let bestDistance = Number.POSITIVE_INFINITY;
      const scanRange =
        guardScanRange ??
        weapon.range +
          1 +
          3 +
          game.rules.elevationModel.bonusCap +
          (weapon.projectileRules.isAntiAir ? source.rules.airRangeBonus : 0);
      for (const candidate of this.scanTechnosAround(source, scanRange, game)) {
        if (
          !weapon.targeting.canTarget(candidate, candidate.tile, game, false, true) ||
          !game.isValidTarget(candidate)
        )
          continue;
        const inRange = guardScanRange
          ? this.rangeHelper.isInRange(
              source,
              candidate,
              weapon.minRange,
              guardScanRange,
              weapon.rules.cellRangefinding,
            ) &&
            (!guardTile || this.rangeHelper.isInRange2(guardTile, candidate, 0, guardScanRange))
          : this.rangeHelper.isInWeaponRange(source, candidate, weapon, game.rules);
        if (!inRange || !this.losHelper.hasLineOfSight(source, candidate, weapon)) continue;
        const ticksLeft = candidate.tntChargeTrait?.getTicksLeft() ?? Number.POSITIVE_INFINITY;
        const distance = this.rangeHelper.distance3(source, candidate) / Coords.LEPTONS_PER_TILE;
        if (ticksLeft < bestTicks || (ticksLeft === bestTicks && distance < bestDistance)) {
          selected = { target: candidate, weapon };
          bestTicks = ticksLeft;
          bestDistance = distance;
        }
      }
      return selected;
    }
    scanTechnosAround(e: AttackTraitObject, t: number, i: AttackTraitGame): Iterable<AttackTraitObject> {
      let r = e.getFoundation();
      const s = new Vector2(e.tile.rx, e.tile.ry),
        a = new Vector2(e.tile.rx + r.width - 1, e.tile.ry + r.height - 1);
      (s.addScalar(-t), a.addScalar(t));
      return i.map.technosByTile.queryRange(new Box2(s, a));
    }
    canPassiveAcquire(e: AttackTraitObject, t: AttackTraitGame): boolean | undefined {
      // Civilian=yes/Insignificant=yes normally protects ambient traffic from
      // opportunity fire.  A campaign can deliberately enlist that same
      // object type into an active combat House, however: SOV07 changes its
      // Civie1 crowd to the IQ=5 BadGuy1 House before the AngryMob attack,
      // while ALL03 places CIV1/2/3 directly in the IQ=4 CivilianArmy House.
      // Those are combatants, not ambient civilians, despite retaining the
      // shared CIV* rules.  Keep this scenario-House distinction here rather
      // than rewriting map rules or making every multiplayer-owned civilian a
      // target.  IQ=0 VIP/traffic Houses also remain protected.
      // Units that already opted out of fighting (CanPassiveAquire=no and
      // CanRetaliate=no, e.g. [COW]) stay excluded in campaign and skirmish.
      const optedOutOfCombat =
        e.rules.canPassiveAquire === false && e.rules.canRetaliate === false;
      const activeScenarioCivilian =
        e.rules.civilian &&
        !optedOutOfCombat &&
        e.owner.scenarioHouseName !== undefined &&
        (e.owner.scenarioIq ?? 0) > 0 &&
        e.owner.isCombatant();
      return (
        !e.owner.isNeutral &&
        (activeScenarioCivilian ||
          (!e.rules.civilian &&
            (!e.rules.insignificant || (e.isBuilding() && e.garrisonTrait?.isOccupied())) &&
            (1 < e.rules.threatPosed ||
              (e.isBuilding() && e.garrisonTrait?.isOccupied()) ||
              (0 < e.rules.specialThreatValue && !e.isBuilding()) ||
              e.rules.harvester ||
              // Aircraft remain valid passive targets even when their rules use
              // ThreatPosed=0.  RA2's scripted cargo fly-overs (ALL01) rely on
              // nearby anti-air defenses engaging CARGOPLANE; the surrounding
              // scan pipeline still enforces alliances, LegalTarget and AA/AG.
              e.isAircraft() ||
              e.name === t.rules.general.paradrop.paradropPlane)))
      );
    }
    computeThreat(
      e: AttackTraitObject,
      t: AttackTraitObject,
      i: AttackTraitWeapon,
      r: number,
      s: AttackTraitGame['rules']['general']['threat'],
    ): number {
      let a: number;
      let n =
        [e.primaryWeapon, e.secondaryWeapon]
          .filter(isNotNullOrUndefined)
          .map((e) => e.warhead.rules.verses.get(t.rules.armor) ?? 0)
          .reduce((e, t) => Math.max(e, t), 0) * s.targetEffectivenessCoefficientDefault;
      return (
        e.attackTrait?.currentTarget?.obj === t && (n *= -1),
        (n += e.rules.specialThreatValue * s.targetSpecialThreatCoefficientDefault),
        (n += (i.warhead.rules.verses.get(e.rules.armor) ?? 0) * s.myEffectivenessCoefficientDefault),
        (n += (e.healthTrait.health / 100) * s.targetStrengthCoefficientDefault),
        (n += r * s.targetDistanceCoefficientDefault),
        (n += 1e5),
        t.rules.vhpScan !== VhpScan.None &&
          ((a = e.healthTrait.getProjectedHitPoints()),
          t.rules.vhpScan === VhpScan.Strong
            ? a <= 0 && (n = Number.NEGATIVE_INFINITY)
            : t.rules.vhpScan === VhpScan.Normal &&
              (a <= 0 ? (n /= 2) : a <= e.healthTrait.maxHitPoints / 2 && (n *= 2))),
        t.rules.distributedFire && (n -= 1e6 * (this.distributedFireHistory.get(e) ?? 0)),
        n
      );
    }

    private getNativeThreatDistance(source: AttackTraitObject, target: AttackTraitObject): number {
      const coordinate = ({ position: { worldPosition: { x, y, z } } }: AttackTraitObject) =>
        [Math.trunc(x), Math.trunc(z), Math.round(Coords.worldToTileHeight(y) * 104)] as const;
      return nativeTeamDistance(coordinate(source), coordinate(target));
    }

    private canAutoAcquireLandTarget(source: AttackTraitObject, target: AttackTraitObject, game: AttackTraitGame): boolean {
      // Evaluate_Candidate @ 0x006F7D55: LandTargeting=2 permits ordered
      // or retaliatory fire on land, but excludes low targets whose cell
      // land type is not Water from autonomous Guard and Hunt scans.
      if (source.rules.landTargeting !== LandTargeting.LandSecondary || target.tile.landType === LandType.Water) return true;
      const bridge = target.onBridge ? game.map.tileOccupation.getBridgeOnTile(target.tile) : undefined;
      return target.tileElevation - (bridge?.tileElevation ?? 0) >= 2;
    }

    getNativeHuntThreat(source: AttackTraitObject, target: AttackTraitObject, game: AttackTraitGame, scanDistance?: number): number {
      if (!this.canAutoAcquireLandTarget(source, target, game)) return Number.NEGATIVE_INFINITY;
      const coefficients = game.rules.general.threat.getNativeCoefficients(source.rules.ini);
      const weapon = this.selectWeaponVersus(source, target, game);
      const enemy = game.scenarioTeamRuntime?.getNativeAiEnemy(source.owner);
      // Hunt and Rescue supply CoordStruct; 0x0070D021 leaves distance in leptons.
      // The ring and air scans supply NullCoord, which divides distance by 256.
      const distance = scanDistance ?? this.getNativeThreatDistance(source, target);
      return this.computeNativeThreat(target, source, weapon, distance, game, coefficients, enemy);
    }

    private scoreNativeThreat(
      target: AttackTraitObject,
      source: AttackTraitObject,
      weapon: AttackTraitWeapon | undefined,
      distance: number,
      game: AttackTraitGame,
      weights: NativeThreatCoefficients,
      enemy: object | undefined,
    ): number {
      const returnWeapon = target.attackTrait?.selectWeaponVersus(target, source, game);
      let score = returnWeapon ? multiplyChopped(returnWeapon.warhead.rules.verses.get(source.rules.armor) ?? 0,
        weights.targetEffectiveness) : 0;
      if (target.attackTrait?.currentTarget?.obj === source) score = -score;
      score = addChopped(score, multiplyChopped(target.rules.specialThreatValue, weights.targetSpecialThreat));
      if (target.owner === enemy) score = addChopped(score, game.rules.general.threat.enemyHouseThreatBonus);
      if (weapon) score = addChopped(score, multiplyChopped(weapon.warhead.rules.verses.get(target.rules.armor) ?? 0, weights.myEffectiveness));
      const healthRatio = divideChoppedIntegers(target.healthTrait.getHitPoints(), target.healthTrait.maxHitPoints);
      score = addChopped(score, multiplyChopped(healthRatio, weights.targetStrength));
      const weaponRange = Math.trunc(weapon?.rules.iniRange ?? source.rules.guardRange);
      const beyondRange = Math.max(0, (Math.trunc(distance) - weaponRange) | 0);
      return addChopped(addChopped(score, multiplyChopped(beyondRange, weights.targetDistance)), 100_000);
    }

    private computeNativeThreat(
      target: AttackTraitObject, source: AttackTraitObject, weapon: AttackTraitWeapon | undefined,
      distance: number, game: AttackTraitGame, weights: NativeThreatCoefficients, enemy: object | undefined,
    ): number {
      const rawScore = this.scoreNativeThreat(target, source, weapon, distance, game, weights, enemy);
      // _ftol converts to signed 64 bit before Evaluate_Candidate reads EAX.
      let score = rawScore >= -(2 ** 63) && rawScore < 2 ** 63 ? rawScore | 0 : 0;
      if (source.rules.vhpScan !== VhpScan.None) {
        const projected = target.healthTrait.getProjectedHitPoints();
        if (source.rules.vhpScan === VhpScan.Strong && projected <= 0) return Number.NEGATIVE_INFINITY;
        if (source.rules.vhpScan === VhpScan.Normal) {
          if (projected <= 0) score = Math.trunc(score / 2);
          else if (projected <= target.healthTrait.maxHitPoints / 2) score = Math.imul(score, 2);
        }
      }
      if (!score) return Number.NEGATIVE_INFINITY;
      return Math.max(1, score);
    }

    rememberNativeDistributedShot(target: { obj?: object; tile: AttackTraitTile }): void {
      const distributed = this.nativeDistributedFire ??= new NativeDistributedFire();
      distributed.remember((target.obj as AttackTraitObject | undefined) ?? target.tile);
    }

    expireNativeDistributedTarget(target: object): void {
      this.nativeDistributedFire?.expire(target as AttackTraitObject);
    }

    getHash(): number {
      const state = this.nativeDistributedFire;
      if (!state || (!state.candidates.length && !state.history.length)) return 0;
      const identity = (target: AttackTraitObject | AttackTraitTile) => 'isTechno' in target
        ? [1, target.id] : [0, target.rx, target.ry];
      return fnv32a([
        state.candidates.length, ...state.candidates.flatMap(({ target, score }) => [...identity(target), score]),
        state.history.length, ...state.history.flatMap(identity),
      ]);
    }
    updateDistributedFireHistory(e: { target: AttackTraitObject }): void {
      if (50 !== this.distributedFireHistory.get(e.target)) {
        for (var [t, i] of this.distributedFireHistory)
          (i--, i <= 0 ? this.distributedFireHistory.delete(t) : this.distributedFireHistory.set(t, i));
        this.distributedFireHistory.set(e.target, 50);
      }
    }
    clearDistributedTargeting(): void {
      this.distributedFireHistory.clear();
      this.nativeDistributedFire = undefined;
    }
    dispose(): void {
      this.clearDistributedTargeting();
    }
}
