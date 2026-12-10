import { Mp3File } from "../../data/Mp3File";
import { WavFile } from "../../data/WavFile";
import { CompositeDisposable } from "../../util/disposable/CompositeDisposable";
import { readAudioLoopProfile, type AudioLoopProfile } from "../../util/AudioLoopProfile";
import type { EventListener } from "../../util/event";
import * as AudioDebugProbe from "./AudioDebugProbe";
import { AudioLoop } from "./AudioLoop";
import { AudioSequence } from "./AudioSequence";
import { ChannelType } from "./ChannelType";
import { InternalPlaybackHandle } from "./InternalPlaybackHandle";
import type { Mixer } from "./Mixer";
import type { MinMaxPair } from "./SoundSpec";
import { BudgetedAudioDecoder, type DecodedAudioLease } from './BudgetedAudioDecoder';
import { memoryCompressionResourceBudget, type MemoryResourceBudget } from '../../util/MemoryResourceBudget';

type MusicState = {
  source: MediaElementAudioSourceNode;
  playing: boolean;
  onEnd?: () => void;
};

type MixerInstance = InstanceType<typeof Mixer>;
type PlaybackHandle = InstanceType<typeof InternalPlaybackHandle>;
type AudioLoopInstance = InstanceType<typeof AudioLoop>;
type AudioSequenceInstance = InstanceType<typeof AudioSequence>;

const silentMusicDataUrl =
  "data:audio/mpeg;base64,/+MYxAAAAANIAUAAAASEEB/jwOFM/0MM/90b/+RhST//w4NFwOjf///PZu////9lns5GFDv//l9GlUIEEIAAAgIg8Ir/JGq3/+MYxDsLIj5QMYcoAP0dv9HIjUcH//yYSg+CIbkGP//8w0bLVjUP///3Z0x5QCAv/yLjwtGKTEFNRTMuOTeqqqqqqqqqqqqq/+MYxEkNmdJkUYc4AKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq";

let __export_AudioSystem: typeof r;
class r {
  mixer: MixerInstance;
  audioContext: AudioContext | undefined;
  channels: Map<ChannelType, GainNode>;
  audioBufferCache: Map<WavFile, AudioBuffer>;
  disposables: CompositeDisposable;
  soundsPlaying: Set<AudioBufferSourceNode>;
  musicState: MusicState | undefined;
  handleVolumeChange: EventListener<ChannelType, MixerInstance>;
  private compressedDecoder?: BudgetedAudioDecoder;
  private readonly compressionAbort = new AbortController();
  private readonly compressedSourceCleanup = new Map<AudioBufferSourceNode, () => void>();

  constructor(mixer: MixerInstance, private readonly isMemoryCompressionEnabled: () => boolean = () => false,
    private readonly resourceBudget: MemoryResourceBudget = memoryCompressionResourceBudget) {
    // Validate explicit diagnostic arguments before creating any playback state.
    readAudioLoopProfile(this.isMemoryCompressionEnabled());
    ((this.mixer = mixer),
      (this.channels = new Map()),
      (this.audioBufferCache = new Map()),
      (this.disposables = new CompositeDisposable()),
      (this.soundsPlaying = new Set()),
      (this.handleVolumeChange = (channel, currentMixer) => {
        this.getChannel(channel).gain.value = currentMixer.isMuted(channel)
          ? 0
          : currentMixer.getVolume(channel);
      }));
  }

  get audioLoopProfile(): AudioLoopProfile {
    return readAudioLoopProfile(this.isMemoryCompressionEnabled());
  }

  isInitialized(): boolean {
    return !!this.audioContext;
  }

  isSuspended(): boolean {
    return "running" !== this.audioContext?.state;
  }

  getDebugState(): AudioContextState | "not_initialized" {
    return this.audioContext?.state ?? "not_initialized";
  }

