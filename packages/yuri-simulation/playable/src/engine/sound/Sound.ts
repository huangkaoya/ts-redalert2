import { ChannelType } from './ChannelType';
import type { Mp3File } from '../../data/Mp3File';
import { SoundKey } from './SoundKey';
import { SoundControl } from './SoundSpecs';
import type { SoundSpecLike } from './SoundSpec';
import type { MinMaxPair } from './SoundSpec';
import { getRandomInt } from '../../util/math';
import { isNotNullOrUndefined } from '../../util/typeGuard';
import * as AudioDebugProbe from './AudioDebugProbe';
import type { SoundPlaybackHandle as SoundPlaybackHandleContract } from './SoundPlaybackHandle';

interface SoundPlaybackHandle extends SoundPlaybackHandleContract {}

export interface SoundAudioSystem {
  initialize(): void;
  dispose(): void;
  isSuspended(): boolean;
  initMusicLoop(): Promise<void>;
  resume(reason?: string): Promise<boolean | void>;
  playMusicFile(file: Mp3File, repeat: boolean, onEnd?: () => void): Promise<boolean | void>;
  stopMusic(): void;
  getDebugState?(): string;
  playWavLoop(
    files: WavFileLike[],
    channel: ChannelType,
    volume: number,
    pan: number,
    delay: MinMaxPair | undefined,
    rate: number,
    attack: boolean,
    decay: boolean,
    loopCount: number,
  ): SoundPlaybackHandle | undefined;
  playWavSequence(
    files: WavFileLike[],
    channel: ChannelType,
    volume: number,
    pan: number,
    delay: number,
    rate: number,
  ): SoundPlaybackHandle | undefined;
  playWavFile(
    file: WavFileLike,
    channel: ChannelType,
    volume?: number,
    pan?: number,
    delay?: number,
    rate?: number,
    loop?: boolean,
  ): SoundPlaybackHandle | undefined;
  setMuted(muted: boolean): void;
}

export interface WavFileLike {
  getData(): ArrayBuffer | Uint8Array;
  getRawData(): Uint8Array | undefined;
  isRawImaAdpcm(): boolean | undefined;
  setData(data: ArrayBuffer | Uint8Array): void;
}

interface WavFileProvider {
  get(fileName: string): WavFileLike | undefined;
}

interface SoundIniRules {
  getString(key: string): string;
}

interface AudioVisualRulesLike {
  ini: SoundIniRules | undefined;
}

interface SoundSpecsLike {
  getSpec(name: string | SoundKey): SoundSpecLike | undefined;
  getAll(): Iterable<SoundSpecLike>;
}

let __export_Sound: typeof i;
class i {
  audioSystem: SoundAudioSystem;
  audioFiles: WavFileProvider;
  soundSpecs: SoundSpecsLike;
  audioVisualRules: AudioVisualRulesLike;
  document: Document;
  playbackHandles: Map<string, SoundPlaybackHandle[]>;
  handleAudioUnlock: () => void;
  handleClick: (event: MouseEvent) => void;

  constructor(
    audioSystem: SoundAudioSystem,
    audioFiles: WavFileProvider,
    soundSpecs: SoundSpecsLike,
    audioVisualRules: AudioVisualRulesLike,
    document: Document,
  ) {
    ((this.audioSystem = audioSystem),
      (this.audioFiles = audioFiles),
      (this.soundSpecs = soundSpecs),
      (this.audioVisualRules = audioVisualRules),
      (this.document = document),
      (this.playbackHandles = new Map()),
      (this.handleAudioUnlock = () => {
        AudioDebugProbe.postAudioDebugEvent(
          'sound.audioUnlock',
          {
            audioStateBefore: this.audioSystem.getDebugState?.() ?? 'unknown',
          },
          !0,
        );
        this.audioSystem
          .resume('user-gesture')
          .then(() =>
            AudioDebugProbe.postAudioDebugEvent(
              'sound.audioUnlock.done',
              {
                audioStateAfter: this.audioSystem.getDebugState?.() ?? 'unknown',
              },
              !0,
            ),
          )
          .catch((error) => {
            AudioDebugProbe.postAudioDebugEvent(
              'sound.audioUnlock.failed',
              {
                audioStateAfter: this.audioSystem.getDebugState?.() ?? 'unknown',
                error: AudioDebugProbe.errorToJson(error),
              },
              !0,
            );
            console.error(error);
          });
      }),
      (this.handleClick = (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        target.matches('button, .menu-button:not(.disabled)')
          ? this.play(SoundKey.GUIMainButtonSound, ChannelType.Ui)
          : target.matches('.list-item')
            ? this.play(SoundKey.GenericClick, ChannelType.Ui)
            : target instanceof HTMLInputElement && ['checkbox', 'radio', 'range'].includes(target.type) && !target.disabled
              ? this.play(SoundKey.GUICheckboxSound, ChannelType.Ui)
              : ((target instanceof HTMLSelectElement && !target.disabled) || target.matches('.select:not(.disabled) *')) &&
                this.play(SoundKey.GUIComboOpenSound, ChannelType.Ui);
      }));
  }

