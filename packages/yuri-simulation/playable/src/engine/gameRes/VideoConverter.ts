import type { FFmpeg } from '@ffmpeg/ffmpeg';
import type { VirtualFile } from '../../data/vfs/VirtualFile';
import { transcodeMedia } from '../../runtime/ffmpeg';

export class VideoConverter {
  convertBinkVideo(
    ffmpeg: FFmpeg,
    file: VirtualFile,
    format: 'webm' | 'mp4' = 'webm',
  ): Promise<Uint8Array> {
    const outputName = file.filename.replace(/\.\w+$/, '') + '.' + format;
    const options = format === 'webm'
      ? ['-vcodec', 'libvpx', '-crf', '10', '-b:v', '2M', '-deadline', 'realtime', '-speed', '2', '-an']
      : ['-vcodec', 'libx264', '-crf', '25', '-b:v', '2M', '-an'];
    return transcodeMedia(ffmpeg, file, outputName, options);
  }
}
