import type { PlayAudioBuffer, ScheduledAudioItem } from './AudioPlaybackTypes';

let __export_AudioSequence: typeof i;
class i {
  audioContext: BaseAudioContext;
  volume: number;
  pan: number;
  rate: number;
  delayMs: number;
  playBuffer: PlayAudioBuffer;
  isLoop: boolean;
  items: ScheduledAudioItem[];
  playing: boolean;
  buffers: AudioBuffer[] | undefined;
  timePointer!: number;
  handleSoundEnded: () => void;
  onBuffersReleased: (() => void) | undefined;

  constructor(e: BaseAudioContext, t: number, i: number, r: number, s: number, a: PlayAudioBuffer) {
    ((this.audioContext = e),
      (this.volume = t),
      (this.pan = i),
      (this.rate = r),
      (this.delayMs = s),
      (this.playBuffer = a),
      (this.isLoop = !1),
      (this.items = []),
      (this.playing = !1),
      (this.handleSoundEnded = () => {
        this.playing && (this.removeCompleted(), this.items.length || (this.playing = !1, this.releaseOwnedBuffers()));
      }));
  }
  setBuffers(e: AudioBuffer[]): void {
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
    this.playing && ((this.playing = !1), this.items.forEach((e) => e.handle.stop()), (this.items.length = 0));
    this.releaseOwnedBuffers();
  }
  private releaseOwnedBuffers(): void {
    if (!this.onBuffersReleased) return;
    const release = this.onBuffersReleased;
    this.onBuffersReleased = undefined;
    this.buffers = undefined;
    release();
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
    this.items = this.items.filter((e) => this.onBuffersReleased
      ? e.startTime + e.duration > this.audioContext.currentTime
      : e.startTime + e.duration >= this.audioContext.currentTime);
  }
  fill(e: AudioBuffer[]): void {
    let t = this.delayMs ? this.delayMs / 1e3 : 0;
    for (const i of e) {
      const r = this.queueBuffer(i, this.timePointer, t);
      ((this.timePointer += r), (t = 0));
    }
  }
  queueBuffer(e: AudioBuffer, t: number, i: number): number {
    var r = t + i,
      s = e.duration / this.rate;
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
}
__export_AudioSequence = i;
export { __export_AudioSequence as AudioSequence };
