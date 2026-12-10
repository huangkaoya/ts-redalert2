/** Shared runtime contracts for MeshLine-based render effects. */
import type { RenderableChildObject } from '../../gfx/RenderableContainer';

export interface LineFxCamera {
  top: number;
  right: number;
  rotation: { x: number; y: number };
}

export interface LineFxGeometry {
  dispose(): void;
}

export interface LineFxMaterial {
  uniforms: { opacity: { value: number } };
  dispose(): void;
}

export interface LineFxDashMaterial extends LineFxMaterial {
  uniforms: LineFxMaterial['uniforms'] & {
    resolution: { value: ThreeVector2Like };
    color: { value: ThreeColorLike };
    dashArray: { value: number };
    dashOffset: { value: number };
  };
  depthTest: boolean | undefined;
}

export interface LineFxMesh<TMaterial extends LineFxMaterial = LineFxMaterial> extends RenderableChildObject {
  name: string;
  geometry: LineFxGeometry;
  material: TMaterial;
}

export interface MeshLineLike {
  geometry: LineFxGeometry;
  setGeometry(input: ThreeLegacyGeometryLike | number[]): void;
}

export interface MeshLineMaterialParameters {
  color: ThreeColorLike;
  lineWidth: number;
  resolution: ThreeVector2Like;
  transparent: boolean;
  sizeAttenuation: number;
  blending?: unknown;
  dashArray?: number;
  depthTest?: boolean;
}

export interface MeshLineRuntime<TMaterial extends LineFxMaterial = LineFxMaterial> {
  MeshLine: new () => MeshLineLike;
  MeshLineMaterial: new (parameters: MeshLineMaterialParameters) => TMaterial;
}

export interface LineFxThreeRuntime<TMesh extends LineFxMesh = LineFxMesh> {
  Geometry: new () => ThreeLegacyGeometryLike;
  Vector2: new (x: number, y: number) => ThreeVector2Like;
  Vector3: new (x?: number, y?: number, z?: number) => ThreeVector3Like & {
    lerpVectors(start: ThreeVector3Like, end: ThreeVector3Like, alpha: number): ThreeVector3Like;
  };
  Mesh: new (geometry: LineFxGeometry, material: TMesh['material']) => TMesh;
  AdditiveBlending: unknown;
}
