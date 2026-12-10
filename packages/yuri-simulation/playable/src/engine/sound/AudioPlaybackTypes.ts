export interface AudioPlaybackControls {
  stop(): void;
  setVolume(volume: number): void;
  setPan(pan: number): void;
}

export interface AudioPlaybackHandle extends AudioPlaybackControls {}

export interface ScheduledAudioPlayback {
  handle: AudioPlaybackHandle;
  source: AudioBufferSourceNode;
}

export interface ScheduledAudioItem {
  startTime: number;
  duration: number;
  handle: AudioPlaybackHandle;
}

export type PlayAudioBuffer = (
  buffer: AudioBuffer,
  startTime: number,
  volume: number,
  pan: number,
  rate: number,
  /** Offset into the original buffer, in buffer seconds (before playbackRate). */
  offsetSeconds?: number,
) => ScheduledAudioPlayback;
