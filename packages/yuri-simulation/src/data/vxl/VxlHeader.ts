import type { DataStream } from '../DataStream';

export class VxlHeader {
  static readonly size = 32;

  fileName = '';
  paletteCount = 0;
  headerCount = 0;
  tailerCount = 0;
  bodySize = 0;
  paletteRemapStart = 0;
  paletteRemapEnd = 0;

  read(stream: DataStream): void {
    this.fileName = stream.readCString(16);
    this.paletteCount = stream.readUint32();
    this.headerCount = stream.readUint32();
    this.tailerCount = stream.readUint32();
    this.bodySize = stream.readUint32();
    this.paletteRemapStart = stream.readUint8();
    this.paletteRemapEnd = stream.readUint8();
    stream.seek(stream.position + 768);
  }
}
