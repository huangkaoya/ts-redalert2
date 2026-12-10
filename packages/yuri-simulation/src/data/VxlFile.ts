import { attachBinaryParserDiagnostic } from '../diagnostics/BinaryReadDiagnostic';
import * as THREE from 'three';

import type { DataStream } from './DataStream';
import { Section, type PlainVxlSection } from './vxl/Section';
import type { Span } from './vxl/Span';
import type { SpanOffsets } from './vxl/SpanOffsets';
import type { Voxel } from './vxl/Voxel';
import { VxlHeader } from './vxl/VxlHeader';
import { VirtualFile } from './vfs/VirtualFile';
import { captureVxlSourceIdentity, registerVxlSectionSource } from '../diagnostics/VxlCacheDiagnostic';
import { captureVxlGeometrySourceIdentity, forgetVxlGeometrySourceIdentity } from '../engine/gfx/geometry/VxlGeometryCacheIdentity';

export interface PlainVxlFile {
  sections: PlainVxlSection[];
  voxelCount: number;
}

export class VxlFile {
  filename?: string;
  sections: Section[] = [];
  voxelCount = 0;

  constructor(file?: VirtualFile) {
    if (file instanceof VirtualFile) {
      this.fromVirtualFile(file);
    }
  }

  fromVirtualFile(file: VirtualFile): void {
    forgetVxlGeometrySourceIdentity(this);
    try {
      this.filename = file.filename;
      const stream = file.stream;
      captureVxlGeometrySourceIdentity(this, file);
      const sourceIdentity = captureVxlSourceIdentity(file);
      this.sections = [];
      if (stream.byteLength < VxlHeader.size) {
        return;
      }

      const header = new VxlHeader();
      header.read(stream);
      if (!header.headerCount || !header.tailerCount || header.tailerCount !== header.headerCount) {
        return;
      }

      for (let index = 0; index < header.headerCount; ++index) {
        const section = new Section();
        this.readSectionHeader(section, stream);
        if (this.sections.find((existingSection) => existingSection.name === section.name)) {
          console.warn(`Duplicate section name "${section.name}" found in VXL "${this.filename}".`);
        }
        this.sections.push(section);
        registerVxlSectionSource(section, sourceIdentity, index);
      }

      const bodyStart = stream.position;
      stream.seek(stream.position + header.bodySize);
      const spanOffsets: SpanOffsets[] = [];
      for (let index = 0; index < header.tailerCount; ++index) {
        spanOffsets[index] = this.readSectionTailer(this.sections[index], stream);
      }

      let voxelCount = 0;
      for (let index = 0; index < header.headerCount; ++index) {
        stream.seek(bodyStart);
        voxelCount += this.readSectionBodySpans(this.sections[index], spanOffsets[index], stream);
      }
      this.voxelCount = voxelCount;
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, file, 'vxl', 'from-file');
    }
  }

  readSectionHeader(section: Section, stream: DataStream): void {
    section.name = stream.readCString(16);
    stream.readUint32();
    stream.readUint32();
    stream.readUint32();
  }

  readSectionTailer(section: Section, stream: DataStream): SpanOffsets {
    const startingSpanOffset = stream.readUint32();
    const endingSpanOffset = stream.readUint32();
    const dataSpanOffset = stream.readUint32();
    section.hvaMultiplier = stream.readFloat32();
    section.transfMatrix = this.readTransfMatrix(stream);
    section.minBounds = new THREE.Vector3(stream.readFloat32(), stream.readFloat32(), stream.readFloat32());
    section.maxBounds = new THREE.Vector3(stream.readFloat32(), stream.readFloat32(), stream.readFloat32());
    section.sizeX = stream.readUint8();
    section.sizeY = stream.readUint8();
    section.sizeZ = stream.readUint8();
    section.normalsMode = stream.readUint8();
    return {
      startingSpanOffset,
      endingSpanOffset,
      dataSpanOffset,
    };
  }

  readTransfMatrix(stream: DataStream): THREE.Matrix4 {
    const values: number[] = [];
    for (let row = 0; row < 3; ++row) {
      values.push(stream.readFloat32(), stream.readFloat32(), stream.readFloat32(), stream.readFloat32());
    }
    values.push(0, 0, 0, 1);
    return new THREE.Matrix4().fromArray(values).transpose();
  }

  readSectionBodySpans(section: Section, spanOffsets: SpanOffsets, stream: DataStream): number {
    stream.seek(stream.position + spanOffsets.startingSpanOffset);
    const { sizeX, sizeY, sizeZ } = section;
    const startingOffsets: number[][] = new Array(sizeY);
    for (let y = 0; y < sizeY; ++y) {
      startingOffsets[y] = new Array(sizeX);
      for (let x = 0; x < sizeX; ++x) startingOffsets[y][x] = stream.readInt32();
    }

    const endingOffsets: number[][] = new Array(sizeY);
    for (let y = 0; y < sizeY; ++y) {
      endingOffsets[y] = new Array(sizeX);
      for (let x = 0; x < sizeX; ++x) endingOffsets[y][x] = stream.readInt32();
    }

    const spans: Span[] = (section.spans = []);
    let voxelCount = 0;
    for (let y = 0; y < sizeY; ++y) {
      for (let x = 0; x < sizeX; ++x) {
        const span = {
          x,
          y,
          voxels: this.readSpanVoxels(startingOffsets[y][x], endingOffsets[y][x], x, y, sizeZ, stream),
        };
        spans.push(span);
        voxelCount += span.voxels.length;
      }
    }
    return voxelCount;
  }

  readSpanVoxels(
    startingSpanOffset: number,
    endingSpanOffset: number,
    x: number,
    y: number,
    sizeZ: number,
    stream: DataStream,
  ): Voxel[] {
    if (startingSpanOffset === -1 || endingSpanOffset === -1) return [];
    const voxels: Voxel[] = [];
    for (let z = 0; z < sizeZ; ) {
      z += stream.readUint8();
      const voxelCount = stream.readUint8();
      for (let index = 0; index < voxelCount; ++index) {
        const voxel = {
          x,
          y,
          z: z++,
          colorIndex: stream.readUint8(),
          normalIndex: stream.readUint8(),
        };
        voxels.push(voxel);
      }
      stream.readUint8();
    }
    return voxels;
  }

  fromPlain(file: PlainVxlFile): this {
    forgetVxlGeometrySourceIdentity(this);
    this.sections = file.sections.map((section) => new Section().fromPlain(section));
    this.voxelCount = file.voxelCount;
    return this;
  }

  toPlain(): PlainVxlFile {
    return {
      sections: this.sections.map((section) => section.toPlain()),
      voxelCount: this.voxelCount,
    };
  }

  getSection(index: number): Section {
    return this.sections[index];
  }
}
