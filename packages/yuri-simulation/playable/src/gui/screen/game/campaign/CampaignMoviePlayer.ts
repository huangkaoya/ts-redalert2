import type { ScenarioMovieMode } from '../../../../game/campaign/CampaignMission';
import { MovieSubtitleTrack, type MovieSubtitleCatalog, type MovieSubtitleCue } from '../../../../game/campaign/MovieSubtitles';
import { campaignMovieStem, getCampaignMovieUrl } from './CampaignMovieCatalog';

interface MovieClip {
  stem: string;
  mode: ScenarioMovieMode;
}

interface CampaignMovieOptions {
  baseUrls: readonly string[];
  loadSubtitles?(signal: AbortSignal): Promise<MovieSubtitleCatalog>;
  postRadarSubtitle?(cue: MovieSubtitleCue): void;
  mountRadar(overlay: HTMLElement): (() => void) | undefined;
  updateMode(mode: ScenarioMovieMode | undefined): void;
  announceRadar(signal: AbortSignal): Promise<void>;
  suspendGameAudio(mode: ScenarioMovieMode): () => void;
  getVolume(): number;
}

/** One FIFO for a mounted campaign; assigns a URL only when the clip becomes active. */
export class CampaignMoviePlayer {
  private readonly queue: MovieClip[] = [];
  private readonly lifetime = new AbortController();
  private running = false;
  private mode?: ScenarioMovieMode;
  private radarOverlay?: HTMLElement;
  private unmountRadar?: () => void;
  private subtitles?: MovieSubtitleCatalog;

  constructor(private readonly options: CampaignMovieOptions) {}

  get pausesSimulation(): boolean {
    return this.mode === 'fullscreen' || this.mode === 'radar-pause';
  }

  enqueue(name: string | undefined, mode: ScenarioMovieMode): void {
    const stem = campaignMovieStem(name);
    if (!stem || this.lifetime.signal.aborted || !this.options.baseUrls.length) return;
    this.queue.push({ stem, mode });
    if (!this.running) void this.drain();
  }

  remountRadar(): void {
    if (!this.radarOverlay) return;
    this.unmountRadar?.();
    this.unmountRadar = this.options.mountRadar(this.radarOverlay);
  }

  dispose(): void {
    this.queue.length = 0;
    this.lifetime.abort();
    this.setMode(undefined);
  }

