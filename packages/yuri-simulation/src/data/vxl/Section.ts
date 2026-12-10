import * as THREE from 'three';

import { normals1, normals2, normals3, normals4 } from './normals';
import type { Span } from './Span';
import type { Voxel } from './Voxel';
import { VoxelField } from './VoxelField';

export interface PlainVxlSection {
  name: string;
  normalsMode: number;
  minBounds: number[];
  maxBounds: number[];
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  hvaMultiplier: number;
  transfMatrix: number[];
  spans: Span[];
}

export interface VoxelCollection {
  voxels: Voxel[];
  voxelField: VoxelField;
}

export class Section {
  name = '';
  normalsMode = 0;
  minBounds = new THREE.Vector3();
  maxBounds = new THREE.Vector3();
  sizeX = 0;
  sizeY = 0;
  sizeZ = 0;
  hvaMultiplier = 0;
  transfMatrix = new THREE.Matrix4();
  spans: Span[] = [];

  get spanX(): number {
    return this.maxBounds.x - this.minBounds.x;
  }

  get spanY(): number {
    return this.maxBounds.y - this.minBounds.y;
  }

  get spanZ(): number {
    return this.maxBounds.z - this.minBounds.z;
  }

  get scaleX(): number {
    return this.spanX / this.sizeX;
  }

  get scaleY(): number {
    return this.spanY / this.sizeY;
  }

  get scaleZ(): number {
    return this.spanZ / this.sizeZ;
  }

  get scale(): THREE.Vector3 {
    return new THREE.Vector3(this.scaleX, this.scaleY, this.scaleZ);
  }

  getAllVoxels(): VoxelCollection {
    const voxels: Voxel[] = [];
    const voxelField = new VoxelField(this.sizeX + 1, this.sizeY + 1, this.sizeZ + 1);
    for (let spanIndex = 0, spanCount = this.spans.length; spanIndex < spanCount; spanIndex++) {
      const spanVoxels = this.spans[spanIndex].voxels;
      for (let voxelIndex = 0, voxelCount = spanVoxels.length; voxelIndex < voxelCount; voxelIndex++) {
        const voxel = spanVoxels[voxelIndex];
        voxels.push(voxel);
        voxelField.add(voxel);
      }
    }
    return {
      voxels,
      voxelField,
    };
  }

  getNormals(): THREE.Vector3[] {
    switch (this.normalsMode) {
      case 1:
        return normals1;
      case 2:
        return normals2;
      case 3:
        return normals3;
      case 4:
        return normals4;
      default:
        throw new Error('Invalid normalsmode ' + this.normalsMode);
    }
  }

  scaleHvaMatrix(matrix: THREE.Matrix4): THREE.Matrix4 {
    const scaled = matrix.clone();
    scaled.elements[12] *= this.hvaMultiplier;
    scaled.elements[13] *= this.hvaMultiplier;
    scaled.elements[14] *= this.hvaMultiplier;
    return scaled;
  }

  toPlain(): PlainVxlSection {
    return {
      name: this.name,
      normalsMode: this.normalsMode,
      minBounds: this.minBounds.toArray(),
      maxBounds: this.maxBounds.toArray(),
      sizeX: this.sizeX,
      sizeY: this.sizeY,
      sizeZ: this.sizeZ,
      hvaMultiplier: this.hvaMultiplier,
      transfMatrix: this.transfMatrix.toArray(),
      spans: this.spans,
    };
  }

  fromPlain(section: PlainVxlSection): this {
    this.name = section.name;
    this.normalsMode = section.normalsMode;
    this.minBounds = new THREE.Vector3().fromArray(section.minBounds);
    this.maxBounds = new THREE.Vector3().fromArray(section.maxBounds);
    this.sizeX = section.sizeX;
    this.sizeY = section.sizeY;
    this.sizeZ = section.sizeZ;
    this.hvaMultiplier = section.hvaMultiplier;
    this.transfMatrix = new THREE.Matrix4().fromArray(section.transfMatrix);
    this.spans = section.spans;
    return this;
  }
}