  initialize(): void {
    if (!this.isInitialized()) {
      const audioContext = new AudioContext();
      ((this.audioContext = audioContext),
        this.mixer.onVolumeChange.subscribe(this.handleVolumeChange),
        this.disposables.add(() =>
          this.mixer.onVolumeChange.unsubscribe(this.handleVolumeChange),
        ),
        this.createChannels(audioContext, this.mixer));
    }
  }

  async resume(reason = "unspecified"): Promise<boolean> {
    if (!this.audioContext) return !1;
    const audioContext = this.audioContext;
    const stateBefore = audioContext.state;
    if (stateBefore === "running") return !0;
    if (stateBefore === "closed") return !1;
    AudioDebugProbe.postAudioDebugEvent(
      "audio.resume.request",
      {
        reason: String(reason),
        stateBefore: this.getDebugState(),
      },
      !0,
    );
    try {
      await audioContext.resume();
      AudioDebugProbe.postAudioDebugEvent(
        "audio.resume.done",
        {
          reason: String(reason),
          stateAfter: this.getDebugState(),
        },
        !0,
      );
    } catch (error) {
      AudioDebugProbe.postAudioDebugEvent(
        "audio.resume.failed",
        {
          reason: String(reason),
          stateAfter: this.getDebugState(),
          error: AudioDebugProbe.errorToJson(error),
        },
        !0,
      );
      console.error(error);
      return !1;
    }
    return audioContext.state === "running";
  }

  dispose(): void {
    this.compressionAbort.abort();
    (this.disposables.dispose(),
      this.audioContext &&
        (Promise.resolve(this.audioContext.close()).then(() => {
          for (const cleanup of [...this.compressedSourceCleanup.values()]) cleanup();
          this.compressedDecoder?.clearIdle();
        }), this.soundsPlaying.clear()));
  }

  createChannels(audioContext: AudioContext, mixer: MixerInstance): void {
    const channels = Object.keys(ChannelType)
      .map(Number)
      .filter((channel): channel is ChannelType => !Number.isNaN(channel));
    channels.forEach((channel) => {
      const gain = audioContext.createGain();
      ((gain.gain.value = mixer.getVolume(channel)),
        this.channels.set(channel, gain));
    });
    const master = this.getChannel(ChannelType.Master);
    channels.forEach((channel) => {
      const gain = this.getChannel(channel);
      let compressor: DynamicsCompressorNode;
      channel === ChannelType.Master
        ? gain.connect(audioContext.destination)
        : channel === ChannelType.Effect
          ? ((compressor = audioContext.createDynamicsCompressor()),
            gain.connect(compressor).connect(master))
          : gain.connect(master);
    });
  }

  getChannel(channel: ChannelType): GainNode {
    if (!this.channels.has(channel))
      throw new Error(`Sound channel "${channel}" doesn't exist`);
    return this.channels.get(channel)!;
  }

  setMuted(muted: boolean): void {
    this.mixer.setMuted(ChannelType.Master, muted);
  }

  playWavFile(
    file: WavFile,
    channel: ChannelType,
    volume = 1,
    pan = 0,
    delayMs = 0,
    playbackRate = 1,
    loop = !1,
  ): PlaybackHandle {
    if (!this.isInitialized())
      throw new Error(
        "Can't play audio file because audio system is not initialized",
      );
    const audioContext = this.audioContext!;
    const startTime = audioContext.currentTime + delayMs / 1e3;
    AudioDebugProbe.shouldTraceWavFile(file) &&
      AudioDebugProbe.postAudioDebugEvent("audio.playWavFile", {
        wav: AudioDebugProbe.getWavFileMeta(file)!,
        channel: Number(channel),
        volume: Number(volume),
        pan: Number(pan),
        delayMs: Number(delayMs),
        playbackRate: Number(playbackRate),
        loop: !!loop,
        currentTime: Number(audioContext.currentTime),
        startTime: Number(startTime),
        stateBefore: this.getDebugState(),
      });
    return (
      this.removeSuspendedSounds(),
      this.playWavFileAtTime(
        file,
        channel,
        startTime,
        volume,
        pan,
        playbackRate,
        loop,
      )
    );
  }

