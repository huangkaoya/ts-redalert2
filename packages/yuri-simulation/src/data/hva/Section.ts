import type * as THREE from 'three';

export class Section {
  name = '';
  matrices: THREE.Matrix4[] = [];

  getMatrix(frameIndex: number): THREE.Matrix4 {
    return this.matrices[frameIndex];
  }
}
