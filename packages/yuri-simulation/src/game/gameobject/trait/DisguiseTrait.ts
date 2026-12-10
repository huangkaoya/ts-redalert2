import { ObjectType } from '../../../engine/type/ObjectType';
import { ObjectDisguiseChangeEvent, type ObjectDisguiseChangeEventPayload } from '../../event/ObjectDisguiseChangeEvent';
import { SideType } from '../../SideType';
import { AttackState } from './AttackTrait';
import { MoveState } from './MoveTrait';
import { NotifyDamage } from './interface/NotifyDamage';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';
import type { DisguiseOwner, ObjectDisguise } from './DisguiseTypes';

export interface DisguiseRules {
  type: ObjectType;
  name: string;
}
export interface DisguiseTraitOwner extends DisguiseOwner {
  country?: { id: number; side: SideType };
}
export type ActiveDisguise = ObjectDisguise<DisguiseRules, DisguiseTraitOwner>;
export interface DisguiseObject {
  rules: DisguiseRules & { permaDisguise: boolean; disguiseWhenStill: boolean };
  owner: DisguiseTraitOwner;
  isInfantry(): boolean;
  attackTrait?: { attackState: number };
  moveTrait: { moveState: number };
}
export interface DisguiseGame {
  rules: {
    general: {
      infantryBlinkDisguiseTime: number;
      alliedDisguise: string | undefined;
      sovietDisguise: string | undefined;
      thirdDisguise: string | undefined;
      defaultMirageDisguises: string[];
    };
    getObject(name: string, type: ObjectType.Infantry | ObjectType.Terrain): DisguiseRules;
  };
  events: { dispatch(event: ObjectDisguiseChangeEventPayload<DisguiseObject>): void };
  generateRandomInt(min: number, max: number): number;
}

let __export_DisguiseTrait: typeof h;
class h {
  isActive: boolean;
  cooldownTicks: number;
  disguisedAs: ActiveDisguise | undefined;
  constructor() {
    ((this.isActive = !1), (this.cooldownTicks = 0));
  }
  isDisguised(): boolean {
    return this.isActive;
  }
  getDisguise(): ActiveDisguise | undefined {
    return this.isActive ? this.disguisedAs : void 0;
  }
  hasTerrainDisguise(): boolean {
    return this.getDisguise()?.rules.type === ObjectType.Terrain;
  }
  disguiseAs(e: DisguiseObject, t: DisguiseObject, i: DisguiseGame): void {
    ((this.disguisedAs = {
      rules: e.rules,
      owner: e.owner,
    }),
      (this.isActive = !0),
      i.events.dispatch(new ObjectDisguiseChangeEvent(t)));
  }
  revealDisguise(e: DisguiseObject, t: DisguiseGame): void {
    ((this.cooldownTicks = t.rules.general.infantryBlinkDisguiseTime),
      (this.isActive = !1),
      t.events.dispatch(new ObjectDisguiseChangeEvent(e)));
  }
  [NotifySpawn.onSpawn](e: DisguiseObject, t: DisguiseGame): void {
    if (!this.disguisedAs && e.rules.permaDisguise && e.isInfantry() && e.owner.country) {
      const disguiseName = this.getDefaultInfantryDisguise(e.owner.country.side, t.rules.general);
      if (disguiseName) {
        const disguiseRules = t.rules.getObject(disguiseName, ObjectType.Infantry);
        ((this.disguisedAs = {
          rules: disguiseRules,
          owner: e.owner,
        }),
          (this.isActive = !0));
      }
    }
  }
  getDefaultInfantryDisguise(e: SideType, t: DisguiseGame['rules']['general']): string | undefined {
    switch (e) {
      case SideType.GDI:
        return t.alliedDisguise;
      case SideType.Nod:
        return t.sovietDisguise;
      case SideType.ThirdSide:
        return t.thirdDisguise;
      default:
        return;
    }
  }
  [NotifyTick.onTick](e: DisguiseObject, t: DisguiseGame): void {
    e.rules.permaDisguise ||
      (e.attackTrait?.attackState === AttackState.JustFired || e.moveTrait.moveState !== MoveState.Idle
        ? this.revealDisguise(e, t)
        : 0 < this.cooldownTicks
          ? this.cooldownTicks--
          : !this.isActive &&
            e.rules.disguiseWhenStill &&
            ((this.isActive = !0),
            (this.disguisedAs = {
              rules: this.selectRandomMirageDisguise(t),
              owner: void 0,
            }),
            t.events.dispatch(new ObjectDisguiseChangeEvent(e))));
  }
  [NotifyDamage.onDamage](e: DisguiseObject, t: DisguiseGame): void {
    this.revealDisguise(e, t);
  }
  selectRandomMirageDisguise(e: DisguiseGame): DisguiseRules {
    const t = e.rules.general.defaultMirageDisguises;
    if (!t.length) throw new Error('No default mirage disguises are defined');
    return e.rules.getObject(t[e.generateRandomInt(0, t.length - 1)], ObjectType.Terrain);
  }
}
__export_DisguiseTrait = h;
export { __export_DisguiseTrait as DisguiseTrait };
