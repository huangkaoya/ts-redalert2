import { AnimationType, MenuSlotAnimationRunner } from './MenuSlotAnimationRunner';
import * as AnimationModule from '../../../../engine/Animation';
import type { AnimationStateValue } from '../../../../engine/Animation';

const AnimationState = AnimationModule.AnimationState as { DELAYED: AnimationStateValue };

let __export_MenuSdTopAnimRunner: typeof s;
class s extends MenuSlotAnimationRunner {
  getCurrentFrame(): number {
    if (this.currentAnimationType === AnimationType.None || this.animation!.getState() === AnimationState.DELAYED)
      return this.collapsed ? 5 : 0;
    {
      var t = this.currentAnimationType === AnimationType.SlideIn ? -1 : 1;
      let e = 0;
      return (-1 == t && (e += 5), e + t * this.animation!.getCurrentFrame());
    }
  }
}
__export_MenuSdTopAnimRunner = s;
export { __export_MenuSdTopAnimRunner as MenuSdTopAnimRunner };
