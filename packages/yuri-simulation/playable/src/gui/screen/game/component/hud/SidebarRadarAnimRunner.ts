import { IniSection } from '../../../../../data/IniSection';
import type { ShpFile } from '../../../../../data/ShpFile';
import { Animation, AnimationState } from '../../../../../engine/Animation';
import type { AnimationStateValue } from '../../../../../engine/Animation';
import { AnimProps } from '../../../../../engine/AnimProps';
import { Engine } from '../../../../../engine/Engine';
import { BoxedVar } from '../../../../../util/BoxedVar';

export enum AnimationType {
  None,
  RadarOff,
  RadarOn,
}

interface RadarAnimation {
  props: {
    end: number;
  };
  getState(): AnimationStateValue;
  start(time: number): void;
  update(time: number): void;
  getCurrentFrame(): number;
}

/** Unique ctor bridge for radar anim wiring. */
function constructRadarAnim<T>(
  Ctor: new (...args: any[]) => T,
  ...args: any[]
): T {
  return new Ctor(...args);
}

export class SidebarRadarAnimationRunner {
  private closed = true;
  private currentAnimationType = AnimationType.None;
  private animation: RadarAnimation | undefined;

  constructor(private readonly shpFile: ShpFile) {}

  radarOff(skipAnimation = false): void {
    this.currentAnimationType = AnimationType.RadarOff;
    if (!skipAnimation) this.initAnimation();
  }

  radarOn(skipAnimation = false): void {
    this.currentAnimationType = AnimationType.RadarOn;
    if (!skipAnimation) this.initAnimation();
  }

  private initAnimation(): void {
    const props = constructRadarAnim(AnimProps, new IniSection(''), this.shpFile);
    this.animation = constructRadarAnim(Animation, props, new BoxedVar(Engine.UI_ANIM_SPEED)) as RadarAnimation;
  }

  tick(time: number): void {
    const animation = this.animation;
    const animationType = this.currentAnimationType;
    if (!animation || animationType === AnimationType.None) return;
    const state = animation.getState();
    if (state !== AnimationState.STOPPED) {
      if (state === AnimationState.NOT_STARTED) animation.start(time);
      animation.update(time);
    }
    if (animation.getState() === AnimationState.STOPPED) {
      this.closed = animationType === AnimationType.RadarOff;
      this.currentAnimationType = AnimationType.None;
    }
  }

  shouldUpdate(): boolean {
    return true;
  }

  isStopped(): boolean {
    return this.currentAnimationType === AnimationType.None;
  }

  getCurrentFrame(): number {
    if (!this.animation) return this.currentAnimationType === AnimationType.RadarOn ? this.shpFile.numImages - 1 : 0;
    let direction = this.currentAnimationType === AnimationType.RadarOff ? -1 : 1;
    if (this.currentAnimationType === AnimationType.None && this.closed) direction *= -1;
    const startFrame = direction === -1 ? this.animation.props.end : 0;
    return startFrame + direction * this.animation.getCurrentFrame();
  }
}