  initialize(): void {
    (this.audioSystem.initialize(),
      this.document.addEventListener('pointerdown', this.handleAudioUnlock),
      this.document.addEventListener('keydown', this.handleAudioUnlock),
      this.document.addEventListener('touchend', this.handleAudioUnlock),
      this.document.addEventListener('click', this.handleClick));
  }

  dispose(): void {
    (this.audioSystem.dispose(),
      this.document.removeEventListener('pointerdown', this.handleAudioUnlock),
      this.document.removeEventListener('keydown', this.handleAudioUnlock),
      this.document.removeEventListener('touchend', this.handleAudioUnlock),
      this.document.removeEventListener('click', this.handleClick));
  }

  getSoundKey(key: SoundKey | string): string | SoundKey | undefined {
    let soundKey: string | SoundKey;
    if ('number' == typeof key && 'string' == typeof SoundKey[key]) {
      if (((soundKey = this.audioVisualRules.ini!.getString(SoundKey[key])), !soundKey)) return;
    } else soundKey = key;
    return soundKey;
  }

  getSoundSpec(key: SoundKey | string): SoundSpecLike | undefined {
    const soundKey = this.getSoundKey(key);
    if (soundKey) {
      const spec = this.soundSpecs.getSpec(soundKey);
      if (spec)
        return (
          AudioDebugProbe.shouldTraceSoundSpec(spec) &&
            AudioDebugProbe.postAudioDebugEvent('sound.spec.hit', {
              key: String(key),
              specName: String(spec.name),
              sounds: spec.sounds.map((sound) => String(sound)),
              limit: Number(spec.limit ?? 0),
              volume: Number(spec.volume ?? 0),
            }),
          spec
        );
      AudioDebugProbe.shouldTraceSoundName(soundKey) &&
        AudioDebugProbe.postAudioDebugEvent('sound.spec.miss', {
          key: String(key),
          soundKey: String(soundKey),
        });
      console.warn(`Sound "${soundKey}" is not defined`);
    } else console.warn(`No sound is defined for key "${'number' == typeof key ? SoundKey[key] : key}"`);
  }

  play(key: SoundKey, channel: ChannelType): SoundPlaybackHandle | undefined {
    this.audioSystem.resume('play').catch((error) => console.error(error));
    const spec = this.getSoundSpec(key);
    if (spec) {
      const loopCount = spec.control.has(SoundControl.Loop) ? spec.loop || Number.POSITIVE_INFINITY : 0;
      try {
        return this.playWithOptions(spec, channel, spec.volume / 100, 0, spec.limit, loopCount);
      } catch (error) {
        console.error(error);
      }
    }
  }

