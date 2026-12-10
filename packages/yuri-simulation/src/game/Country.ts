import { ObjectType } from '../engine/type/ObjectType';
import { SideType } from './SideType';
import type { CountryRulesLike } from './rules/CountryRules';

export interface CountryRulesRegistry {
  getCountry(id: string): CountryRulesLike;
}

let __export_Country: typeof i;
class i {
  rules: CountryRulesLike;

  static factory(id: string, rules: CountryRulesRegistry): i {
    return new this(rules.getCountry(id));
  }
  constructor(rules: CountryRulesLike) {
    this.rules = rules;
  }
  get id(): string | number {
    return this.rules.id;
  }
  get side(): SideType {
    return this.rules.side;
  }
  get name(): string {
    return this.rules.name;
  }
  isPlayable(): boolean {
    return this.rules.multiplay && !this.rules.multiplayPassive;
  }
  hasVeteranUnit(type: ObjectType, objectName: string): boolean {
    let veteranUnits: string[] = [];
    switch (type) {
      case ObjectType.Aircraft:
        veteranUnits = this.rules.veteranAircraft;
        break;
      case ObjectType.Infantry:
        veteranUnits = this.rules.veteranInfantry;
        break;
      case ObjectType.Vehicle:
        veteranUnits = this.rules.veteranUnits;
        break;
      default:
        throw new Error(`Unsupported object type "${ObjectType[type]}"`);
    }
    return veteranUnits.includes(objectName);
  }
}
__export_Country = i;
export { __export_Country as Country };
