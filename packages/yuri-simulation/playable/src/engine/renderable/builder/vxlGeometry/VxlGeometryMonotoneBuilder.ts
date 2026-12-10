import * as BufferGeometryUtilsModule from '../../../gfx/BufferGeometryUtils';
import type { Section } from '../../../../data/vxl/Section';
import type { VxlGeometry } from './VxlGeometryTypes';

type Vector3Tuple = [number, number, number];
type Point = [number, number];
type Triangle = [number, number, number];
type VoxelValueReader = (x: number, y: number, z: number) => number;

interface GeometryVertex {
  position: Vector3Tuple;
  value: number;
}

interface SurfaceGeometry {
  vertices: GeometryVertex[];
  faces: Triangle[];
}

interface VxlMonotoneGeometry extends ThreeBufferGeometryLike, VxlGeometry {}

const BufferGeometryUtils = BufferGeometryUtilsModule.BufferGeometryUtils as {
  mergeVertices(geometry: VxlMonotoneGeometry): VxlMonotoneGeometry;
};

class SweepRun {
  readonly left: Point[];
  readonly right: Point[];

  constructor(
    readonly color: number,
    coordinate: number,
    left: number,
    right: number,
  ) {
    this.left = [[left, coordinate]];
    this.right = [[right, coordinate]];
  }

  closeOff(coordinate: number): void {
    this.left.push([this.left[this.left.length - 1][0], coordinate]);
    this.right.push([this.right[this.right.length - 1][0], coordinate]);
  }

  mergeRun(coordinate: number, left: number, right: number): void {
    const previousLeft = this.left[this.left.length - 1][0];
    const previousRight = this.right[this.right.length - 1][0];
    previousLeft !== left && (this.left.push([previousLeft, coordinate]), this.left.push([left, coordinate]));
    previousRight !== right && (this.right.push([previousRight, coordinate]), this.right.push([right, coordinate]));
  }
}

export interface VxlSurfaceSink {
  beginRun(firstVertex: number, vertexCount: number): void;
  vertex(index: number, position: Vector3Tuple, value: number): void;
  triangle(first: number, second: number, third: number): void;
}

