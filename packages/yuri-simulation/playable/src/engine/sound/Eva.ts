import { ChannelType } from './ChannelType';
import { EvaSpecs } from './EvaSpecs';
import type { EvaSpec } from './EvaSpecs';
import type { SoundPlaybackHandle } from './SoundPlaybackHandle';
import type { SoundAudioSystem, WavFileLike } from './Sound';
import type { EventLike } from '../../util/event';

type EvaAudioSystem = Pick<SoundAudioSystem, 'playWavFile'>;

interface EvaSound {
  audioSystem: EvaAudioSystem;
  getWavFile(name: string): WavFileLike | undefined;
}

interface FrameRenderer {
  onFrame: EventLike<number>;
}

type EvaSpecSource = InstanceType<typeof EvaSpecs>;
type QueuedEva = { name: string; spec: EvaSpec };

let __export_Eva: typeof i;
class i {
  evaSpecs: EvaSpecSource;
  sound: EvaSound;
  renderer: FrameRenderer;
  evaWaitingList: QueuedEva[];
  lastEvaEventBySpec: Map<EvaSpec, number>;
  currentEvaPlaying: SoundPlaybackHandle | undefined;
  handleFrame: (time: number) => void;

  constructor(evaSpecs: EvaSpecSource, sound: EvaSound, renderer: FrameRenderer) {
    ((this.evaSpecs = evaSpecs),
      (this.sound = sound),
      (this.renderer = renderer),
      (this.evaWaitingList = []),
      (this.lastEvaEventBySpec = new Map()),
      (this.handleFrame = (time) => {
        let nextSpec: EvaSpec | undefined;
        let wavFile: WavFileLike | undefined;
        this.currentEvaPlaying?.isPlaying()
          ? (this.evaWaitingList = this.evaWaitingList.filter(({ spec }) => spec.queue))
          : ((this.currentEvaPlaying = void 0),
            this.evaWaitingList.sort((left, right) => right.spec.priority - left.spec.priority),
            (this.evaWaitingList = this.evaWaitingList.filter(
              ({ spec }) => 5e3 <= time - (this.lastEvaEventBySpec.get(spec) || 0),
            )),
            this.evaWaitingList.length &&
              ((nextSpec = this.evaWaitingList.shift()?.spec),
              nextSpec &&
                (wavFile = this.sound.getWavFile(nextSpec.sound)) &&
                ((this.currentEvaPlaying = this.sound.audioSystem.playWavFile(wavFile, ChannelType.Voice)),
                this.lastEvaEventBySpec.set(nextSpec, time),
                this.evaWaitingList.splice(1))));
      }));
  }

  init(): void {
    this.renderer.onFrame.subscribe(this.handleFrame);
  }

  dispose(): void {
    (this.renderer.onFrame.unsubscribe(this.handleFrame), this.currentEvaPlaying?.stop());
  }

  removeQueued(name: string): void {
    this.evaWaitingList = this.evaWaitingList.filter((entry) => entry.name !== name);
  }

  play(name: string, queue = !1): void {
    let spec = this.evaSpecs.getSpec(name);
    spec
      ? (queue &&
          (spec = {
            ...spec,
            queue: !0,
          }),
        this.evaWaitingList.push({ name, spec }))
      : console.warn(`No EVA with name ${name} was found. Skipping.`);
  }
}
__export_Eva = i;
export { __export_Eva as Eva };
