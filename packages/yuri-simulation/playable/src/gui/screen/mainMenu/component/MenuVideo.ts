import React from 'react';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';

export interface MenuVideoProps {
  src: string | Blob;
}

interface NamedError {
  name: string;
}

const mediaTypes = new Map<string, string>([
  ['mp4', 'video/mp4'],
  ['webm', 'video/webm'],
]);

let __export_MenuVideo: typeof a;
class a extends React.Component<MenuVideoProps> {
  el: HTMLDivElement | null;
  disposables: CompositeDisposable;
  disposed: boolean;
  timeoutId: ReturnType<typeof setTimeout> | undefined;

  constructor(...args: [props: MenuVideoProps]) {
    (super(...args), (this.el = null), (this.disposables = new CompositeDisposable()), (this.disposed = false));
  }

  render(): React.ReactNode {
    const source = this.props.src;
    let url: string;
    let mediaType: string;
    if (typeof source === 'string') {
      ((url = source), (mediaType = mediaTypes.get(source.split('?')[0].split('.').pop() ?? '') ?? 'video/webm'));
    } else {
      ((url = URL.createObjectURL(source)), (mediaType = source.type));
      this.disposables.add(() => {
        URL.revokeObjectURL(url);
      });
    }
    return React.createElement('div', {
      className: 'video-wrapper',
      ref: (element: HTMLDivElement | null) => (this.el = element),
      dangerouslySetInnerHTML: {
        __html: `
            <video style="outline: none;" loop playsinline muted autoplay>
                <source src="${url}" type="${mediaType}" />
            </video>
        `,
      },
    });
  }

  componentDidMount(): void {
    const source = this.props.src;
    const video = this.el!.querySelector('video')!;
    if (source instanceof File && window.MediaSource) {
      const onSourceError = async () => {
        this.applyMediaSourceFallback(video, await source.arrayBuffer());
      };
      (video.querySelector('source')!.addEventListener('error', onSourceError, { once: true }),
        video.addEventListener('loadeddata', () => {
          video.querySelector('source')!.removeEventListener('error', onSourceError);
        }));
    }
  }

  async applyMediaSourceFallback(video: HTMLVideoElement, bytes: ArrayBuffer): Promise<void> {
    if (!this.disposed) {
      const mediaSource = new MediaSource();
      mediaSource.addEventListener('sourceopen', () => {
        try {
          const sourceBuffer = mediaSource.addSourceBuffer('video/webm; codecs="vp8"');
          ((sourceBuffer.mode = 'sequence'),
            sourceBuffer.appendBuffer(bytes),
            (this.timeoutId = setTimeout(() => this.processNextSegment(sourceBuffer, video, bytes), 1000)),
            this.disposables.add(() => clearTimeout(this.timeoutId)));
        } catch (error) {
          return void ((error as NamedError).name !== 'NotSupportedError' && console.error(error));
        }
      });
      let objectUrl: string | undefined = (video.src = URL.createObjectURL(mediaSource));
      this.disposables.add(() => {
        (URL.revokeObjectURL(objectUrl!), (objectUrl = undefined));
      });
    }
  }

  processNextSegment(sourceBuffer: SourceBuffer, video: HTMLVideoElement, bytes: ArrayBuffer): void {
    try {
      !sourceBuffer.updating &&
        0 < sourceBuffer.buffered.length &&
        (sourceBuffer.buffered.end(sourceBuffer.buffered.length - 1) - video.currentTime < 10 && sourceBuffer.appendBuffer(bytes),
        video.paused && video.play()?.catch((error: unknown) => console.error(error)));
    } catch (error) {
      return void console.error(error);
    }
    this.timeoutId = setTimeout(() => this.processNextSegment(sourceBuffer, video, bytes), 1000);
  }

  componentWillUnmount(): void {
    (this.disposables.dispose(), (this.disposed = true));
  }
}
__export_MenuVideo = a;
export { __export_MenuVideo as MenuVideo };