  removeSuspendedSounds(): void {
    this.isSuspended() &&
      this.soundsPlaying.forEach((source) => {
        try {
          source.stop();
        } catch (error) {
          console.error(error);
        }
      });
  }

  playWavLoop(
    files: WavFile[],
    channel: ChannelType,
    volume = 1,
    pan = 0,
    delay: MinMaxPair | undefined,
    playbackRate = 1,
    attack = !1,
    decay = !1,
    loopCount = Number.POSITIVE_INFINITY,
  ): AudioLoopInstance {
    if (!this.isInitialized())
      throw new Error(
        "Can't play audio sequence because audio system is not initialized",
      );
    const audioContext = this.audioContext!;
    this.removeSuspendedSounds();
    const audioLoop = new AudioLoop(
      audioContext,
      volume,
      pan,
      playbackRate,
      delay,
      attack,
      decay,
      loopCount,
      (buffer, startTime, bufferVolume, bufferPan, bufferRate, offsetSeconds) => {
        const handle = new InternalPlaybackHandle();
        return {
          handle,
          source: this.playAudioBuffer(
            handle,
            buffer,
            channel,
            bufferVolume,
            bufferPan,
            startTime,
            bufferRate,
            !1,
            offsetSeconds,
          ),
        };
      },
      this.audioLoopProfile,
    );
    return (
      (this.isMemoryCompressionEnabled() || files.some((file) => file.requiresAsyncDecode)
        ? this.loadCompressedSequence(audioLoop, files, audioContext)
        : Promise.all(files.map((file) => this.decodeFile(file, audioContext)))
        .then((buffers) => {
          audioLoop.setBuffers(buffers);
        }))
        .catch((error) => {
          audioLoop.stop();
          console.error(error);
        }),
      audioLoop.start(audioContext.currentTime),
      audioLoop
    );
  }

  playWavSequence(
    files: WavFile[],
    channel: ChannelType,
    volume = 1,
    pan = 0,
    delayMs = 0,
    playbackRate = 1,
  ): AudioSequenceInstance {
    if (!this.isInitialized())
      throw new Error(
        "Can't play audio sequence because audio system is not initialized",
      );
    const audioContext = this.audioContext!;
    this.removeSuspendedSounds();
    const audioSequence = new AudioSequence(
      audioContext,
      volume,
      pan,
      playbackRate,
      delayMs,
      (buffer, startTime, bufferVolume, bufferPan, bufferRate) => {
        const handle = new InternalPlaybackHandle();
        return {
          handle,
          source: this.playAudioBuffer(
            handle,
            buffer,
            channel,
            bufferVolume,
            bufferPan,
            startTime,
            bufferRate,
            !1,
          ),
        };
      },
    );
    return (
      (this.isMemoryCompressionEnabled() || files.some((file) => file.requiresAsyncDecode)
        ? this.loadCompressedSequence(audioSequence, files, audioContext)
        : Promise.all(files.map((file) => this.decodeFile(file, audioContext)))
        .then((buffers) => {
          audioSequence.setBuffers(buffers);
        }))
        .catch((error) => {
          audioSequence.stop();
          console.error(error);
        }),
      audioSequence.start(audioContext.currentTime),
      audioSequence
    );
  }

  async decodeFile(
    file: WavFile,
    audioContext: BaseAudioContext,
  ): Promise<AudioBuffer> {
    if (this.isMemoryCompressionEnabled() || file.requiresAsyncDecode) {
      throw new Error('Compressed audio decoding requires decodeFileLease and an explicit release');
    }
    let buffer = this.audioBufferCache.get(file);
    if (!buffer) {
      const data = new Uint8Array(file.getData()).buffer as ArrayBuffer;
      buffer = await audioContext.decodeAudioData(data);
      (100 <= this.audioBufferCache.size &&
        this.audioBufferCache.delete(
          this.audioBufferCache.keys().next().value!,
        ),
        this.audioBufferCache.set(file, buffer));
    }
    return buffer;
  }

