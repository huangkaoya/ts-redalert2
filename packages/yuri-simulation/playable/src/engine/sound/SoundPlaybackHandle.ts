import type { AudioPlaybackControls } from './AudioPlaybackTypes';

export interface SoundPlaybackHandle extends AudioPlaybackControls {
  isLoop: boolean;
  isPlaying(): boolean;
}
