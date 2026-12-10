import type { Mp3File } from '../../data/Mp3File';
import { getRandomInt } from '../../util/math';
import type { MusicSpec } from './MusicSpecs';

interface MusicAudioSystem {
  playMusicFile(file: Mp3File, repeat: boolean, onEnd?: () => void): Promise<boolean | void>;
  stopMusic(): void;
}

interface MusicFileProvider {
  get(fileName: string): Promise<Mp3File | undefined>;
}

interface MusicSpecProvider {
  getSpec(id: string): MusicSpec | undefined;
  getAll(): MusicSpec[];
}

let __export_MusicType: typeof MusicType;
let __export_Music: typeof Music;
enum MusicType {
  Normal = 0,
  NormalShuffle = 1,
  Intro = 'INTRO',
  Score = 'SCORE',
  Loading = 'LOADING',
  Credits = 'CREDITS',
  Options = 'RA2Options',
}

class Music {
  audioSystem: MusicAudioSystem;
  audioFiles: MusicFileProvider;
  musicSpecs: MusicSpecProvider;
  playlist: MusicSpec[];
  currentPlaylistIdx: number;
  shuffle: boolean;
  repeat: boolean;
  initialRepeatName: string | undefined;
  currentMusicType: MusicType | undefined;
  musicRequestQueue: Promise<void>;
  musicRequestId: number;
  disposed: boolean;

  constructor(audioSystem: MusicAudioSystem, audioFiles: MusicFileProvider, musicSpecs: MusicSpecProvider) {
    ((this.audioSystem = audioSystem),
      (this.audioFiles = audioFiles),
      (this.musicSpecs = musicSpecs),
      (this.playlist = []),
      (this.currentPlaylistIdx = -1),
      (this.shuffle = !1),
      (this.repeat = !1),
      (this.musicRequestQueue = Promise.resolve()),
      (this.musicRequestId = 0),
      (this.disposed = !1));
  }

  unserializeOptions(value: string): void {
    const [shuffle, repeat, initialRepeatName] = value.split(',');
    ((this.shuffle = Boolean(Number(shuffle))), (this.repeat = Boolean(Number(repeat))), (this.initialRepeatName = initialRepeatName));
  }

  serializeOptions(): string {
    return [
      Number(this.shuffle),
      Number(this.repeat),
      this.repeat && -1 !== this.currentPlaylistIdx ? this.playlist[this.currentPlaylistIdx].name : void 0,
    ].join(',');
  }

  getShuffleMode(): boolean {
    return this.shuffle;
  }

  getRepeatMode(): boolean {
    return this.repeat;
  }

  getPlaylist(): MusicSpec[] {
    return this.buildPlaylist(!1);
  }

  getCurrentPlaylistItem(): MusicSpec | undefined {
    if (-1 !== this.currentPlaylistIdx) return this.playlist[this.currentPlaylistIdx];
  }

  dispose(): void {
    ((this.disposed = !0), this.stopPlaying());
  }

  getMusicSpec(id: string): MusicSpec | undefined {
    const spec = this.musicSpecs.getSpec(id);
    if (spec) return spec;
    console.warn(`Music "${id}" is not defined`);
  }

  play(type: MusicType): Promise<void> {
    const requestId = ++this.musicRequestId;
    return (
      (this.musicRequestQueue = this.musicRequestQueue
        .catch(() => {})
        .then(() => this.playQueued(type, requestId))
        .catch((error: unknown) => {
          console.warn('Failed to play music', error);
        })),
      this.musicRequestQueue
    );
  }

  async playQueued(type: MusicType, requestId: number): Promise<void> {
    let repeatIndex: number;
    if (this.disposed || requestId !== this.musicRequestId || this.currentMusicType === type) return;
    if (type === MusicType.Normal || type === MusicType.NormalShuffle) {
      const shuffle = this.shuffle || type === MusicType.NormalShuffle;
      ((this.playlist = this.buildPlaylist(shuffle)), (this.currentPlaylistIdx = 0));
      !this.initialRepeatName ||
        (-1 !== (repeatIndex = this.playlist.findIndex((spec) => spec.name === this.initialRepeatName)) &&
          (this.currentPlaylistIdx = repeatIndex));
      this.playlist.length
        ? (await this.playSpec(this.playlist[this.currentPlaylistIdx], () => this.advancePlaylist(requestId), requestId)) &&
          requestId === this.musicRequestId &&
          (this.currentMusicType = type)
        : console.warn('No normal music specs found.');
    } else {
      const spec = this.getMusicSpec(type);
      spec
        ? (await this.playSpec(spec, void 0, requestId)) && requestId === this.musicRequestId && (this.currentMusicType = type)
        : console.warn(`No music spec found for type "${type}"`);
    }
  }

