import { Player } from '../Player';
import { Country } from '../Country';
import { PowerTrait } from './trait/PowerTrait';
import { RadarTrait } from './trait/RadarTrait';
import {
  Production,
  type ProductionGameOptions,
  type ProductionObject,
  type ProductionRules,
} from './production/Production';
import { SideType } from '../SideType';
import { SuperWeaponsTrait } from './trait/SuperWeaponsTrait';
import { SharedDetectDisguiseTrait } from './trait/SharedDetectDisguiseTrait';
import type { Color } from '../../util/Color';
import type { CountryRulesLike } from '../rules/CountryRules';

export type PlayerFactoryPlayer = InstanceType<typeof Player>;
export type PlayerFactoryCountry = InstanceType<typeof Country>;

export interface PlayerFactoryRules<CountryRules = CountryRulesLike>
  extends ProductionRules {
  colors: { get(name: string): Color };
  countryRules: { values(): Iterable<CountryRules> };
}

let __export_PlayerFactory: typeof i;
class i<
  Rules extends PlayerFactoryRules = PlayerFactoryRules,
  GameOpts extends ProductionGameOptions = ProductionGameOptions,
  AvailableObjects extends ProductionObject[] = ProductionObject[],
> {
  rules: Rules;
  gameOpts: GameOpts;
  allAvailableObjects: AvailableObjects;

  constructor(e: Rules, t: GameOpts, i: AvailableObjects) {
    ((this.rules = e), (this.gameOpts = t), (this.allAvailableObjects = i));
  }
  createCombatant(
    e: string,
    t: PlayerFactoryCountry,
    i: number | undefined,
    r: Color,
    s: boolean,
    a: unknown,
  ): PlayerFactoryPlayer {
    const n = new Player(e, t, i, r);
    return (
      (n.isAi = s),
      (n.aiDifficulty = a),
      (n.powerTrait = new PowerTrait(n)),
      n.traits.add(n.powerTrait),
      (n.radarTrait = new RadarTrait()),
      n.traits.add(n.radarTrait),
      (n.superWeaponsTrait = new SuperWeaponsTrait()),
      n.traits.add(n.superWeaponsTrait),
      (n.production = Production.factory(n, this.rules, this.gameOpts, this.allAvailableObjects)),
      (n.sharedDetectDisguiseTrait = new SharedDetectDisguiseTrait()),
      n
    );
  }
  createObserver(e: string, t: Rules): PlayerFactoryPlayer {
    const i = new Player(e, void 0, void 0, t.colors.get('LightGrey'));
    return (
      (i.radarTrait = new RadarTrait()),
      i.traits.add(i.radarTrait),
      i.radarTrait.setDisabled(!1),
      i
    );
  }
  createNeutral(e: Rules, t: string): PlayerFactoryPlayer {
    const countryRules = [...e.countryRules.values()].find(
      (rules) => (rules as CountryRulesLike).side === SideType.Civilian,
    );
    if (!countryRules) throw new Error('Missing neutral country. No country found in rules with Civilian side');
    const country = new Country(countryRules as CountryRulesLike);
    const s = new Player(t, country, void 0, e.colors.get('LightGrey'));
    return ((s.powerTrait = new PowerTrait(s)), s.traits.add(s.powerTrait), s);
  }
}
__export_PlayerFactory = i;
export { __export_PlayerFactory as PlayerFactory };
