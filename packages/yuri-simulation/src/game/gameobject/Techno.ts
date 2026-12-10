import { GameObject, type GameObjectRules, type GameObjectTraitCollection } from './GameObject';
import { TechnoRules } from '../rules/TechnoRules';
import { VeteranLevel } from './unit/VeteranLevel';
import { NotifyTick } from './trait/interface/NotifyTick';
import type { ArmedTrait } from './trait/ArmedTrait';
import type { AmmoTrait } from './trait/AmmoTrait';
import type { AirstrikeTrait, AirstrikeDesignator } from './trait/AirstrikeTrait';
import type { VeteranTrait } from './trait/VeteranTrait';
import type { BerserkTrait } from './trait/BerserkTrait';
import type { WarpedOutTrait } from './trait/WarpedOutTrait';

export type TechnoRuleValues = Pick<
  InstanceType<typeof TechnoRules>,
  'explodes' | 'radarInvisible' | 'c4' | 'crusher' | 'defaultToGuardArea' | 'cost' | 'sight' | 'uiName'
>;
export type TechnoTickTrait<Object, Game> = {
  ticksWhenWarpedOut?: boolean;
} & Record<symbol, (object: Object, game: Game) => void>;
export interface TechnoObject<Rules extends TechnoRuleValues = TechnoRuleValues, Art = unknown, Game = unknown> {
  type: number;
  name: string;
  rules: Rules;
  art: Art;
  traits: GameObjectTraitCollection;
  cachedTraits: { tick: TechnoTickTrait<TechnoObject<Rules, Art, Game>, Game>[] };
  armedTrait?: Pick<InstanceType<typeof ArmedTrait>, 'primaryWeapon' | 'secondaryWeapon'>;
  ammoTrait?: Pick<InstanceType<typeof AmmoTrait>, 'ammo'>;
  veteranTrait?: Pick<
    InstanceType<typeof VeteranTrait>,
    | 'veteranLevel'
    | 'xp'
    | 'getVeteranSightMultiplier'
    | 'setVeteranLevel'
    | 'applyVeteranAbilities'
    | 'transferFrom'
  >;
  warpedOutTrait: Pick<InstanceType<typeof WarpedOutTrait>, 'isActive'>;
  update(game: Game): void;
}

class TechnoImpl<
  Rules extends TechnoRuleValues & GameObjectRules = TechnoRuleValues & GameObjectRules,
  Art = unknown,
  Game = unknown,
  Tile = unknown,
> extends GameObject<Rules, Art, Game, Tile> {
  declare airstrikeTrait?: AirstrikeTrait;
  declare airstrikeDesignator?: AirstrikeDesignator;
  declare berserkTrait?: BerserkTrait;
  declare warpedOutTrait: Pick<InstanceType<typeof WarpedOutTrait>, 'isActive'>;
  declare armedTrait?: Pick<InstanceType<typeof ArmedTrait>, 'primaryWeapon' | 'secondaryWeapon'>;
  declare ammoTrait?: Pick<InstanceType<typeof AmmoTrait>, 'ammo'>;
  declare veteranTrait?: Pick<
    InstanceType<typeof VeteranTrait>,
    | 'veteranLevel'
    | 'xp'
    | 'getVeteranSightMultiplier'
    | 'setVeteranLevel'
    | 'applyVeteranAbilities'
    | 'transferFrom'
  >;
  declare cachedTraits: { tick: TechnoTickTrait<TechnoImpl<Rules, Art, Game, Tile>, Game>[] };
  explodes: boolean;
  radarInvisible: boolean;
  c4: boolean;
  crusher: boolean;
  defaultToGuardArea: boolean;
  guardMode: boolean;
  guardArea: unknown | undefined;
  purchaseValue: number;

  get primaryWeapon() {
    return this.armedTrait?.primaryWeapon;
  }
  get secondaryWeapon() {
    return this.armedTrait?.secondaryWeapon;
  }
  get ammo() {
    return this.ammoTrait?.ammo;
  }
  get sight() {
    return Math.min(
      TechnoRules.MAX_SIGHT,
      this.rules.sight * (this.veteranTrait?.getVeteranSightMultiplier() ?? 1),
    );
  }
  get veteranLevel() {
    return this.veteranTrait?.veteranLevel ?? VeteranLevel.None;
  }
  constructor(e: number, t: string, i: Rules, r: Art) {
    (super(e, t, i, r),
      (this.explodes = this.rules.explodes),
      (this.radarInvisible = this.rules.radarInvisible),
      (this.c4 = this.rules.c4),
      (this.crusher = this.rules.crusher),
      (this.defaultToGuardArea = this.rules.defaultToGuardArea),
      (this.guardMode = this.rules.defaultToGuardArea),
      (this.purchaseValue = this.rules.cost));
  }
  resetGuardModeToIdle() {
    ((this.guardMode = this.defaultToGuardArea), (this.guardArea = void 0));
  }
  update(e: Game): void {
    if (this.warpedOutTrait.isActive())
      for (const t of this.cachedTraits.tick) t.ticksWhenWarpedOut && t[NotifyTick.onTick](this, e);
    else super.update(e);
  }
  isTechno(): boolean {
    return !0;
  }
}

export const Techno: typeof TechnoImpl = TechnoImpl;
export type Techno<
  Rules extends TechnoRuleValues & GameObjectRules = TechnoRuleValues & GameObjectRules,
  Art = unknown,
  Game = unknown,
  Tile = unknown,
> = TechnoImpl<Rules, Art, Game, Tile>;
