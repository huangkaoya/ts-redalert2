export interface WavDecodeLayout {
  readonly encodedBytes: number;
  readonly channels: number;
  readonly sampleRate: number;
  readonly frames: number;
  readonly imaAdpcm: boolean;
  /** PCM16 WAV output used by the existing IMA decoder, before WebAudio resampling. */
  readonly decodedWavBytes: number;
  readonly outputPcmBytes: number;
}

type ByteReader = (offset: number, length: number) => Promise<Uint8Array>;

/** Reads chunk headers and fmt/fact only. A large data chunk is never read here. */
export async function readWavDecodeLayout(
  encodedBytes: number,
  read: ByteReader,
  outputSampleRate: number,
): Promise<WavDecodeLayout> {
  if (!Number.isFinite(outputSampleRate) || outputSampleRate <= 0) throw new Error('Invalid audio output sample rate');
  const prefix = await read(0, 12);
  const text = (bytes: Uint8Array, offset: number, length: number) =>
    String.fromCharCode(...bytes.subarray(offset, offset + length));
  if (prefix.length !== 12 || text(prefix, 0, 4) !== 'RIFF' || text(prefix, 8, 4) !== 'WAVE')
    throw new Error('Expected a RIFF WAVE audio file');
  let format = 0;
  let channels = 0;
  let sampleRate = 0;
  let blockAlign = 0;
  let bits = 0;
  let samplesPerBlock = 0;
  let declaredFrames: number | undefined;
  let dataBytes: number | undefined;
  for (let offset = 12; offset + 8 <= encodedBytes;) {
    const header = await read(offset, 8);
    const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
    const size = view.getUint32(4, true);
    const id = text(header, 0, 4);
    const start = offset + 8;
    if (start + size > encodedBytes) throw new Error('WAV chunk extends beyond its file');
    if (id === 'fmt ') {
      if (size < 16) throw new Error('Invalid WAV fmt chunk');
      const bytes = await read(start, Math.min(size, 40));
      const fmt = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      format = fmt.getUint16(0, true);
      channels = fmt.getUint16(2, true);
      sampleRate = fmt.getUint32(4, true);
      blockAlign = fmt.getUint16(12, true);
      bits = fmt.getUint16(14, true);
      if (format === 17 && size >= 20) samplesPerBlock = fmt.getUint16(18, true);
      if (format === 65534 && size >= 40) format = fmt.getUint16(24, true);
    } else if (id === 'fact' && size >= 4) {
      const bytes = await read(start, 4);
      declaredFrames = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true);
    } else if (id === 'data') {
      dataBytes = size;
    }
    offset = start + size + (size & 1);
  }
  if (!channels || !sampleRate || !blockAlign || dataBytes === undefined) throw new Error('Incomplete WAV format');
  if (format !== 1 && format !== 3 && format !== 17) throw new Error(`Unsupported budgeted WAV codec ${format}`);
  if (format === 17 && !samplesPerBlock) samplesPerBlock = Math.floor((blockAlign - 4 * channels) * 2 / channels) + 1;
  const frames = format === 17
    ? Math.ceil(dataBytes / blockAlign) * samplesPerBlock
    : Math.ceil(dataBytes / blockAlign);
  // The decoder can produce a complete final ADPCM block even when fact is shorter.
  const frameBound = Math.max(frames, declaredFrames ?? 0);
  if (!Number.isSafeInteger(frameBound) || frameBound <= 0 || (format !== 17 && !bits))
    throw new Error('Invalid WAV sample count');
  const outputFrames = Math.ceil(frameBound * outputSampleRate / sampleRate) + 128;
  return {
    encodedBytes, channels, sampleRate, frames: frameBound, imaAdpcm: format === 17,
    decodedWavBytes: format === 17 ? 44 + frameBound * channels * 2 : encodedBytes,
    outputPcmBytes: outputFrames * channels * Float32Array.BYTES_PER_ELEMENT,
  };
}