  /** Callers retaining a decoded compressed-mode buffer must retain this lease too. */
  async decodeFileLease(file: WavFile, audioContext: BaseAudioContext, signal = this.compressionAbort.signal): Promise<DecodedAudioLease> {
    if (!this.isMemoryCompressionEnabled() && !file.requiresAsyncDecode) throw new Error('Audio resource leases require an asynchronous source or memory compression mode');
    const [lease] = await this.getCompressedDecoder().acquireMany([file], audioContext, signal);
    return lease;
  }

  /** Logical PCM bytes retained by this cache, excluding buffers held by active sources. */
  getDecodedAudioCacheBytes(): number {
    let bytes = 0;
    for (const buffer of new Set(this.audioBufferCache.values())) {
      bytes += buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
    }
    return bytes;
  }

  playWavFileAtTime(
    file: WavFile,
    channel: ChannelType,
    startTime: number,
    volume = 1,
    pan = 0,
    playbackRate = 1,
    loop = !1,
  ): PlaybackHandle {
    if (!this.isInitialized())
      throw new Error(
        "Can't play audio file because audio system is not initialized",
      );
    const audioContext = this.audioContext!;
    const handle = new InternalPlaybackHandle();
    const compressMemory = this.isMemoryCompressionEnabled() || file.requiresAsyncDecode;
    if (compressMemory) {
      const cancellation = new AbortController();
      const abort = () => cancellation.abort();
      this.compressionAbort.signal.addEventListener('abort', abort, { once: true });
      handle.onStopRequested = abort;
      this.getCompressedDecoder().acquireMany([file], audioContext, cancellation.signal)
        .then(([lease]) => {
          try {
            if (!handle.stopRequested && !cancellation.signal.aborted)
              this.playAudioBuffer(handle, lease.buffer, channel, volume, pan, startTime, playbackRate, loop);
          } finally { lease.release(); }
        })
        .catch((error) => {
          handle.playing = false;
          if (!(error instanceof DOMException && error.name === 'AbortError')) console.error(error);
        })
        .finally(() => {
          this.compressionAbort.signal.removeEventListener('abort', abort);
          handle.onStopRequested = undefined;
        });
      return handle;
    }
    const cachedBuffer = this.audioBufferCache.get(file);
    const wav = AudioDebugProbe.getWavFileMeta(file);
    const shouldTrace = !!wav;
    if (cachedBuffer)
      (shouldTrace &&
        AudioDebugProbe.postAudioDebugEvent("audio.bufferCache.hit", {
          wav: wav!,
          state: this.getDebugState(),
          duration: Number(cachedBuffer.duration),
          sampleRate: Number(cachedBuffer.sampleRate),
          channels: Number(cachedBuffer.numberOfChannels),
        }),
        this.playAudioBuffer(
          handle,
          cachedBuffer,
          channel,
          volume,
          pan,
          startTime,
          playbackRate,
          loop,
        ),
        shouldTrace &&
          AudioDebugProbe.postAudioDebugEvent("audio.buffer.start.cache", {
            wav: wav!,
            state: this.getDebugState(),
            startTime: Number(startTime),
          }));
    else {
      let nativeData: ArrayBuffer;
      try {
        const rawData = file.getRawData?.();
        const data = new Uint8Array(file.getData()).buffer as ArrayBuffer;
        nativeData = data;
        shouldTrace &&
          AudioDebugProbe.postAudioDebugEvent("audio.wavData.decoded", {
            wav: wav!,
            rawBytesBeforeGetData: Number(rawData?.length ?? 0),
            wavBytes: Number(data.byteLength),
            state: this.getDebugState(),
          });
      } catch (error) {
        return (
          shouldTrace &&
            AudioDebugProbe.postAudioDebugEvent("audio.wavData.decodeFailed", {
              wav: wav!,
              state: this.getDebugState(),
              error: AudioDebugProbe.errorToJson(error),
            }),
          console.error("Failed to decode wav file", error),
          (handle.playing = !1),
          handle
        );
      }
      (async () => {
        const buffer = await audioContext.decodeAudioData(nativeData);
        if (100 <= this.audioBufferCache.size) this.audioBufferCache.delete(this.audioBufferCache.keys().next().value!);
        this.audioBufferCache.set(file, buffer);
        (shouldTrace &&
            AudioDebugProbe.postAudioDebugEvent("audio.decodeAudioData.done", {
              wav: wav!,
              state: this.getDebugState(),
              duration: Number(buffer.duration),
              sampleRate: Number(buffer.sampleRate),
              channels: Number(buffer.numberOfChannels),
            }),
          handle.stopRequested ||
            this.playAudioBuffer(
              handle,
              buffer,
              channel,
              volume,
              pan,
              startTime,
              playbackRate,
              loop,
            ));
        shouldTrace &&
          AudioDebugProbe.postAudioDebugEvent("audio.buffer.start.decoded", {
            wav: wav!,
            state: this.getDebugState(),
            stopRequested: !!handle.stopRequested,
            startTime: Number(startTime),
          });
      })().catch((error) => {
        (shouldTrace &&
          AudioDebugProbe.postAudioDebugEvent("audio.decodeAudioData.failed", {
            wav: wav!,
            state: this.getDebugState(),
            error: AudioDebugProbe.errorToJson(error),
          }),
          (handle.playing = !1),
          console.error(error));
      });
    }
    return handle;
  }

