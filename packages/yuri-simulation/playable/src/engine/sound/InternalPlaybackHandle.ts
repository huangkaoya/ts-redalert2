let __export_InternalPlaybackHandle: typeof i;
class i {
  playing: boolean;
  isLoop: boolean;
  stopRequested: boolean;
  sourceNode: AudioBufferSourceNode | undefined;
  gainNode: GainNode | undefined;
  panNode: StereoPannerNode | undefined;
  volumeRequested: number | undefined;
  panRequested: number | undefined;
  onStopRequested: (() => void) | undefined;

  constructor() {
    ((this.playing = !0), (this.isLoop = !1), (this.stopRequested = !1));
  }
  setNodes(sourceNode: AudioBufferSourceNode, gainNode: GainNode, panNode: StereoPannerNode): void {
    ((this.sourceNode = sourceNode),
      (this.gainNode = gainNode),
      (this.panNode = panNode),
      this.stopRequested
        ? this.stop()
        : (this.volumeRequested !== undefined && (gainNode.gain.value = this.volumeRequested),
          this.panRequested !== undefined && (panNode.pan.value = this.panRequested)));
  }
  isPlaying(): boolean {
    return this.playing;
  }
  stop(): void {
    this.onStopRequested?.();
    try {
      (this.sourceNode ? this.sourceNode.stop() : (this.stopRequested = !0), (this.playing = !1));
    } catch (error) {
      console.error(error);
    }
  }
  setVolume(volume: number): void {
    this.gainNode ? (this.gainNode.gain.value = volume) : (this.volumeRequested = volume);
  }
  setPan(pan: number): void {
    this.panNode ? (this.panNode.pan.value = pan) : (this.panRequested = pan);
  }
}
__export_InternalPlaybackHandle = i;
export { __export_InternalPlaybackHandle as InternalPlaybackHandle };
