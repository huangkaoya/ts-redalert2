import { getRandomInt } from '../util/math';

export type AnimationStateValue = 0 | 1 | 2 | 3 | 4;

export interface AnimationProps {
  reverse: boolean;
  end: number;
  rate: number;
  start: number;
  loopStart: number;
  loopEnd: number;
  loopCount: number;
  randomLoopDelay: [number, number] | undefined;
}

export interface AnimationSpeed {
  value: number;
}

export interface AnimationRunnerTarget {
  getState(): AnimationStateValue;
  start(time: number, delayFrames?: number): void;
  update(time: number): void;
  getCurrentFrame(): number;
  reset(): void;
}

enum AnimationState {
  NOT_STARTED,
  RUNNING,
  STOPPED,
  DELAYED,
  PAUSED,
}

let __export_Animation: typeof i;
class i implements AnimationRunnerTarget {
  props: AnimationProps;
  state: AnimationState;
  endLoopFlag: boolean;
  playToEndFlag: boolean;
  speed: AnimationSpeed;
  time!: number;
  frameNo!: number;
  loopNo!: number;
  delayFrames!: number;

  constructor(props: AnimationProps, speed: AnimationSpeed) {
    ((this.props = props),
      (this.state = AnimationState.NOT_STARTED),
      (this.endLoopFlag = !1),
      (this.playToEndFlag = !1),
      (this.speed = speed));
  }
  getState(): AnimationState {
    return this.state;
  }
  start(time: number, delayFrames = 0): void {
    ((this.time = time),
      (this.frameNo = this.props.reverse ? this.props.end : this.props.start),
      (this.loopNo = 0),
      (this.delayFrames = delayFrames),
      (this.state = delayFrames ? AnimationState.DELAYED : AnimationState.RUNNING));
  }
  pause(): void {
    this.state === AnimationState.RUNNING && (this.state = AnimationState.PAUSED);
  }
  unpause(): void {
    this.state === AnimationState.PAUSED && (this.state = AnimationState.RUNNING);
  }
  reset(): void {
    this.state = AnimationState.NOT_STARTED;
  }
  stop(): void {
    this.state = AnimationState.STOPPED;
  }
  update(time: number): void {
    const elapsedSeconds = (time - this.time) / 1e3;
    const elapsedFrames = Math.floor(elapsedSeconds * this.props.rate * this.speed.value);
    if (!(elapsedFrames < 1) && ((this.time = time), this.state !== AnimationState.PAUSED)) {
      if (0 < this.delayFrames) {
        if (((this.delayFrames = Math.max(0, this.delayFrames - elapsedFrames)), 0 < this.delayFrames))
          return void (this.state = AnimationState.DELAYED);
        this.state = AnimationState.RUNNING;
      }
      this.computeNextFrame(elapsedFrames) && (this.state = AnimationState.STOPPED);
    }
  }
  endLoop(): void {
    this.endLoopFlag = !0;
  }
  endLoopAndPlayToEnd(): void {
    ((this.endLoopFlag = !0), (this.playToEndFlag = !0));
  }
  rewind(): void {
    this.props.reverse
      ? (this.frameNo = this.loopNo ? this.props.loopEnd : this.props.end)
      : (this.frameNo = this.loopNo ? this.props.loopStart : this.props.start);
  }
  getCurrentFrame(): number {
    return this.frameNo;
  }
  computeNextFrame(frameCount: number): boolean {
    let frameNo = this.frameNo;
    for (; 0 < frameCount; ) {
      const loopEnd =
        this.endLoopFlag && this.playToEndFlag
          ? this.props.reverse
            ? this.props.start
            : this.props.end
          : this.props.reverse
            ? this.props.loopStart
            : this.props.loopEnd;
      if ((!this.props.reverse && frameNo + frameCount <= loopEnd) || (this.props.reverse && frameNo - frameCount >= loopEnd)) {
        frameNo += this.props.reverse ? -frameCount : frameCount;
        break;
      }
      if (-1 !== this.props.loopCount && this.loopNo >= this.props.loopCount - 1)
        return ((this.frameNo = loopEnd), !0);
      if (this.endLoopFlag) return !(this.endLoopFlag = !1);
      ((frameCount -= 1 + (this.props.reverse ? frameNo - loopEnd : loopEnd - frameNo)),
        (frameNo = this.props.reverse ? this.props.loopEnd : this.props.loopStart),
        this.loopNo++,
        this.props.randomLoopDelay &&
          ((this.state = AnimationState.DELAYED),
          (this.delayFrames = getRandomInt(this.props.randomLoopDelay[0], this.props.randomLoopDelay[1]))));
    }
    return ((this.frameNo = frameNo), !1);
  }
}
__export_Animation = i;
export { AnimationState, __export_Animation as Animation };