  playAudioBuffer(
    handle: PlaybackHandle,
    buffer: AudioBuffer,
    channel: ChannelType,
    volume: number,
    pan: number,
    startTime: number,
    playbackRate: number,
    loop: boolean,
    offsetSeconds?: number,
  ): AudioBufferSourceNode {
    const audioContext = this.audioContext!;
    const residentLease = this.compressedDecoder?.owns(buffer) || this.isMemoryCompressionEnabled()
      ? this.getCompressedDecoder().retain(buffer) : undefined;
    const gain = audioContext.createGain();
    gain.gain.value = volume;
    const panner = audioContext.createStereoPanner();
    panner.pan.value = pan;
    const source = audioContext.createBufferSource();
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      this.soundsPlaying.delete(source);
      this.compressedSourceCleanup.delete(source);
      handle.playing = false;
      if (residentLease) {
        source.disconnect();
        panner.disconnect();
        gain.disconnect();
        source.buffer = null;
        handle.sourceNode = undefined;
        handle.gainNode = undefined;
        handle.panNode = undefined;
        residentLease.release();
      }
    };
    source.buffer = buffer;
    source.playbackRate.value = playbackRate;
    source.loop = loop;
    source.connect(panner).connect(gain).connect(this.getChannel(channel));
    handle.setNodes(source, gain, panner);
    source.addEventListener("ended", cleanup, { once: true });
    if (residentLease) this.compressedSourceCleanup.set(source, cleanup);
    this.soundsPlaying.add(source);
    try {
      if (offsetSeconds === undefined) source.start(startTime);
      else source.start(startTime, offsetSeconds);
    } catch (error) {
      cleanup();
      throw error;
    }
    return source;
  }

  private getCompressedDecoder(): BudgetedAudioDecoder {
    if (!this.compressedDecoder) {
      this.audioBufferCache.clear();
      this.compressedDecoder = new BudgetedAudioDecoder(this.audioBufferCache, this.resourceBudget);
    }
    return this.compressedDecoder;
  }

  private async loadCompressedSequence(
    sequence: AudioLoopInstance | AudioSequenceInstance,
    files: WavFile[], context: BaseAudioContext,
  ): Promise<void> {
    const cancellation = new AbortController();
    const abort = () => cancellation.abort();
    let leases: DecodedAudioLease[] = [];
    this.compressionAbort.signal.addEventListener('abort', abort, { once: true });
    sequence.onBuffersReleased = () => {
      cancellation.abort();
      for (const lease of leases) lease.release();
      leases = [];
      this.compressionAbort.signal.removeEventListener('abort', abort);
    };
    try {
      leases = await this.getCompressedDecoder().acquireMany(files, context, cancellation.signal);
      if (!sequence.isPlaying() || cancellation.signal.aborted) {
        for (const lease of leases) lease.release();
        leases = [];
        return;
      }
      sequence.setBuffers(leases.map((lease) => lease.buffer));
    } catch (error) {
      sequence.stop();
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
    }
  }

  async initMusicLoop(): Promise<void> {
    if (!this.isInitialized())
      throw new Error(
        "Can't initialize music loop because audio system is not initialized",
      );
    this.musicState || this.initMusicNode();
  }

  async playMusicFile(
    file: Mp3File,
    repeat: boolean,
    onEnd?: () => void,
  ): Promise<boolean> {
    if (!this.isInitialized())
      throw new Error(
        "Can't play audio file because audio system is not initialized",
      );
    this.removeSuspendedSounds();
    this.stopMusic();
    let musicState = this.musicState;
    musicState = musicState || this.initMusicNode();
    const mediaElement = musicState.source.mediaElement as HTMLAudioElement;
    mediaElement.loop = repeat;
    const objectUrl = (mediaElement.src = URL.createObjectURL(file.asFile()));
    let revoked = !1;
    const revokeObjectUrl = () => {
      if (!revoked) {
        URL.revokeObjectURL(objectUrl);
        revoked = !0;
      }
    };
    mediaElement.onended = () => {
      revokeObjectUrl();
      musicState.playing = !1;
    };
    mediaElement.onpause = mediaElement.onerror = () => {
      this.clearMusicEndHandler();
      revokeObjectUrl();
      musicState.playing = !1;
    };
    if (onEnd) {
      musicState.onEnd = onEnd;
      mediaElement.addEventListener("ended", musicState.onEnd, {
        once: !0,
      });
    }
    const playing = await this.playOrResumeMusic();
    if (!playing) {
      this.clearMusicEndHandler();
      revokeObjectUrl();
      mediaElement.onended = mediaElement.onpause = mediaElement.onerror = null;
      mediaElement.src = silentMusicDataUrl;
      musicState.playing = !1;
    }
    return playing;
  }

  initMusicNode(): MusicState {
    const audioContext = this.audioContext!;
    const gain = audioContext.createGain();
    gain.gain.value = 1;
    const panner = audioContext.createStereoPanner();
    panner.pan.value = 0;
    const mediaElement = document.createElement("audio");
    ((mediaElement.src = silentMusicDataUrl), (mediaElement.loop = !0));
    const source = audioContext.createMediaElementSource(mediaElement);
    this.musicState = {
      source,
      playing: !1,
    };
    mediaElement.addEventListener("ended", () => {
      this.musicState!.playing = !1;
    });
    mediaElement.addEventListener("pause", () => {
      this.musicState!.playing = !1;
    });
    mediaElement.addEventListener("error", () => {
      this.musicState!.playing = !1;
    });
    source.connect(panner).connect(gain).connect(this.getChannel(ChannelType.Music));
    return this.musicState;
  }

  async playOrResumeMusic(): Promise<boolean> {
    if (this.musicState && !this.musicState.playing && (await this.resume("music")))
      try {
        await this.musicState.source.mediaElement.play();
        this.musicState.playing = !0;
      } catch (error) {
        console.error(error);
        this.musicState.playing = !1;
      }
    return this.musicState?.playing ?? !1;
  }

  clearMusicEndHandler(): void {
    if (this.musicState?.onEnd) {
      this.musicState.source.mediaElement.removeEventListener("ended", this.musicState.onEnd);
      this.musicState.onEnd = void 0;
    }
  }

  stopMusic(): void {
    if (this.musicState)
      try {
        this.clearMusicEndHandler();
        if (this.musicState.playing) this.musicState.source.mediaElement.pause();
        this.musicState.source.mediaElement.src = silentMusicDataUrl;
        this.musicState.playing = !1;
      } catch (error) {
        console.error(error);
      }
  }
}
__export_AudioSystem = r;
export { __export_AudioSystem as AudioSystem };
