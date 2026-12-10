import { IniSection } from '../../../../data/IniSection';
import { ShpFile } from '../../../../data/ShpFile';
import { Animation, AnimationState } from '../../../../engine/Animation';
import { AnimProps } from '../../../../engine/AnimProps';
import { Engine } from '../../../../engine/Engine';
import { BoxedVar } from '../../../../util/BoxedVar';
import type { RunnerAnimation } from '../../../../engine/renderable/entity/AnimRunnerTypes';

const UI_ANIM_SPEED = Engine.UI_ANIM_SPEED;

export enum AnimationType {
  None = 0,
  SlideIn = 1,
  SlideOut = 2,
}
export enum MenuButtonState {
  Hidden = 0,
  Unlit = 1,
  Normal = 2,
  Active = 3,
  Flashing = 4,
}

let __export_MenuSlotAnimationRunner: typeof h;
class h {
  delayFrames: number;
  buttonState: MenuButtonState;
  collapsed: boolean;
  currentAnimationType: AnimationType;
  flashingFrame: number;
  animation: RunnerAnimation | undefined;

  constructor(e = 0) {
    ((this.delayFrames = e),
      (this.buttonState = MenuButtonState.Hidden),
      (this.collapsed = !0),
      (this.currentAnimationType = AnimationType.None),
      (this.flashingFrame = 2));
  }
  slideIn(): void {
    ((this.currentAnimationType = AnimationType.SlideIn), this.initAnimation());
  }
  slideOut(): void {
    ((this.currentAnimationType = AnimationType.SlideOut), this.initAnimation());
  }
  initAnimation(): void {
    const e = new IniSection('');
    let t = new AnimProps(e, new ShpFile());
    t.loopEnd = 5;
    const i = new Animation(t, new BoxedVar(UI_ANIM_SPEED));
    this.animation = i;
  }
  tick(e: number): void {
    let t = this.animation;
    var i = this.currentAnimationType;
    if (
      (this.buttonState === MenuButtonState.Flashing && (this.flashingFrame = Math.floor(e / 500) % 2 == 0 ? 2 : 4),
      t && i !== AnimationType.None)
    ) {
      switch (t!.getState()) {
        case AnimationState.STOPPED:
          break;
        case AnimationState.NOT_STARTED:
          t!.start(e, this.delayFrames);
        case AnimationState.RUNNING:
        default:
          t!.update(e);
      }
      t!.getState() === AnimationState.STOPPED &&
        ((this.collapsed = i === AnimationType.SlideOut), (this.currentAnimationType = AnimationType.None));
    }
  }
  shouldUpdate(): boolean {
    return !0;
  }
  isStopped(): boolean {
    return this.currentAnimationType === AnimationType.None;
  }
  getCurrentFrame(): number {
    if (this.currentAnimationType !== AnimationType.None && this.animation!.getState() !== AnimationState.DELAYED) {
      var t = this.currentAnimationType === AnimationType.SlideIn ? -1 : 1;
      let e = this.buttonState !== MenuButtonState.Hidden ? 5 : 11;
      return (-1 == t && (e += 5), e + t * this.animation!.getCurrentFrame());
    }
    let e: number;
    if (this.collapsed) e = this.buttonState === MenuButtonState.Hidden ? 16 : 10;
    else if (this.buttonState === MenuButtonState.Hidden) e = 0;
    else if (this.buttonState === MenuButtonState.Unlit) e = 1;
    else if (this.buttonState === MenuButtonState.Normal) e = 2;
    else if (this.buttonState === MenuButtonState.Active) e = 4;
    else {
      if (this.buttonState !== MenuButtonState.Flashing) throw new Error(`Unknown buttonState "${this.buttonState}"`);
      e = this.flashingFrame;
    }
    return e;
  }
}
__export_MenuSlotAnimationRunner = h;
export { __export_MenuSlotAnimationRunner as MenuSlotAnimationRunner };