/** The original sweep/emission order, shared by legacy collection and bounded sinks. */
export function visitVxlSurface(getValue: VoxelValueReader, dimensions: Vector3Tuple, sink: VxlSurfaceSink): void {
  let vertexCount = 0;
  for (let axis = 0; axis < 3; axis++) {
    const nextAxis = (axis + 1) % 3;
    const finalAxis = (axis + 2) % 3;
    const coordinates = new Int32Array(3);
    const normalDirection = new Int32Array(3);
    const transitions = new Int32Array(2 * (dimensions[nextAxis] + 1));
    let previousRunIndexes = new Int32Array(dimensions[nextAxis]);
    let currentRunIndexes = new Int32Array(dimensions[nextAxis]);
    const leftIndexes = new Int32Array(2 * dimensions[finalAxis]);
    const rightIndexes = new Int32Array(2 * dimensions[finalAxis]);
    const triangleStack = new Int32Array(24 * dimensions[finalAxis]);
    const directionOffsets = [[0, 0], [0, 0]];
    normalDirection[axis] = 1;
    coordinates[axis] = -1;
    while (coordinates[axis] < dimensions[axis]) {
      const runs: SweepRun[] = [];
      let previousRunCount = 0;
      for (coordinates[finalAxis] = 0; coordinates[finalAxis] < dimensions[finalAxis]; ++coordinates[finalAxis]) {
        let transitionLength = 0;
        let previousValue = 0;
        let currentValue = 0;
        for (coordinates[nextAxis] = 0; coordinates[nextAxis] < dimensions[nextAxis]; ++coordinates[nextAxis], previousValue = currentValue) {
          const firstValue = 0 <= coordinates[axis] ? getValue(coordinates[0], coordinates[1], coordinates[2]) : 0;
          const secondValue = coordinates[axis] < dimensions[axis] - 1
            ? getValue(
                coordinates[0] + normalDirection[0],
                coordinates[1] + normalDirection[1],
                coordinates[2] + normalDirection[2],
              )
            : 0;
          if (!(currentValue = firstValue) == !secondValue) currentValue = 0;
          else if (!firstValue) currentValue = -secondValue;
          previousValue !== currentValue && ((transitions[transitionLength++] = coordinates[nextAxis]), (transitions[transitionLength++] = currentValue));
        }
        transitions[transitionLength++] = dimensions[nextAxis];
        transitions[transitionLength++] = 0;
        let previousRunIndex = 0;
        let transitionIndex = 0;
        let currentRunCount = 0;
        while (previousRunIndex < previousRunCount && transitionIndex < transitionLength - 2) {
          const run = runs[previousRunIndexes[previousRunIndex]];
          const left = run.left[run.left.length - 1][0];
          const right = run.right[run.right.length - 1][0];
          const color = run.color;
          const transitionLeft = transitions[transitionIndex];
          const transitionRight = transitions[transitionIndex + 2];
          const transitionColor = transitions[transitionIndex + 1];
          if (left < transitionRight && transitionLeft < right && transitionColor === color) {
            run.mergeRun(coordinates[finalAxis], transitionLeft, transitionRight);
            currentRunIndexes[currentRunCount++] = previousRunIndexes[previousRunIndex];
            ++previousRunIndex;
            transitionIndex += 2;
          } else {
            if (transitionRight <= right) {
              if (transitionColor) {
                const newRun = new SweepRun(transitionColor, coordinates[finalAxis], transitionLeft, transitionRight);
                currentRunIndexes[currentRunCount++] = runs.length;
                runs.push(newRun);
              }
              transitionIndex += 2;
            }
            if (right <= transitionRight) {
              run.closeOff(coordinates[finalAxis]);
              ++previousRunIndex;
            }
          }
        }
        for (; previousRunIndex < previousRunCount; ++previousRunIndex) runs[previousRunIndexes[previousRunIndex]].closeOff(coordinates[finalAxis]);
        for (; transitionIndex < transitionLength - 2; transitionIndex += 2) {
          const left = transitions[transitionIndex];
          const right = transitions[transitionIndex + 2];
          const color = transitions[transitionIndex + 1];
          if (color) {
            const run = new SweepRun(color, coordinates[finalAxis], left, right);
            currentRunIndexes[currentRunCount++] = runs.length;
            runs.push(run);
          }
        }
        const nextPreviousRunIndexes = currentRunIndexes;
        currentRunIndexes = previousRunIndexes;
        previousRunIndexes = nextPreviousRunIndexes;
        previousRunCount = currentRunCount;
      }
      for (let runIndex = 0; runIndex < previousRunCount; ++runIndex) runs[previousRunIndexes[runIndex]].closeOff(dimensions[finalAxis]);
      ++coordinates[axis];
      for (const run of runs) {
        let reverse = false;
        let color = run.color;
        if (color < 0) {
          reverse = true;
          color = -color;
        }
        sink.beginRun(vertexCount, run.left.length + run.right.length);
        for (let index = 0; index < run.left.length; ++index) {
          leftIndexes[index] = vertexCount;
          const position: Vector3Tuple = [0, 0, 0];
          const point = run.left[index];
          position[axis] = coordinates[axis];
          position[nextAxis] = point[0];
          position[finalAxis] = point[1];
          sink.vertex(vertexCount++, position, color);
        }
        for (let index = 0; index < run.right.length; ++index) {
          rightIndexes[index] = vertexCount;
          const position: Vector3Tuple = [0, 0, 0];
          const point = run.right[index];
          position[axis] = coordinates[axis];
          position[nextAxis] = point[0];
          position[finalAxis] = point[1];
          sink.vertex(vertexCount++, position, color);
        }
        let triangleStart = 0;
        let triangleLength = 0;
        let leftIndex = 1;
        let rightIndex = 1;
        let previousWasRight = true;
        triangleStack[triangleLength++] = leftIndexes[0];
        triangleStack[triangleLength++] = run.left[0][0];
        triangleStack[triangleLength++] = run.left[0][1];
        triangleStack[triangleLength++] = rightIndexes[0];
        triangleStack[triangleLength++] = run.right[0][0];
        triangleStack[triangleLength++] = run.right[0][1];
        while (leftIndex < run.left.length || rightIndex < run.right.length) {
          let chooseRight = false;
          if (leftIndex === run.left.length) chooseRight = true;
          else if (rightIndex !== run.right.length) chooseRight = run.left[leftIndex][1] > run.right[rightIndex][1];
          const index = chooseRight ? rightIndexes[rightIndex] : leftIndexes[leftIndex];
          const point = chooseRight ? run.right[rightIndex] : run.left[leftIndex];
          if (chooseRight !== previousWasRight) {
            while (triangleStart + 3 < triangleLength) {
              reverse === chooseRight
                ? sink.triangle(triangleStack[triangleStart], triangleStack[triangleStart + 3], index)
                : sink.triangle(triangleStack[triangleStart + 3], triangleStack[triangleStart], index);
              triangleStart += 3;
            }
          } else {
            while (triangleStart + 3 < triangleLength) {
              for (let x = 0; x < 2; ++x)
                for (let y = 0; y < 2; ++y)
                  directionOffsets[x][y] = triangleStack[triangleLength - 3 * (x + 1) + y + 1] - point[y];
              const determinant = directionOffsets[0][0] * directionOffsets[1][1] - directionOffsets[1][0] * directionOffsets[0][1];
              if (chooseRight === 0 < determinant) break;
              if (determinant !== 0)
                reverse === chooseRight
                  ? sink.triangle(triangleStack[triangleLength - 3], triangleStack[triangleLength - 6], index)
                  : sink.triangle(triangleStack[triangleLength - 6], triangleStack[triangleLength - 3], index);
              triangleLength -= 3;
            }
          }
          triangleStack[triangleLength++] = index;
          triangleStack[triangleLength++] = point[0];
          triangleStack[triangleLength++] = point[1];
          chooseRight ? ++rightIndex : ++leftIndex;
          previousWasRight = chooseRight;
        }
      }
    }
  }

}

