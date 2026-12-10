import type { WavFile } from '../../data/WavFile';
import type { WavDecodeLayout } from '../../data/WavDecodeLayout';
import { COMPRESSED_AUDIO_CACHE_BUDGET_BYTES } from '../../util/MemoryCompressionProfile';
import {
  MemoryBudgetExceededError, MemoryResourceLease, memoryCompressionResourceBudget,
  type MemoryReservation, type MemoryResourceBudget,
} from '../../util/MemoryResourceBudget';

export interface DecodedAudioLease {
  readonly buffer: AudioBuffer;
  release(): void;
}

interface DecodedEntry {
  readonly file: WavFile;
  readonly context: BaseAudioContext;
  readonly buffer: AudioBuffer;
  readonly key: object;
  readonly bytes: number;
  references: number;
}

function checkCancelled(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Audio decode cancelled', 'AbortError');
}

/** On-demand WAV/PCM ownership: one atomic group covers retained PCM and decode intermediates. */
export class BudgetedAudioDecoder {
  private readonly entries = new Map<WavFile, DecodedEntry>();
  private readonly buffers = new WeakMap<AudioBuffer, DecodedEntry>();
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly cache: Map<WavFile, AudioBuffer>,
    private readonly budget: MemoryResourceBudget = memoryCompressionResourceBudget,
  ) {}

  acquireMany(files: readonly WavFile[], context: BaseAudioContext, signal?: AbortSignal): Promise<DecodedAudioLease[]> {
    // A single decoder queue deduplicates simultaneous requests without holding a
    // partial decode reservation while waiting for a second one.
    const pending = this.queue.then(() => this.acquireGroup(files, context, signal));
    this.queue = pending.then(() => {}, () => {});
    return pending;
  }

  retain(buffer: AudioBuffer): DecodedAudioLease {
    const entry = this.buffers.get(buffer);
    if (!entry) throw new Error('Playing audio buffer has no resource budget owner');
    const lease = this.budget.retain(entry.key);
    if (!lease) throw new Error('Playing audio buffer was evicted before its owner retained it');
    return this.wrap(entry, lease);
  }

  owns(buffer: AudioBuffer): boolean { return this.buffers.has(buffer); }

  clearIdle(): void {
    for (const entry of [...this.entries.values()]) if (!entry.references) this.budget.remove(entry.key);
  }

  private async acquireGroup(files: readonly WavFile[], context: BaseAudioContext, signal?: AbortSignal): Promise<DecodedAudioLease[]> {
    checkCancelled(signal);
    for (const [file, buffer] of this.cache) if (!this.buffers.has(buffer)) this.cache.delete(file);
    const result = new Map<WavFile, DecodedAudioLease>();
    const plans = new Map<WavFile, WavDecodeLayout>();
    let group: MemoryReservation | undefined;
    try {
      for (const file of new Set(files)) {
        const entry = this.entries.get(file);
        if (entry?.context === context) {
          result.set(file, this.retain(entry.buffer));
          this.entries.delete(file);
          this.entries.set(file, entry);
        } else {
          // Legacy PCM buffers from a previously disabled mode are not kept in
          // the compressed cache. Existing playing sources keep their own data.
          this.cache.delete(file);
          const header = this.budget.reserveNow(4096, { label: 'WAV chunk metadata', stage: 'read', signal });
          try { plans.set(file, await file.getDecodeLayout(context.sampleRate)); }
          finally { header.release(); }
        }
      }
      checkCancelled(signal);
      let pcmBytes = 0;
      let peakTransientBytes = 0;
      for (const plan of plans.values()) {
        pcmBytes += plan.outputPcmBytes;
        // Raw source, WaveFile parsing/IMA output and native decoder input copy.
        // This is a conservative logical-array allowance, not JS/driver accounting.
        peakTransientBytes = Math.max(peakTransientBytes, 3 * plan.encodedBytes + 3 * plan.decodedWavBytes);
      }
      const heldBytes = [...result.values()].reduce((total, lease) =>
        total + lease.buffer.length * lease.buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT, 0);
      const requested = pcmBytes + peakTransientBytes;
      if (heldBytes + requested > this.budget.limitBytes)
        throw new MemoryBudgetExceededError(heldBytes + requested, this.budget.limitBytes, 'audio sequence group');
      if (requested) group = await this.budget.reserve(requested, { label: 'WAV read + decode + PCM group', stage: 'decode', signal });
      for (const [file, plan] of plans) {
        checkCancelled(signal);
        const raw = await file.readForDecode(signal);
        if (raw.byteLength !== plan.encodedBytes) throw new Error('Audio source changed after byte reservation');
        const data = plan.imaAdpcm ? file.decodeData(raw) : raw;
        const nativeInput = new Uint8Array(data).buffer as ArrayBuffer;
        const buffer = await context.decodeAudioData(nativeInput);
        checkCancelled(signal);
        const bytes = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
        if (bytes > plan.outputPcmBytes) throw new Error('Native decoded PCM exceeded its preallocated sample bound');
        const entry: DecodedEntry = { file, context, buffer, bytes, key: {}, references: 0 };
        const allocation = group!.split(plan.outputPcmBytes, 'decoded sound PCM', 'resident');
        let lease: MemoryResourceLease;
        try {
          lease = allocation.commit(entry.key, () => {
            if (this.entries.get(file) === entry) this.entries.delete(file);
            if (this.cache.get(file) === buffer) this.cache.delete(file);
            this.buffers.delete(buffer);
          }, bytes);
        } finally { allocation.release(); }
        this.entries.set(file, entry);
        this.cache.set(file, buffer);
        this.buffers.set(buffer, entry);
        result.set(file, this.wrap(entry, lease));
      }
      // Duplicate sequence items each own a lease; the PCM allocation is shared.
      const leases = files.map((file, index) => {
        if (files.indexOf(file) === index) return result.get(file)!;
        return this.retain(result.get(file)!.buffer);
      });
      this.trim();
      return leases;
    } catch (error) {
      for (const lease of result.values()) lease.release();
      throw error;
    } finally { group?.release(); }
  }

  private wrap(entry: DecodedEntry | undefined, lease: MemoryResourceLease): DecodedAudioLease {
    if (!entry) throw new Error('Cannot retain an absent decoded audio entry');
    entry.references++;
    return {
      get buffer() {
        if (!entry) throw new Error('Decoded audio lease was already released');
        return entry.buffer;
      },
      release: () => {
        if (!entry) return;
        entry.references--;
        entry = undefined;
        lease.release();
        this.trim();
      },
    };
  }

  private trim(): void {
    let bytes = [...this.entries.values()].reduce((total, entry) => total + entry.bytes, 0);
    for (const entry of [...this.entries.values()]) {
      if (bytes <= COMPRESSED_AUDIO_CACHE_BUDGET_BYTES) break;
      if (entry.references) continue;
      this.budget.remove(entry.key);
      bytes -= entry.bytes;
    }
  }
}
