import { PointerType } from '../../engine/type/PointerType';
import { AttackTask } from '../gameobject/task/AttackTask';
import { PlantC4Task } from '../gameobject/task/PlantC4Task';
import { MoveTask } from '../gameobject/task/move/MoveTask';
import { LosHelper } from '../gameobject/unit/LosHelper';
import { RangeHelper } from '../gameobject/unit/RangeHelper';
import { ArmorType } from '../type/ArmorType';
import { LocomotorType } from '../type/LocomotorType';
import { MovementZone } from '../type/MovementZone';
import { ZoneType } from '../gameobject/unit/ZoneType';
import { Order } from './Order';
import { OrderFeedbackType } from './OrderFeedbackType';
import { OrderType } from './OrderType';
import type {
  AttackOrderC4Target,
  AttackOrderGame,
  AttackOrderSource,
  AttackOrderTarget,
  AttackOrderTask,
  AttackOrderTile,
  AttackOrderWeapon,
} from './AttackOrderTypes';
import type { CreatedOrderTask } from './OrderFactoryTypes';

export type {
  AttackOrderGame,
  AttackOrderObject,
  AttackOrderSource,
  AttackOrderTarget,
  AttackOrderTask,
  AttackOrderTile,
  AttackOrderWeapon,
} from './AttackOrderTypes';

export class AttackOrder extends Order<AttackOrderSource, AttackOrderTarget> {
  feedbackType: OrderFeedbackType;
  forceAttack: boolean;
  isC4: boolean;
  ivanBombAllowed: boolean;
  protected readonly game: AttackOrderGame;
  private readonly losHelper: InstanceType<typeof LosHelper>;
  private readonly rangeHelper: RangeHelper;
  private readonly assumeDeployed?: boolean;

  constructor(game: AttackOrderGame, options: { forceAttack?: boolean; noIvanBomb?: boolean; assumeDeployed?: boolean } = {}) {
    super(options.forceAttack ? OrderType.ForceAttack : OrderType.Attack);
    this.game = game;
    this.assumeDeployed = options.assumeDeployed;
    this.isC4 = false;
    this.forceAttack = !!options.forceAttack;
    this.ivanBombAllowed = !options.noIvanBomb || !!options.forceAttack;
    this.targetOptional = false;
    this.feedbackType = OrderFeedbackType.None;
    this.rangeHelper = new RangeHelper(game.map.tileOccupation);
    this.losHelper = new LosHelper(game.map.tiles, game.map.tileOccupation);
  }

  getPointerType(isMinimapHover: boolean, sources: AttackOrderSource[]): PointerType {
    // Recomp What_Action: enslaved (SlaveOwner) → NoMove/NoAction, not Attack.
    if ((this.sourceObject as { slaveOwner?: unknown } | undefined)?.slaveOwner) {
      return isMinimapHover ? PointerType.NoActionMini : PointerType.NoMove;
    }
    if (!this.isAllowed()) return isMinimapHover ? PointerType.NoActionMini : PointerType.NoAction;
    if (this.isC4) return PointerType.C4;
    let weapon = this.sourceObject!.attackTrait?.selectWeaponVersus(this.sourceObject!, this.target!, this.game, this.forceAttack);
    if (weapon?.rules.sabotageCursor) return PointerType.C4;
    if (weapon?.rules.migAttackCursor && !isMinimapHover) return PointerType.AirStrike;
    if (this.ivanBombAllowed && this.sourceObject!.rules.ivan && weapon?.warhead.rules.ivanBomb) return PointerType.Dynamite;
    if (weapon?.warhead.rules.bombDisarm) return PointerType.DefuseBomb;
    if (weapon && weapon.rules.damage < 0) return PointerType.RepairMove;
    const inRange = sources.every((source) => {
      if (!source.attackTrait) return true;
      const candidateWeapon = source.attackTrait.selectWeaponVersus(source, this.target!, this.game, this.forceAttack);
      const location = this.target!.obj || this.target!.tile;
      return (
        !candidateWeapon ||
        (this.rangeHelper.isInWeaponRange(source, location, candidateWeapon, this.game.rules) &&
          this.losHelper.hasLineOfSight(source, location, candidateWeapon))
      );
    });
    return isMinimapHover ? PointerType.AttackMini : inRange ? PointerType.AttackRange : PointerType.AttackNoRange;
  }

