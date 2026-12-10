import { ObjectType } from '../../engine/type/ObjectType';
import { GameObject } from './GameObject';

interface SmudgeRulesLike {
  width: number;
  height: number;
  uiName: string;
}

class SmudgeImpl extends GameObject<SmudgeRulesLike> {
  declare rules: SmudgeRulesLike;

  static factory(name: string, rules: SmudgeRulesLike, art: unknown): SmudgeImpl {
    return new this(name, rules, art);
  }
  constructor(name: string, rules: SmudgeRulesLike, art: unknown) {
    super(ObjectType.Smudge, name, rules, art);
  }
  getFoundation(): { width: number; height: number } {
    return {
      width: this.rules.width,
      height: this.rules.height,
    };
  }
}

export const Smudge: typeof SmudgeImpl = SmudgeImpl;
export type Smudge = SmudgeImpl;