  private setMode(mode: ScenarioMovieMode | undefined): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.options.updateMode(mode);
  }

  private async drain(): Promise<void> {
    this.running = true;
    try {
      for (let clip; (clip = this.queue.shift()) && !this.lifetime.signal.aborted;) {
        this.setMode(clip.mode);
        try {
          await this.play(clip);
        } catch (error) {
          if (!this.lifetime.signal.aborted) console.warn(`Unable to play campaign movie ${clip.stem}`, error);
        }
      }
    } finally {
      this.setMode(undefined);
      this.running = false;
    }
  }

  private async play({ stem, mode }: MovieClip): Promise<void> {
    const abort = new AbortController();
    const { signal } = abort;
    const cancel = () => abort.abort();
    this.lifetime.signal.addEventListener('abort', cancel, { once: true });
    const fullscreen = mode === 'fullscreen';
    const overlay = document.createElement('div');
    overlay.className = 'campaign-movie';
    overlay.dataset.campaignMovie = stem;
    overlay.dataset.campaignMovieMode = mode;
    Object.assign(overlay.style, {
      position: fullscreen ? 'fixed' : 'absolute',
      ...(fullscreen ? { inset: '0', zIndex: '10000' } : {}),
      display: 'grid', placeItems: 'center', background: '#000', overflow: 'hidden', pointerEvents: 'auto',
    });
    const video = document.createElement('video');
    video.preload = 'auto';
    video.playsInline = true;
    video.volume = Math.max(0, Math.min(1, this.options.getVolume()));
    Object.assign(video.style, { width: '100%', height: '100%', objectFit: 'contain' });
    const play = document.createElement('button');
    play.type = 'button';
    play.hidden = true;
    play.textContent = '播放';
    Object.assign(play.style, { position: 'absolute', zIndex: '1' });
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.textContent = '跳过';
    Object.assign(skip.style, { position: 'absolute', right: '6px', bottom: '6px', zIndex: '1' });
    overlay.append(video, play, skip);
    skip.addEventListener('click', cancel);
    overlay.addEventListener('contextmenu', event => { event.preventDefault(); cancel(); });
    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      cancel();
    };

    let restoreAudio: (() => void) | undefined;
    try {
      if (fullscreen) {
        (document.fullscreenElement ?? document.body).append(overlay);
        window.addEventListener('keydown', handleEscape, true);
      }
      let available = false;
      for (const base of this.options.baseUrls) {
        if (signal.aborted) return;
        if (await this.loadClip(video, getCampaignMovieUrl(base, stem), signal)) {
          available = true;
          break;
        }
      }
      if (!available || signal.aborted) return;
      if (!this.subtitles && this.options.loadSubtitles) {
        const catalog = await this.options.loadSubtitles(signal);
        if (signal.aborted) return;
        this.subtitles = catalog;
      }
      if (!fullscreen) {
        await this.options.announceRadar(signal);
        if (signal.aborted) return;
        this.radarOverlay = overlay;
        this.remountRadar();
        if (!this.unmountRadar) return;
        if (mode === 'radar-pause') window.addEventListener('keydown', handleEscape, true);
      }
      restoreAudio = this.options.suspendGameAudio(mode);
      const subtitles = this.subtitles?.get(stem);
      if (subtitles?.length) this.showSubtitles(video, overlay, subtitles, fullscreen, signal);
      await new Promise<void>(resolve => {
        const start = () => void video.play().then(() => { play.hidden = true; }, error => {
          if (!signal.aborted && error?.name === 'NotAllowedError') play.hidden = false;
          else resolve();
        });
        play.addEventListener('click', start, { signal });
        video.addEventListener('ended', () => resolve(), { once: true, signal });
        video.addEventListener('error', () => resolve(), { once: true, signal });
        signal.addEventListener('abort', () => resolve(), { once: true });
        start();
      });
    } finally {
      cancel();
      this.lifetime.signal.removeEventListener('abort', cancel);
      window.removeEventListener('keydown', handleEscape, true);
      restoreAudio?.();
      if (this.radarOverlay === overlay) {
        this.unmountRadar?.();
        this.radarOverlay = undefined;
        this.unmountRadar = undefined;
      }
      video.pause();
      video.removeAttribute('src');
      video.load();
      overlay.remove();
    }
  }

  private showSubtitles(video: HTMLVideoElement, overlay: HTMLElement, cues: readonly MovieSubtitleCue[], fullscreen: boolean, signal: AbortSignal): void {
    const track = new MovieSubtitleTrack(cues);
    const paint = fullscreen ? this.mountFullscreenSubtitles(video, overlay, signal) : undefined;
    const advance = (seconds: number): void => {
      const cue = track.advance(seconds, fullscreen ? undefined : this.options.postRadarSubtitle);
      paint?.(cue);
    };
    if (typeof video.requestVideoFrameCallback === 'function') {
      const onFrame: VideoFrameRequestCallback = (_timestamp, { mediaTime }) => {
        if (signal.aborted) return;
        advance(mediaTime);
        request = video.requestVideoFrameCallback(onFrame);
      };
      let request = video.requestVideoFrameCallback(onFrame);
      signal.addEventListener('abort', () => video.cancelVideoFrameCallback(request), { once: true });
    } else {
      const update = () => advance(video.currentTime);
      video.addEventListener('playing', update, { signal });
      video.addEventListener('timeupdate', update, { signal });
    }
  }

  private mountFullscreenSubtitles(video: HTMLVideoElement, overlay: HTMLElement, signal: AbortSignal): (cue: MovieSubtitleCue | undefined) => void {
    const bandWidth = 640;
    const bandHeight = 255;
    const lineHeight = 16;
    const band = document.createElement('div');
    band.className = 'campaign-movie-subtitle-band';
    Object.assign(band.style, { position: 'absolute', overflow: 'hidden', pointerEvents: 'none' });
    const text = document.createElement('div');
    text.className = 'campaign-movie-subtitle';
    Object.assign(text.style, {
      position: 'absolute', width: '100%', fontFamily: 'Batang, Arial, sans-serif',
      whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
    });
    band.append(text);
    overlay.append(band);
    let current: MovieSubtitleCue | undefined;
    let scale = 1;
    const placeText = () => {
      text.style.top = `${((current?.line ?? 15) - 1) * lineHeight * scale}px`;
      text.style.fontSize = `${lineHeight * scale}px`;
      text.style.lineHeight = `${lineHeight * scale}px`;
    };
    const placeBand = () => {
      const { width, height } = overlay.getBoundingClientRect();
      if (!video.videoWidth || !video.videoHeight || !width || !height) return;
      scale = Math.min(width / video.videoWidth, height / video.videoHeight);
      const movieTop = (height - video.videoHeight * scale) / 2;
      Object.assign(band.style, {
        left: `${(width - bandWidth * scale) / 2}px`,
        top: `${movieTop + (video.videoHeight - bandHeight) * scale}px`,
        width: `${bandWidth * scale}px`, height: `${bandHeight * scale}px`,
      });
      placeText();
    };
    window.addEventListener('resize', placeBand, { signal });
    video.addEventListener('resize', placeBand, { signal });
    placeBand();
    return cue => {
      if (cue === current) return;
      current = cue;
      text.textContent = cue?.text ?? '';
      text.style.textAlign = cue?.align ?? 'center';
      text.style.color = cue?.color ?? '#ffffff';
      placeText();
    };
  }

  private loadClip(video: HTMLVideoElement, url: string, signal: AbortSignal): Promise<boolean> {
    return new Promise(resolve => {
      const listeners = new AbortController();
      const finish = (success: boolean): void => {
        window.clearTimeout(timeout);
        listeners.abort();
        signal.removeEventListener('abort', onAbort);
        resolve(success);
      };
      const onAbort = () => finish(false);
      const timeout = window.setTimeout(onAbort, 20_000);
      const opts = { once: true, signal: listeners.signal };
      signal.addEventListener('abort', onAbort, { once: true });
      video.addEventListener('loadedmetadata', () => finish(true), opts);
      video.addEventListener('error', onAbort, opts);
      video.src = url;
    });
  }
}
