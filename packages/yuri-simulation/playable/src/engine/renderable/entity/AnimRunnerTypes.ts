import type { AnimationRunnerTarget } from '../../Animation';
import { AnimProps } from '../../AnimProps';
import type { ValueRef } from '../../../util/ValueRef';

export type AnimRunnerSpeed = ValueRef<number>;
export type RunnerAnimProps = InstanceType<typeof AnimProps>;
export interface RunnerAnimation extends AnimationRunnerTarget {
  props: Pick<RunnerAnimProps, 'loopCount'>;
  start(time: number, delayFrames?: number): void;
  reset(): void;
  stop(): void;
}
export type RunnerAnimationFactory = new (props: RunnerAnimProps, speed: AnimRunnerSpeed) => RunnerAnimation;
