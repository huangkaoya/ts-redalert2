import { SimpleRunner } from '../../animation/SimpleRunner';
import { Animation } from '../../Animation';
import { AnimProps } from '../../AnimProps';
import { IniSection } from '../../../data/IniSection';
import { ShpFile } from '../../../data/ShpFile';
import type { AnimRunnerSpeed, RunnerAnimation } from './AnimRunnerTypes';

let __export_HighlightAnimRunner: typeof r;
class r extends SimpleRunner {
  animation: RunnerAnimation;
  maxAmount: number;

  constructor(e: AnimRunnerSpeed, t = 0.5, i = 2, r = 5) {
    (super(), (this.maxAmount = t));
    let s = new AnimProps(new IniSection('dummy'), new ShpFile());
    ((s.rate = r),
      (s.loopEnd = i - 1),
      (s.loopCount = 2),
      (this.animation = new Animation(s, e)),
      this.animation.stop());
  }
  animate(e: number): void {
    ((this.animation.props.loopCount = e), this.animation.reset());
  }
  getValue(): number {
    return (1 - this.getCurrentFrame()) * this.maxAmount;
  }
}
__export_HighlightAnimRunner = r;
export { __export_HighlightAnimRunner as HighlightAnimRunner };
