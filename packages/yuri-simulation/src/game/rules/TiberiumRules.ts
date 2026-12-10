import type { TiberiumType } from '../../engine/type/TiberiumType';

type NumberRuleSection = {
  getNumber(key: string): number;
};

let __export_TiberiumRules: typeof i;
class i {
  readonly type: TiberiumType;
  value: number | undefined;

  constructor(type: TiberiumType) {
    this.type = type;
  }

  readIni(section: NumberRuleSection): this {
    return ((this.value = section.getNumber('Value')), this);
  }
}
__export_TiberiumRules = i;
export { __export_TiberiumRules as TiberiumRules };
