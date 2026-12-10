import { SimpleRunner } from '../../animation/SimpleRunner';
import { Animation } from '../../Animation';
import { AnimProps } from '../../AnimProps';
import { IniSection } from '../../../data/IniSection';
import { ShpFile } from '../../../data/ShpFile';
import type { AnimRunnerSpeed, RunnerAnimation } from './AnimRunnerTypes';

let __export_InvulnerableAnimRunner: typeof r;
class r extends SimpleRunner {
  animation: RunnerAnimation;
  minAmount: number;
  maxAmount: number;
  steps: number;

  constructor(e: AnimRunnerSpeed, t = -0.75, i = -0.5, r = 10, s = 10) {
    (super(), (this.minAmount = t), (this.maxAmount = i), (this.steps = r));
    let a = new AnimProps(new IniSection('dummy'), new ShpFile());
    ((a.rate = s),
      (a.loopEnd = r),
      (a.loopCount = -1),
      (this.animation = new Animation(a, e)),
      this.animation.stop());
  }
  animate(): void {
    this.animation.reset();
  }
  getValue(): number {
    return (
      this.minAmount +
      ((1 + Math.sin((2 * Math.PI * this.getCurrentFrame()) / this.steps)) / 2) * (this.maxAmount - this.minAmount)
    );
  }
}
__export_InvulnerableAnimRunner = r;
export { __export_InvulnerableAnimRunner as InvulnerableAnimRunner };
