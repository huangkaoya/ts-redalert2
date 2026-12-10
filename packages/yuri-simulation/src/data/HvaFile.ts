import { attachBinaryParserDiagnostic } from '../diagnostics/BinaryReadDiagnostic';
import * as THREE from 'three';

import type { DataStream } from './DataStream';
import { Section } from './hva/Section';
import { VirtualFile } from './vfs/VirtualFile';

export class HvaFile {
  filename?: string;
  sections: Section[] = [];

  constructor(file?: VirtualFile) {
    if (file instanceof VirtualFile) {
      this.fromVirtualFile(file);
    }
  }

  fromVirtualFile(file: VirtualFile): void {
    try {
      this.filename = file.filename;
      const stream = file.stream;
      this.sections = [];
      stream.readCString(16);
      const frameCount = stream.readInt32();
      const sectionCount = stream.readInt32();

      for (let index = 0; index < sectionCount; ++index) {
        const section = new Section();
        section.name = stream.readCString(16);
        section.matrices = new Array(frameCount);
        this.sections.push(section);
      }

      for (let frameIndex = 0; frameIndex < frameCount; ++frameIndex) {
        for (let sectionIndex = 0; sectionIndex < sectionCount; ++sectionIndex) {
          this.sections[sectionIndex].matrices[frameIndex] = this.readMatrix(stream);
        }
      }
    } catch (error) {
      throw attachBinaryParserDiagnostic(error, file, 'hva', 'from-file');
    }
  }

  readMatrix(stream: DataStream): THREE.Matrix4 {
    const values: number[] = [];
    for (let row = 0; row < 3; ++row) {
      values.push(stream.readFloat32(), stream.readFloat32(), stream.readFloat32(), stream.readFloat32());
    }
    values.push(0, 0, 0, 1);
    return new THREE.Matrix4().fromArray(values).transpose();
  }
}