  playWithOptions(
    spec: SoundSpecLike,
    channel: ChannelType,
    volume: number,
    pan: number,
    limit: number | undefined,
    loopCount: number,
  ): SoundPlaybackHandle | undefined {
    if (spec.sounds.length) {
      AudioDebugProbe.shouldTraceSoundSpec(spec) &&
        AudioDebugProbe.postAudioDebugEvent('sound.playWithOptions', {
          specName: String(spec.name),
          channel: Number(channel),
          volume: Number(volume),
          pan: Number(pan),
          limit: Number(limit ?? 0),
          loopCount: loopCount === Number.POSITIVE_INFINITY ? 'infinity' : Number(loopCount ?? 0),
          sounds: spec.sounds.map((sound) => String(sound)),
          audioState: this.audioSystem.getDebugState?.() ?? 'unknown',
        });
      this.cleanOldHandles();
      let handles = this.playbackHandles.get(spec.name);
      if ((handles || ((handles = []), this.playbackHandles.set(spec.name, handles)), limit && handles.length >= limit)) {
        if (!spec.control.has(SoundControl.Interrupt)) return;
        handles.shift()!.stop();
      }
      const rate = 1 + (spec.fShift ? getRandomInt(spec.fShift.min, spec.fShift.max) / 100 : 0);
      let handle: SoundPlaybackHandle | undefined;
      const attack = spec.control.has(SoundControl.Attack);
      const decay = spec.control.has(SoundControl.Decay);
      if (loopCount && (1 < spec.sounds.length || loopCount !== Number.POSITIVE_INFINITY || spec.delay)) {
        const sequence = this.buildAttackDecaySequence(spec, attack, decay, !0);
        const files = sequence.map((sound) => this.getWavFile(sound)).filter(isNotNullOrUndefined);
        handle = this.audioSystem.playWavLoop(files, channel, volume, pan, spec.delay, rate, attack, decay, loopCount);
      } else {
        let delay = 0;
        if ((spec.delay && (delay = getRandomInt(spec.delay.min, spec.delay.max)), attack || decay)) {
          const sequence = this.buildAttackDecaySequence(spec, attack, decay, !1);
          const files = sequence.map((sound) => this.getWavFile(sound)).filter(isNotNullOrUndefined);
          handle = this.audioSystem.playWavSequence(files, channel, volume, pan, delay, rate);
        } else {
          const sound = spec.control.has(SoundControl.Random)
            ? spec.sounds[getRandomInt(0, spec.sounds.length - 1)]
            : spec.sounds[0];
          const file = this.getWavFile(sound);
          AudioDebugProbe.shouldTraceSoundName(sound) &&
            AudioDebugProbe.postAudioDebugEvent('sound.chooseWav', {
              specName: String(spec.name),
              soundName: String(sound),
              wavFileName: `${sound}.wav`,
              wavFound: !!file,
              audioState: this.audioSystem.getDebugState?.() ?? 'unknown',
            });
          if (!file) return;
          AudioDebugProbe.markWavFile(file, {
            specName: String(spec.name),
            soundName: String(sound),
            wavFileName: `${sound}.wav`,
          });
          handle = this.audioSystem.playWavFile(file, channel, volume, pan, delay, rate, 0 !== loopCount);
        }
      }
      return (handle && handles.push(handle), handle);
    }
  }

  buildAttackDecaySequence(spec: SoundSpecLike, attack: boolean, decay: boolean, allMiddle: boolean): string[] {
    const attackCount = attack ? spec.attack || 1 : 0;
    const decayCount = decay ? spec.decay || 1 : 0;
    const middle = spec.sounds.slice(attackCount, spec.sounds.length - decayCount);
    const sequence: string[] = [];
    return (
      0 < attackCount && sequence.push(spec.sounds[getRandomInt(0, attackCount - 1)]),
      allMiddle ? sequence.push(...middle) : sequence.push(middle[getRandomInt(0, middle.length - 1)]),
      0 < decayCount &&
        sequence.push(spec.sounds[getRandomInt(spec.sounds.length - decayCount, spec.sounds.length - 1)]),
      sequence
    );
  }

  getWavFile(sound: string, reportMissing = true): WavFileLike | undefined {
    const filename = sound + '.wav';
    const file = this.audioFiles.get(filename);
    if (file)
      return (
        AudioDebugProbe.shouldTraceSoundName(sound) &&
          (AudioDebugProbe.markWavFile(file, {
            soundName: String(sound),
            wavFileName: filename,
          }),
          AudioDebugProbe.postAudioDebugEvent('sound.wav.hit', {
            soundName: String(sound),
            wavFileName: filename,
          })),
        file
      );
    AudioDebugProbe.shouldTraceSoundName(sound) &&
      AudioDebugProbe.postAudioDebugEvent('sound.wav.miss', {
        soundName: String(sound),
        wavFileName: filename,
      });
    if (reportMissing) console.error(`Audio file "${filename}" not found.`);
  }

  cleanOldHandles(): void {
    for (const [name, handles] of this.playbackHandles) {
      this.playbackHandles.set(
        name,
        handles.filter((handle) => handle.isPlaying()),
      );
    }
  }
}
__export_Sound = i;
export { __export_Sound as Sound };
