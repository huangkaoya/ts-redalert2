import { getRandomInt } from '../../util/math';
import type { AudioLoopProfile } from '../../util/AudioLoopProfile';
import type { PlayAudioBuffer, ScheduledAudioItem } from './AudioPlaybackTypes';
import type { MinMaxPair } from './SoundSpec';

let __export_AudioLoop: typeof i;
class i {
  audioContext: BaseAudioContext;
  volume: number;
  pan: number;
  rate: number;
  delayMs: MinMaxPair | undefined;
  attack: boolean;
  decay: boolean;
  playBuffer: PlayAudioBuffer;
  isLoop: boolean;
  items: ScheduledAudioItem[];
  playing: boolean;
  buffers: AudioBuffer[] | undefined;
  timePointer!: number;
  bufferPointer: number | undefined;
  remainingLoops: number;
  handleSoundEnded: () => void;
  onBuffersReleased: (() => void) | undefined;

  constructor(
    e: BaseAudioContext,
    t: number,
    i: number,
    r: number,
    s: MinMaxPair | undefined,
    a: boolean,
    n: boolean,
    o: number,
    l: PlayAudioBuffer,
    readonly profile: AudioLoopProfile = 'baseline',
  ) {
    if (profile === 'timeline') {
      if (!Number.isFinite(r) || r <= 0) throw new Error('AudioLoop playback rate must be finite and positive');
      if (s && (!Number.isFinite(s.min) || !Number.isFinite(s.max) || s.min < 0 || s.max < s.min))
        throw new Error('AudioLoop delay range must be finite, nonnegative and ordered');
    }
    ((this.audioContext = e),
      (this.volume = t),
      (this.pan = i),
      (this.rate = r),
      (this.delayMs = s),
      (this.attack = a),
      (this.decay = n),
      (this.playBuffer = l),
      (this.isLoop = !0),
      (this.items = []),
      (this.playing = !1),
      (this.handleSoundEnded = () => {
        this.playing &&
          (this.removeCompleted(), this.fill(this.buffers!), this.remainingLoops || this.items.length || this.stop());
      }),
      (this.remainingLoops = o));
  }
  setBuffers(e: AudioBuffer[]): void {
    if (this.profile === 'timeline') {
      if (!e.length) throw new Error('AudioLoop requires at least one buffer');
      for (const buffer of e) {
        if (!Number.isFinite(buffer.duration) || buffer.duration <= 0)
          throw new Error('AudioLoop buffer duration must be finite and positive');
      }
      if (this.attack && this.remainingLoops > 0 && e.length < 2 + Number(this.decay))
        throw new Error('AudioLoop attack/decay sequence requires a middle buffer');
    }
    ((this.buffers = e),
      this.playing &&
        ((this.timePointer = Math.max(this.timePointer, this.audioContext.currentTime)), this.fill(this.buffers)));
  }
  start(e: number): void {
    if (this.playing) throw new Error('Already playing');
    ((this.timePointer = e), (this.playing = !0), this.buffers && this.fill(this.buffers));
  }
  isPlaying(): boolean {
    return this.playing;
  }
  stop(): void {
    var e: number;
    this.playing &&
      ((this.playing = !1),
      this.decay && this.buffers
        ? (this.removeCompleted(),
          this.items.length &&
            ((e = this.items[0].startTime + this.items[0].duration),
            this.items.splice(1).forEach((e) => e.handle.stop()),
            this.queueBuffer(this.buffers[this.buffers.length - 1], e)))
        : (this.items.forEach((e) => e.handle.stop()), (this.items.length = 0)));
    if (this.onBuffersReleased) {
      const release = this.onBuffersReleased;
      this.onBuffersReleased = undefined;
      this.buffers = undefined;
      release();
    }
  }
  setVolume(t: number): void {
    ((this.volume = t), this.items.forEach((e) => e.handle.setVolume(t)));
  }
  setPan(t: number): void {
    ((this.pan = t), this.items.forEach((e) => e.handle.setPan(t)));
  }
  add(e: ScheduledAudioItem): void {
    this.items.push(e);
  }
  removeCompleted(): void {
    this.items = this.items.filter((e) => this.profile === 'timeline' || this.onBuffersReleased
      ? e.startTime + e.duration > this.audioContext.currentTime
      : e.startTime + e.duration >= this.audioContext.currentTime);
  }
  fill(e: AudioBuffer[]): void {
    let t = this.items.length ? this.timePointer - this.items[0].startTime : 0;
    for (; t < 0.1 || this.items.length < 3; ) {
      if (!this.attack || void 0 !== this.bufferPointer) {
        if (this.remainingLoops <= 0) break;
        this.remainingLoops--;
      }
      this.attack
        ? (this.bufferPointer =
            void 0 === this.bufferPointer ? 0 : getRandomInt(1, e.length - 1 - (this.decay ? 1 : 0)))
        : (this.bufferPointer = getRandomInt(0, e.length - 1));
      const i = e[this.bufferPointer],
        r = this.queueBuffer(i, this.timePointer);
      ((this.timePointer += r), (t += r));
    }
  }
  queueBuffer(e: AudioBuffer, t: number): number {
    var i = this.delayMs ? getRandomInt(this.delayMs.min, this.delayMs.max) / 1e3 : 0,
      r = t + i,
      s = e.duration / this.rate;
    if (this.profile === 'timeline') return this.queueTimelineBuffer(e, t, r, s, i);
    let { handle: a, source: n } = this.playBuffer(e, r, this.volume, this.pan, this.rate);
    return (
      n.addEventListener('ended', this.handleSoundEnded),
      this.add({
        startTime: r,
        duration: s,
        handle: a,
      }),
      s + i
    );
  }

  private queueTimelineBuffer(buffer: AudioBuffer, timePointer: number, plannedStart: number, duration: number, delay: number): number {
    const plannedEnd = plannedStart + duration;
    if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(plannedEnd) || plannedEnd <= plannedStart || plannedEnd <= timePointer)
      throw new Error('AudioLoop segment must advance its finite timeline');
    const now = this.audioContext.currentTime;
    // Consume the same random selection, delay and loop count without allocating an expired source.
    if (plannedEnd <= now) return duration + delay;
    const startTime = Math.max(plannedStart, now);
    const offset = (startTime - plannedStart) * this.rate;
    const { handle, source } = this.playBuffer(buffer, startTime, this.volume, this.pan, this.rate, offset === 0 ? undefined : offset);
    source.addEventListener('ended', this.handleSoundEnded);
    this.add({ startTime, duration: offset === 0 ? duration : plannedEnd - startTime, handle });
    return duration + delay;
  }
}
__export_AudioLoop = i;
export { __export_AudioLoop as AudioLoop };
