import { MixinRulesType } from './MixinRulesType';

export interface MixinRulesOptions {
  noDogEngiKills?: boolean;
}

export class MixinRules {
  static getTypes(options: MixinRulesOptions): MixinRulesType[] {
    const types: MixinRulesType[] = [];
    if (options.noDogEngiKills) types.push(MixinRulesType.NoDogEngiKills);
    return types;
  }
}
