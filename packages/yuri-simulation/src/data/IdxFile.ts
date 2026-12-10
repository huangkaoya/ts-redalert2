import { IdxEntry } from './IdxEntry';
import type { DataStream } from './DataStream';

export class IdxFile {
  readonly entries = new Map<string, IdxEntry>();

  constructor(stream: DataStream) {
    this.parse(stream);
  }

  parse(stream: DataStream): void {
    let magic = stream.readCString(4);
    if (magic !== 'GABA') throw new Error(`Unable to load Idx file, did not find magic id, found ${magic} instead`);
    const version = stream.readInt32();
    if (version !== 2) throw new Error(`Unable to load Idx file, did not find magic number 2, found ${version} instead`);
    const entryCount = stream.readInt32();
    for (let index = 0; index < entryCount; index++) {
      const entry = new IdxEntry();
      let fileName = stream.readString(16);
      const nullIndex = fileName.indexOf('\0');
      if (nullIndex !== 0) fileName = fileName.substr(0, nullIndex);
      entry.filename = fileName + '.wav';
      entry.offset = stream.readUint32();
      entry.length = stream.readUint32();
      entry.sampleRate = stream.readUint32();
      entry.flags = stream.readUint32();
      entry.chunkSize = stream.readUint32();
      this.entries.set(entry.filename, entry);
    }
  }
}