  stopPlaying(): void {
    ((this.musicRequestId++), this.audioSystem.stopMusic(), (this.currentMusicType = void 0));
  }

  setShuffleMode(enabled: boolean): void {
    if (enabled !== this.shuffle) {
      this.shuffle = enabled;
      const currentItem = -1 !== this.currentPlaylistIdx ? this.playlist[this.currentPlaylistIdx] : void 0;
      ((this.playlist = this.buildPlaylist(this.shuffle)),
        (this.currentPlaylistIdx = currentItem ? this.playlist.findIndex((spec) => spec === currentItem) : -1));
    }
  }

  setRepeatMode(enabled: boolean): void {
    this.repeat = enabled;
  }

  async playSpec(spec: MusicSpec, onEnd?: () => void, requestId = this.musicRequestId): Promise<boolean> {
    if (this.disposed || requestId !== this.musicRequestId) return !1;
    const file = await this.getMp3File(spec.sound);
    if (this.disposed || requestId !== this.musicRequestId || !file) return !1;
    const played = !!(await this.audioSystem.playMusicFile(file, spec.repeat, onEnd));
    if (this.disposed || requestId !== this.musicRequestId) {
      this.audioSystem.stopMusic();
      return !1;
    }
    return played;
  }

  async getMp3File(sound: string): Promise<Mp3File | undefined> {
    const filename = sound.toLowerCase() + '.mp3';
    let file: Mp3File | undefined;
    try {
      file = await this.audioFiles.get(filename);
    } catch (error) {
      return void console.error('Failed to fetch audio file', error);
    }
    if (file) return file;
    console.warn(`Audio file "${filename}" not found.`);
  }

  buildPlaylist(shuffle: boolean): MusicSpec[] {
    let playlist = this.musicSpecs.getAll().filter((spec) => spec.normal);
    return (shuffle && (playlist = this.shufflePlaylist(playlist)), playlist);
  }

  shufflePlaylist(playlist: MusicSpec[]): MusicSpec[] {
    const shuffled: MusicSpec[] = [];
    for (playlist = [...playlist]; playlist.length; ) shuffled.push(...playlist.splice(getRandomInt(0, playlist.length - 1), 1));
    return shuffled;
  }

  async advancePlaylist(requestId = this.musicRequestId): Promise<void> {
    if (!this.disposed && requestId === this.musicRequestId)
      try {
        ((this.currentPlaylistIdx = this.repeat
          ? this.currentPlaylistIdx
          : (this.currentPlaylistIdx + 1) % this.playlist.length),
          await this.playSpec(this.playlist[this.currentPlaylistIdx], () => this.advancePlaylist(requestId), requestId));
      } catch (error) {
        console.warn('Failed to advance music playlist', error);
      }
  }

  selectPlaylistItem(item: MusicSpec): Promise<void> {
    const requestId = ++this.musicRequestId;
    return (
      (this.musicRequestQueue = this.musicRequestQueue
        .catch(() => {})
        .then(() => this.selectPlaylistItemQueued(item, requestId))
        .catch((error: unknown) => {
          console.warn('Failed to select music playlist item', error);
        })),
      this.musicRequestQueue
    );
  }

  async selectPlaylistItemQueued(item: MusicSpec, requestId: number): Promise<void> {
    const index = this.playlist?.findIndex((spec) => spec === item);
    -1 !== index &&
      !this.disposed &&
      requestId === this.musicRequestId &&
      ((this.currentPlaylistIdx = index),
      this.audioSystem.stopMusic(),
      await this.playSpec(this.playlist[this.currentPlaylistIdx], () => this.advancePlaylist(requestId), requestId));
  }
}
__export_MusicType = MusicType;
__export_Music = Music;
export { __export_MusicType as MusicType, __export_Music as Music };