function buildSurfaceGeometry(getValue: VoxelValueReader, dimensions: Vector3Tuple): SurfaceGeometry {
  const vertices: GeometryVertex[] = [];
  const faces: Triangle[] = [];
  visitVxlSurface(getValue, dimensions, {
    beginRun() {},
    vertex(_index, position, value) { vertices.push({ position, value }); },
    triangle(first, second, third) { faces.push([first, second, third]); },
  });
  return { vertices, faces };
}

export class VxlGeometryMonotoneBuilder {
  build(section: Section, lowQuality = false): VxlGeometry {
    const voxelField = section.getAllVoxels().voxelField;
    const { vertices, faces } = buildSurfaceGeometry(
      lowQuality
        ? (x, y, z) => voxelField.get(x, y, z)?.colorIndex ?? 0
        : (x, y, z) => {
            const voxel = voxelField.get(x, y, z);
            return voxel ? voxel.normalIndex + 256 * voxel.colorIndex : 0;
          },
      [section.sizeX, section.sizeY, section.sizeZ],
    );
    const position = new Float32Array(3 * vertices.length);
    const normal = new Float32Array(3 * vertices.length);
    const color = new Float32Array(3 * vertices.length);
    let positionIndex = 0;
    let normalIndex = 0;
    let colorIndex = 0;
    const minBounds = section.minBounds;
    const scale = section.scale;
    const normals = section.getNormals();
    for (const vertex of vertices) {
      const normalValue = lowQuality ? vertex.value : (vertex.value / 256) | 0;
      position[positionIndex++] = minBounds.x + vertex.position[0] * scale.x;
      position[positionIndex++] = minBounds.y + vertex.position[1] * scale.y;
      position[positionIndex++] = minBounds.z + vertex.position[2] * scale.z;
      color[colorIndex++] = normalValue / 255;
      color[colorIndex++] = 0;
      color[colorIndex++] = 0;
      if (!lowQuality) {
        const normalValueIndex = vertex.value % 256;
        const normalVector = normals[Math.min(normalValueIndex, normals.length - 1)];
        normal[normalIndex++] = normalVector.x;
        normal[normalIndex++] = normalVector.y;
        normal[normalIndex++] = normalVector.z;
      }
    }
    const index = new Uint32Array(3 * faces.length);
    let indexOffset = 0;
    for (const face of faces) {
      index[indexOffset++] = face[0];
      index[indexOffset++] = face[1];
      index[indexOffset++] = face[2];
    }
    let geometry = new THREE.BufferGeometry() as VxlMonotoneGeometry;
    geometry.addAttribute('position', new THREE.BufferAttribute(position, 3));
    if (!lowQuality) geometry.addAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.addAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry = BufferGeometryUtils.mergeVertices(geometry);
    geometry.computeBoundingBox();
    lowQuality && geometry.computeVertexNormals();
    return geometry;
  }
}
