import { DeathType } from '../common/DeathType';
import { AttackTask } from '../task/AttackTask';
import { MoveTask } from '../task/move/MoveTask';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyTick } from './interface/NotifyTick';
import type { MindControlGame } from './MindControlTypes';

export interface TemporalWeapon {
  rules: { damage: number };
}

export interface TemporalObject {
  name: string;
  owner: unknown;
  isDisposed: boolean;
  deathType: DeathType;
  attackTrait?: { currentTarget?: unknown };
  mindControllerTrait?: { releaseTargets(game: MindControlGame): void };
  warpedOutTrait: { isActive(): boolean; setActive(value: boolean, force: boolean, game: TemporalGame): void; expire(game: TemporalGame): void };
  temporalTrait: {
    attackers: Set<TemporalObject>;
    currentWeapon?: TemporalWeapon;
    eraseTicks?: number;
  };
  unitOrderTrait: { getCurrentTask(): unknown };
  healthTrait: { maxHitPoints: number };
}

export interface TemporalGame extends MindControlGame {
  destroyObject(object: TemporalObject, attackerInfo: { player: unknown; obj: TemporalObject; weapon: TemporalWeapon }, force: boolean): void;
}

let __export_TemporalTrait: typeof o;
class o {
  gameObject: TemporalObject | undefined;
  ticksWhenWarpedOut: boolean;
  attackers: Set<TemporalObject>;
  currentTarget: TemporalObject | undefined;
  currentWeapon: TemporalWeapon | undefined;
  eraseTicks: number | undefined;

  constructor(gameObject: TemporalObject) {
    ((this.gameObject = gameObject), (this.ticksWhenWarpedOut = !0), (this.attackers = new Set()));
  }
  [NotifyTick.onTick](object: TemporalObject, game: TemporalGame): void {
    if (
      (object.attackTrait && ((object.attackTrait.currentTarget && !object.warpedOutTrait.isActive()) || this.releaseCurrentTarget(game)),
      void 0 !== this.eraseTicks)
    )
      for (var attacker of this.attackers) {
        var weapon = attacker.temporalTrait.currentWeapon;
        if (!weapon) throw new Error(`Attacker "${attacker.name}" is no longer targeting "${object.name}"`);
        var damage = weapon.rules.damage;
        if (((this.eraseTicks -= damage), this.eraseTicks <= 0)) {
          ((object.deathType = DeathType.Temporal),
            game.destroyObject(
              object,
              {
                player: attacker.owner,
                obj: attacker,
                weapon,
              },
              !0,
            ),
            (this.eraseTicks = void 0));
          break;
        }
      }
  }
  getTarget(): TemporalObject | undefined {
    return this.currentTarget;
  }
  updateTarget(target: TemporalObject, weapon: TemporalWeapon, game: TemporalGame): void {
    if (this.currentTarget !== target) {
      (this.releaseCurrentTarget(game), (this.currentTarget = target), (this.currentWeapon = weapon));
      var attackerCount = target.temporalTrait.attackers.size;
      if ((target.temporalTrait.attackers.add(this.gameObject!), !attackerCount)) {
        // TemporalClass::InitiateWarp calls the victim's FreeAll (0x71AF3E–0x71AF48).
        target.mindControllerTrait?.releaseTargets(game);
        target.warpedOutTrait.setActive(!0, !0, game);
        let task = target.unitOrderTrait.getCurrentTask();
        (((task && task instanceof AttackTask) || task instanceof MoveTask) && (task as { cancel(): void }).cancel(),
          (target.temporalTrait.eraseTicks = 10 * target.healthTrait.maxHitPoints));
      }
    }
  }
  releaseCurrentTarget(game: TemporalGame): void {
    if (this.currentTarget) {
      if (!this.currentTarget.isDisposed) {
        let attackers = this.currentTarget.temporalTrait.attackers;
        (attackers.delete(this.gameObject!),
          attackers.size ||
            (this.currentTarget.warpedOutTrait.expire(game), (this.currentTarget.temporalTrait.eraseTicks = void 0)));
      }
      ((this.currentTarget = void 0), (this.currentWeapon = void 0));
    }
  }
  [NotifyDestroy.onDestroy](_object: TemporalObject, game: TemporalGame): void {
    this.releaseCurrentTarget(game);
  }
  dispose(): void {
    ((this.gameObject = void 0), this.attackers.clear());
  }
}
__export_TemporalTrait = o;
export { __export_TemporalTrait as TemporalTrait };
