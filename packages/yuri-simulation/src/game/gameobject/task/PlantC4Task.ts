import { GameSpeed } from '../../GameSpeed';
import { EnterObjectEvent, type EnterObjectEventPayload } from '../../event/EnterObjectEvent';
import { EnterBuildingTask } from './EnterBuildingTask';
import type {
  EnterBuildingGame,
  EnterBuildingTarget,
  EnterBuildingUnit,
} from './EnterBuildingTaskTypes';

export interface C4Owner {}
export interface C4Agent extends EnterBuildingUnit {
  owner: C4Owner;
}
export interface C4Target extends EnterBuildingTarget {
  isDestroyed: boolean;
  invulnerableTrait: { isActive(): boolean };
  c4ChargeTrait: { setCharge(ticks: number, attacker: { player: C4Owner; obj: C4Agent }): void };
}
export interface C4Game extends EnterBuildingGame<C4Target> {
  rules: { combatDamage: { c4Delay: number } };
  events: { dispatch(event: EnterObjectEventPayload<C4Target, C4Agent>): void };
}

let __export_PlantC4Task: typeof PlantC4Task;
class PlantC4Task extends EnterBuildingTask<C4Game, C4Target, C4Agent> {
  isAllowed(_e: C4Agent): boolean {
    return !this.target.isDestroyed && !this.target.invulnerableTrait.isActive();
  }
  onEnter(e: C4Agent): boolean {
    var t = Math.floor(60 * this.game.rules.combatDamage.c4Delay * GameSpeed.BASE_TICKS_PER_SECOND);
    return (
      this.target.c4ChargeTrait.setCharge(t, {
        player: e.owner,
        obj: e,
      }),
      this.game.events.dispatch(new EnterObjectEvent(this.target, e)),
      !1
    );
  }
  getTargetLinesConfig(_e: C4Agent): { target: C4Target; pathNodes: never[]; isAttack: boolean } {
    return {
      target: this.target,
      pathNodes: [],
      isAttack: !0,
    };
  }
}
__export_PlantC4Task = PlantC4Task;
export { __export_PlantC4Task as PlantC4Task };
