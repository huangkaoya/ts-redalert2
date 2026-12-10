import type { FFmpeg } from '@ffmpeg/ffmpeg';
import type { VirtualFile } from '../data/vfs/VirtualFile';
import { jsAssetUrl } from './assetUrl';

export async function createLocalFfmpeg(): Promise<FFmpeg> {
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const ffmpeg = new FFmpeg();
  try {
    await ffmpeg.load({
      coreURL: jsAssetUrl('ffmpeg-core.js'),
      wasmURL: jsAssetUrl('ffmpeg-core.wasm'),
    });
    return ffmpeg;
  } catch (error) {
    ffmpeg.terminate();
    throw error;
  }
}

export async function transcodeMedia(
  ffmpeg: FFmpeg,
  file: VirtualFile,
  outputName: string,
  options: string[],
): Promise<Uint8Array> {
  const inputName = file.filename;
  const { buffer, byteOffset, byteLength } = file.stream;
  // FFmpeg transfers the bytes to its worker. The source can share its buffer with the full MIX archive.
  const input = new Uint8Array(buffer, byteOffset, byteLength).slice();
  try {
    await ffmpeg.writeFile(inputName, input);
    const exitCode = await ffmpeg.exec(['-i', inputName, ...options, outputName]);
    if (exitCode !== 0) throw new Error(`FFmpeg exited with code ${exitCode} while converting ${inputName}`);
    const output = await ffmpeg.readFile(outputName);
    if (typeof output === 'string' || output.byteLength === 0) throw new Error(`FFmpeg returned no media for ${inputName}`);
    return output;
  } finally {
    await Promise.allSettled([ffmpeg.deleteFile(inputName), ffmpeg.deleteFile(outputName)]);
  }
}
