import { ObjectRules } from './ObjectRules';

let __export_SmudgeRules: typeof r;
class r extends ObjectRules {
  burn: boolean | undefined;
  crater: boolean | undefined;
  width: number | undefined;
  height: number | undefined;

  parse(): void {
    (super.parse(),
      (this.burn = this.ini.getBool('Burn')),
      (this.crater = this.ini.getBool('Crater')),
      (this.width = this.ini.getNumber('Width', 1)),
      (this.height = this.ini.getNumber('Height', 1)));
  }
}
__export_SmudgeRules = r;
export { __export_SmudgeRules as SmudgeRules };