  isValid(): boolean {
    const source = this.sourceObject!;
    if (!source.attackTrait) return false;
    if (
      this.forceAttack &&
      this.game.mapShroudTrait.getCommandShroud(source.owner)?.isShrouded(this.target!.tile, this.target!.obj?.tileElevation) &&
      !source.isBuilding()
    )
      return false;
    const target = this.target!.obj;
    const terrain = this.game.map.getGroundObjectsOnTile(this.target!.tile).find((gameObject) => gameObject.isTerrain());
    this.terminal = !target && !terrain;
    if (
      source.c4 &&
      target?.isBuilding() &&
      target.c4ChargeTrait &&
      (this.forceAttack || !this.game.areFriendly(source, target) || target.cabHutTrait)
    ) {
      this.isC4 = true;
      this.feedbackType = OrderFeedbackType.SpecialAttack;
      return true;
    }
    this.isC4 = false;
    this.feedbackType = OrderFeedbackType.Attack;
    if (!this.game.isValidTarget(target)) return false;
    if (!target && terrain?.rules.immune) return false;
    if (!(target || this.target!.tile !== source.tile || (source.isUnit() && source.zone === ZoneType.Air))) return false;
    if (Object.is(target, source)) return false;
    const weapon = source.attackTrait.selectWeaponVersus(source, this.target!, this.game, this.forceAttack,
      false, this.assumeDeployed);
    if (weapon?.rules.migAttackCursor) this.feedbackType = OrderFeedbackType.SpecialAttack;
    const rangeLocation = target || this.target!.tile;
    return (
      !!weapon &&
      !(!this.ivanBombAllowed && weapon.warhead.rules.ivanBomb) &&
      !(target?.isBuilding() && target.cabHutTrait && !weapon.warhead.rules.ivanBomb && !weapon.warhead.rules.bombDisarm) &&
      !!((source.isUnit() && source.moveTrait && !source.moveTrait.isDisabled()) ||
        this.rangeHelper.isInWeaponRange(source, rangeLocation, weapon, this.game.rules)) &&
      !(source.airSpawnTrait && weapon.rules.spawner && !this.game.map.isWithinBounds(this.target!.tile)) &&
      (!!this.forceAttack ||
        ((!target?.isBuilding() || !target.hospitalTrait) &&
          !!target?.healthTrait &&
          !target.isDestroyed &&
          !target.isCrashing &&
          (!(!target.isOverlay() || !(weapon.warhead.rules.wall || (weapon.warhead.rules.wood && target.rules.armor === ArmorType.Wood))) || target.isTechno())))
    );
  }

  isAllowed(): boolean {
    if ((this.sourceObject as { slaveOwner?: unknown } | undefined)?.slaveOwner) return false;
    return !this.sourceObject!.attackTrait!.isDisabled();
  }

  process(): CreatedOrderTask[] {
    if (this.isC4) {
      const c4Target = this.target!.obj! as AttackOrderC4Target;
      return [new PlantC4Task(this.game, c4Target)];
    }
    const weapon = this.sourceObject!.attackTrait!.selectWeaponVersus(this.sourceObject!, this.target!, this.game, this.forceAttack);
    return [new AttackTask(this.game, this.target!, weapon!, { force: this.forceAttack })];
  }

  onAdd(tasks: AttackOrderTask[], queued: boolean): boolean {
    const source = this.sourceObject!;
    if (!queued && source.isBuilding() && source.rules.isGattling) {
      const task = tasks.find((candidate) => candidate instanceof AttackTask && !candidate.isCancelling());
      if (task instanceof AttackTask && this.isValid() && this.isAllowed() && !this.isC4) {
        const target = this.target!;
        const weapon = source.attackTrait!.selectWeaponVersus(source, target, this.game, this.forceAttack);
        // BuildingClass::SetTarget replaces TarCom in the active attack mission.
        task.options = { force: this.forceAttack };
        task.requestTargetUpdate(target, weapon);
        return false;
      }
    }
    if (!queued && source.isUnit() && this.isValid() && this.isAllowed()) {
      if (source.rules.movementZone === MovementZone.Fly) {
        const task = tasks.find(
          (candidate) => (candidate.constructor === MoveTask || candidate.constructor === AttackTask) && !candidate.isCancelling(),
        );
        let taskToCancel: AttackOrderTask | undefined;
        if (task) {
          if (source.moveTrait?.currentWaypoint?.tile === this.target!.tile || source.isAircraft() || task.constructor === AttackTask) taskToCancel = task;
          else {
            const weapon = this.sourceObject!.attackTrait!.selectWeaponVersus(this.sourceObject!, this.target!, this.game, this.forceAttack) as AttackOrderWeapon;
            const location = this.target!.obj || this.target!.tile;
            if (
              weapon.projectileRules.vertical &&
              task.constructor === MoveTask &&
              this.rangeHelper.isInWeaponRange(this.sourceObject!, location, weapon, this.game.rules)
            )
              taskToCancel = task;
          }
        }
        if (taskToCancel?.forceCancel(source)) tasks.splice(tasks.indexOf(taskToCancel));
      } else {
        if (tasks.length && (source.rules.locomotor === LocomotorType.Vehicle || source.rules.locomotor === LocomotorType.Ship)) source.moveTrait!.speedPenalty = 0.5;
        const task = tasks.find((candidate) => Object.is(candidate.constructor, AttackTask) && !candidate.isCancelling());
        const warhead = task?.getWeapon().warhead.rules;
        if (task && (warhead?.temporal || warhead?.airstrike)) {
          task.setForceAttack(this.forceAttack);
          task.requestTargetUpdate(this.target!);
          return false;
        }
      }
    }
    return true;
  }
}
