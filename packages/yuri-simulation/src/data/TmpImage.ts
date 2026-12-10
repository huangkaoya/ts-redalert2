import * as THREE from 'three';

import type { DataStream } from './DataStream';
import { ResourceNotResidentError } from './vfs/ResourceNotResidentError';

enum TmpImageDataFlags {
  ExtraData = 1,
  ZData = 2,
  DamagedData = 4,
}

function signedByteToRgbByte(value: number): number {
  return value < 0 ? value + 256 : value;
}

export class TmpImage {
  x = 0;
  y = 0;
  extraX = 0;
  extraY = 0;
  extraWidth = 0;
  extraHeight = 0;
  height = 0;
  terrainType = 0;
  rampType = 0;
  radarLeft = new THREE.Color();
  radarRight = new THREE.Color();
  private pixelData = new Uint8Array(0);
  private extraPixelData?: Uint8Array;
  private pixelSourceName?: string;
  private mainDataOffset = 0;
  private mainDataLength = 0;
  private extraDataOffset = 0;
  private extraDataLength = 0;
  private pixelsResident = true;
  hasZData = false;
  hasExtraData = false;

  constructor(stream: DataStream, blockWidth: number, blockHeight: number, metadataOnly = false, sourceName?: string) {
    this.fromStream(stream, blockWidth, blockHeight, metadataOnly, sourceName);
  }

  fromStream(stream: DataStream, blockWidth: number, blockHeight: number, metadataOnly = false, sourceName?: string): void {
    this.x = stream.readInt32();
    this.y = stream.readInt32();
    stream.readInt32();
    stream.readInt32();
    const damagedDataOffset = stream.readInt32();
    this.extraX = stream.readInt32();
    this.extraY = stream.readInt32();
    this.extraWidth = stream.readInt32();
    this.extraHeight = stream.readInt32();
    const flags = stream.readUint32();

    this.height = stream.readUint8();
    this.terrainType = stream.readUint8();
    this.rampType = stream.readUint8();
    this.radarLeft = this.readRadarRgb(stream.readInt8(), stream.readInt8(), stream.readInt8());
    this.radarRight = this.readRadarRgb(stream.readInt8(), stream.readInt8(), stream.readInt8());
    stream.seek(stream.position + 3);

    const mainDataLength = (blockWidth * blockHeight) / 2;
    this.pixelSourceName = sourceName;
    this.mainDataOffset = stream.position;
    this.mainDataLength = mainDataLength;
    this.pixelsResident = !metadataOnly;
    this.pixelData = new Uint8Array(0);
    stream.position += mainDataLength;

    this.hasZData = (flags & TmpImageDataFlags.ZData) === TmpImageDataFlags.ZData;
    if (this.hasZData) {
      stream.position += mainDataLength;
    }

    this.hasExtraData = (flags & TmpImageDataFlags.ExtraData) === TmpImageDataFlags.ExtraData;
    const extraDataLength = Math.abs(this.extraWidth * this.extraHeight);
    this.extraDataOffset = stream.position;
    this.extraDataLength = this.hasExtraData ? extraDataLength : 0;
    this.extraPixelData = undefined;
    if (this.hasExtraData) {
      stream.position += extraDataLength;
    }

    if (this.hasZData && this.hasExtraData && 0 < damagedDataOffset && damagedDataOffset < stream.byteLength) {
      stream.position += extraDataLength;
    }
    this.validatePixelSource(stream);
    if (!metadataOnly) this.attachPixels(stream);
  }

  get tileData(): Uint8Array {
    this.assertPixelsResident();
    return this.pixelData;
  }

  get extraData(): Uint8Array | undefined {
    if (!this.hasExtraData) return undefined;
    this.assertPixelsResident();
    return this.extraPixelData;
  }

  get hasResidentPixels(): boolean {
    return this.pixelsResident;
  }

  attachPixels(stream: DataStream): void {
    this.validatePixelSource(stream);
    this.pixelData = new Uint8Array(stream.buffer, stream.byteOffset + this.mainDataOffset, this.mainDataLength);
    this.extraPixelData = this.hasExtraData
      ? new Uint8Array(stream.buffer, stream.byteOffset + this.extraDataOffset, this.extraDataLength)
      : undefined;
    this.pixelsResident = true;
  }

  validatePixelSource(stream: DataStream): void {
    if (!Number.isSafeInteger(this.mainDataLength) || this.mainDataLength < 0 ||
      this.mainDataOffset + this.mainDataLength > stream.byteLength ||
      (this.hasExtraData && this.extraDataOffset + this.extraDataLength > stream.byteLength)) {
      throw new Error(`TMP pixel range outside "${this.pixelSourceName ?? 'TMP'}"`);
    }
  }

  detachPixels(): void {
    this.pixelData = new Uint8Array(0);
    this.extraPixelData = undefined;
    this.pixelsResident = false;
  }

  private assertPixelsResident(): void {
    if (!this.pixelsResident) throw new ResourceNotResidentError(this.pixelSourceName ?? 'TMP pixels', 'TMP metadata');
  }

  readRadarRgb(red: number, green: number, blue: number): THREE.Color {
    return new THREE.Color(
      signedByteToRgbByte(red) / 255,
      signedByteToRgbByte(green) / 255,
      signedByteToRgbByte(blue) / 255,
    );
  }
}
