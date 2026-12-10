import type { BatchAttribute, BatchGeometry, BatchMaterial, BatchMeshObject } from './BatchMeshTypes';
import type { BatchedMeshLike } from './BatchMeshTypes';

interface InstancedMaterial extends BatchMaterial {
  clipping: boolean;
  depthPacking?: unknown;
}

interface InstancedGeometry extends BatchGeometry {
  copy(geometry: BatchGeometry): InstancedGeometry;
}

interface InstancedMeshBase extends BatchMeshObject {
  customDepthMaterial: InstancedMaterial;
  customDistanceMaterial: InstancedMaterial;
}

interface InstancedThreeRuntime {
  RGBADepthPacking: unknown;
  MeshDepthMaterial: new () => InstancedMaterial;
  ShaderLib: {
    distanceRGBA: {
      uniforms: unknown;
      vertexShader: string;
      fragmentShader: string;
    };
  };
  UniformsUtils: {
    clone(uniforms: unknown): unknown;
  };
  ShaderMaterial: new (parameters: {
    defines: Record<string, string>;
    uniforms: unknown;
    vertexShader: string;
    fragmentShader: string;
    clipping: boolean;
  }) => InstancedMaterial;
  InstancedBufferGeometry: new () => InstancedGeometry;
  InstancedBufferAttribute: new (
    array: Float32Array | Uint8Array,
    itemSize: number,
    normalized: boolean,
    meshPerAttribute: number,
  ) => BatchAttribute;
  Mesh: new (geometry: BatchGeometry, material?: BatchMaterial) => InstancedMeshBase;
}

const ThreeRuntime = THREE as never as InstancedThreeRuntime;

const depthMaterial = new ThreeRuntime.MeshDepthMaterial();
depthMaterial.depthPacking = ThreeRuntime.RGBADepthPacking;
depthMaterial.clipping = true;
depthMaterial.defines = {
  INSTANCE_TRANSFORM: '',
};

const distanceShader = ThreeRuntime.ShaderLib.distanceRGBA;
const distanceMaterial = new ThreeRuntime.ShaderMaterial({
  defines: {
    USE_SHADOWMAP: '',
    INSTANCE_TRANSFORM: '',
  },
  uniforms: ThreeRuntime.UniformsUtils.clone(distanceShader.uniforms),
  vertexShader: distanceShader.vertexShader,
  fragmentShader: distanceShader.fragmentShader,
  clipping: true,
});

let __export_InstancedMesh: typeof InstancedMesh;
class InstancedMesh extends ThreeRuntime.Mesh {
  declare geometry: InstancedGeometry;
  declare material: BatchMaterial;
  declare customDepthMaterial: InstancedMaterial;
  declare customDistanceMaterial: InstancedMaterial;
  maxInstances: number;
  uniformScale: boolean;
  useInstanceColor: boolean;
  instanceMatrixAttributes!: BatchAttribute[];

  constructor(geometry: BatchGeometry, material: BatchMaterial, maxInstances: number, uniformScale: boolean, useInstanceColor = false) {
    super(new ThreeRuntime.InstancedBufferGeometry().copy(geometry));
    ((this.maxInstances = maxInstances),
      (this.uniformScale = uniformScale),
      (this.useInstanceColor = useInstanceColor),
      this.initAttributes(this.geometry),
      (this.material = this.decorateMaterial(material.clone())),
      (this.frustumCulled = false),
      (this.customDepthMaterial = depthMaterial),
      (this.customDistanceMaterial = distanceMaterial));
  }

  initAttributes(geometry: InstancedGeometry): void {
    const attributes: Array<{
      name: string;
      data: Float32Array | Uint8Array;
      itemSize: number;
      normalized: boolean;
    }> = [];
    for (let index = 0; index < 4; index++)
      attributes.push({
        name: 'instanceMatrix' + index,
        data: new Float32Array(4 * this.maxInstances),
        itemSize: 4,
        normalized: true,
      });
    if (this.useInstanceColor)
      attributes.push({
        name: 'instanceColor',
        data: new Uint8Array(3 * this.maxInstances),
        itemSize: 3,
        normalized: true,
      });
    attributes.push({
      name: 'instanceOpacity',
      data: new Float32Array(this.maxInstances).fill(1),
      itemSize: 1,
      normalized: true,
    });
    for (const { name, data, itemSize, normalized } of attributes) {
      const attribute = new ThreeRuntime.InstancedBufferAttribute(data, itemSize, normalized, 1);
      ((attribute.dynamic = true), geometry.addAttribute(name, attribute));
    }
    this.instanceMatrixAttributes = new Array(4).fill(0).map((_, index) => geometry.getAttribute('instanceMatrix' + index));
  }

  decorateMaterial(material: BatchMaterial): BatchMaterial {
    (material.defines ??= {},
      (material.defines.INSTANCE_TRANSFORM = ''),
      this.uniformScale ? (material.defines.INSTANCE_UNIFORM = '') : delete material.defines.INSTANCE_UNIFORM,
      this.useInstanceColor ? (material.defines.INSTANCE_COLOR = '') : delete material.defines.INSTANCE_COLOR,
      (material.defines.INSTANCE_OPACITY = ''));
    return material;
  }

  setRenderCount(count: number): void {
    if (count > this.maxInstances) throw new RangeError('Exceeded maximum number of instances');
    this.geometry.maxInstancedCount = count;
  }

  setMatrixAt(index: number, matrix: ThreeMatrix4Like): void {
    for (let row = 0; row < 4; row++) {
      let offset = 4 * row;
      this.instanceMatrixAttributes[row].setXYZW(
        index,
        matrix.elements[offset++],
        matrix.elements[offset++],
        matrix.elements[offset++],
        matrix.elements[offset],
      );
    }
  }

  updateFromMeshes(meshes: BatchedMeshLike[]): void {
    const usesPalette = !!meshes[0].material.palette;
    const attributes = this.geometry.attributes;
    const opacity = attributes.instanceOpacity;
    const paletteOffset = attributes.instancePaletteOffset;
    const extraLight = attributes.instanceExtraLight;
    for (let index = 0; index < meshes.length; index++) {
      const mesh = meshes[index];
      this.setMatrixAt(index, mesh.matrixWorld);
      const meshOpacity = mesh.getOpacity();
      if (opacity.getX(index) !== meshOpacity) {
        (opacity.setX(index, meshOpacity), (opacity.needsUpdate = true));
      }
      if (usesPalette) {
        const paletteIndex = mesh.getPaletteIndex();
        if (paletteOffset.getX(index) !== paletteIndex) {
          (paletteOffset.setX(index, paletteIndex), (paletteOffset.needsUpdate = true));
        }
        const light = mesh.getExtraLight();
        const x = Math.fround(light.x);
        const y = Math.fround(light.y);
        const z = Math.fround(light.z);
        if (x !== extraLight.getX(index) || y !== extraLight.getY(index) || z !== extraLight.getZ(index)) {
          (extraLight.setXYZ(index, x, y, z), (extraLight.needsUpdate = true));
        }
      }
    }
    this.setRenderCount(meshes.length);
    for (const attribute of this.instanceMatrixAttributes) attribute.needsUpdate = true;
  }

  dispose(): void {
    (this.geometry.dispose(), this.material.dispose());
  }
}
__export_InstancedMesh = InstancedMesh;
export { __export_InstancedMesh as InstancedMesh };
