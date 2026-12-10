import { FactoryType } from '../../rules/TechnoRules';
import { clamp } from '../../../util/math';
import type { AgentInfiltrationTrait } from './AgentTraitTypes';
import type { CreditPlayer } from '../../EconomyTypes';

export interface AgentTraitProduction {
  addStolenTech(side: number): void;
  addVeteranType(factoryType: number): void;
}
export interface AgentTraitOwner extends CreditPlayer {
  buildings: Iterable<{ rules: { spySat: boolean } }>;
  powerTrait?: { setBlackoutFor(ticks: number, game: AgentTraitGame): void };
  production?: AgentTraitProduction;
}
export interface AgentTraitAgent { owner: AgentTraitOwner; }
export interface AgentTraitTarget {
  name: string;
  owner: AgentTraitOwner;
  rules: { radar: boolean; power: number; storage: number; aiBasePlanningSide?: number };
  superWeaponTrait?: { getSuperWeapon(target: AgentTraitTarget): { resetTimer(): void } | undefined };
  factoryTrait?: { type: number };
}
export interface AgentTraitGame {
  mapShroudTrait: { resetShroud(owner: AgentTraitOwner, game: AgentTraitGame): void };
  rules: {
    general: { spyPowerBlackout: number; spyMoneyStealPercent: number };
    ai: { buildTech: string[] };
  };
}


let __export_AgentTrait: typeof i;
class i implements AgentInfiltrationTrait<AgentTraitAgent, AgentTraitTarget, AgentTraitGame> {
  infiltrate(e: AgentTraitAgent, t: AgentTraitTarget, i: AgentTraitGame): void {
    var r, s;
    (t.rules.radar && ![...t.owner.buildings].some((e) => e.rules.spySat) && i.mapShroudTrait.resetShroud(t.owner, i),
      0 < t.rules.power && ((r = i.rules.general.spyPowerBlackout), t.owner.powerTrait?.setBlackoutFor(r, i)),
      t.superWeaponTrait && t.superWeaponTrait.getSuperWeapon(t)?.resetTimer(),
      0 < t.rules.storage &&
        ((s = clamp(i.rules.general.spyMoneyStealPercent, 0, 1)),
        (s = Math.floor(t.owner.credits * s)),
        (t.owner.credits -= s),
        (e.owner.credits += s)),
      !i.rules.ai.buildTech.includes(t.name) ||
        (void 0 !== (s = t.rules.aiBasePlanningSide) && e.owner.production!.addStolenTech(s)),
      t.factoryTrait &&
        [FactoryType.InfantryType, FactoryType.UnitType].includes(t.factoryTrait.type) &&
        e.owner.production?.addVeteranType(t.factoryTrait.type));
  }
}
__export_AgentTrait = i;
export { __export_AgentTrait as AgentTrait };
