import type { MusicSpec } from '../../../../engine/sound/MusicSpecs';

export interface MusicJukeboxMusic {
  getShuffleMode(): boolean;
  getRepeatMode(): boolean;
  getPlaylist(): MusicSpec[];
  getCurrentPlaylistItem(): MusicSpec | undefined;
  setShuffleMode(value: boolean): void;
  setRepeatMode(value: boolean): void;
  selectPlaylistItem(item: MusicSpec): void;
  stopPlaying(): void;
}

export interface MusicOptionsController extends MusicJukeboxMusic {
  serializeOptions(): string;
}

export interface MusicJukeboxProps {
  music: MusicJukeboxMusic;
  strings: StringLookup;
}
