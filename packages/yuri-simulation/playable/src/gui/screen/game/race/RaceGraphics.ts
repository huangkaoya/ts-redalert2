// The game embeds Three r94. Keep its actual API (addAttribute/applyMatrix) explicit.
export interface RaceVector {
  x: number;
  y: number;
  z: number;
  set(x: number, y: number, z: number): void;
}
export interface RaceGeometry {
  dispose(): void;
  addAttribute(name: string, value: unknown): void;
  setIndex(value: unknown): void;
  computeVertexNormals(): void;
  computeBoundingBox(): void;
  attributes: Record<string, { array: ArrayLike<number>; count: number }>;
  index?: { array: ArrayLike<number> };
  boundingBox?: { min: RaceVector; max: RaceVector };
}
export interface RaceShader {
  vertexShader: string;
  fragmentShader: string;
  uniforms: Record<string, { value: unknown }>;
}
export interface RaceTexture {
  wrapS: number;
  wrapT: number;
  anisotropy: number;
  needsUpdate: boolean;
  dispose(): void;
}
export interface RaceMaterialParameters {
  defines?: Record<string, number>;
  color?: number;
  emissive?: number;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
  vertexColors?: number;
  side?: number;
  blending?: number;
  map?: RaceTexture;
  bumpMap?: RaceTexture;
  bumpScale?: number;
  alphaTest?: number;
  fog?: boolean;
}
export interface RaceMaterial {
  dispose(): void;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
  color: { setHex(hex: number): void };
  emissive: { setHex(hex: number): void };
  needsUpdate: boolean;
  onBeforeCompile(shader: RaceShader): void;
}
export interface RaceObject {
  add(...objects: RaceObject[]): void;
  lookAt(x: number, y: number, z: number): void;
  remove(object: RaceObject): void;
  position: RaceVector;
  rotation: RaceVector;
  scale: RaceVector;
  visible: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  children: RaceObject[];
  material?: RaceMaterial;
  geometry?: RaceGeometry;
  userData: Record<string, unknown>;
  matrixWorld: { elements: number[] };
  updateMatrixWorld(force?: boolean): void;
  applyMatrix(matrix: unknown): void;
}
export interface RaceCamera extends RaceObject {
  matrixWorld: { elements: number[] };
  aspect: number;
  fov: number;
  lookAt(x: number, y: number, z: number): void;
  updateProjectionMatrix(): void;
  setViewOffset(fullWidth: number, fullHeight: number, x: number, y: number, width: number, height: number): void;
}
export interface RaceScene extends RaceObject {
  background: unknown;
  fog: unknown;
  autoUpdate: boolean;
}
interface RaceGraphicsRuntime {
  Vector3: new (x: number, y: number, z: number) => RaceVector & { project(camera: RaceCamera): RaceVector; applyMatrix4(matrix: unknown): RaceVector };
  Scene: new () => RaceScene;
  Object3D: new () => RaceObject;
  PerspectiveCamera: new (
    fov: number,
    aspect: number,
    near: number,
    far: number,
  ) => RaceCamera;
  BufferGeometry: new () => RaceGeometry;
  Texture: new (image: HTMLImageElement) => RaceTexture;
  BufferAttribute: new (array: ArrayBufferView, size: number) => unknown;
  Mesh: new (geometry: RaceGeometry, material: RaceMaterial) => RaceObject;
  MeshStandardMaterial: new (params: RaceMaterialParameters) => RaceMaterial;
  MeshBasicMaterial: new (params: RaceMaterialParameters) => RaceMaterial;
  MeshPhongMaterial: new (params: RaceMaterialParameters) => RaceMaterial;
  BoxBufferGeometry: new (w: number, h: number, d: number) => RaceGeometry;
  SphereBufferGeometry: new (r: number, w: number, h: number) => RaceGeometry;
  CylinderBufferGeometry: new (
    top: number,
    bottom: number,
    height: number,
    sides: number,
  ) => RaceGeometry;
  TorusBufferGeometry: new (
    radius: number,
    tube: number,
    radial: number,
    tubular: number,
  ) => RaceGeometry;
  HemisphereLight: new (
    sky: number,
    ground: number,
    intensity: number,
  ) => RaceObject;
  DirectionalLight: new (
    color: number,
    intensity: number,
  ) => RaceObject & {
    target: RaceObject;
    shadow: {
      mapSize: { width: number; height: number };
      camera: {
        left: number;
        right: number;
        top: number;
        bottom: number;
        near: number;
        far: number;
      };
      bias: number;
      map: { dispose(): void } | null;
    };
  };
  AmbientLight: new (color: number, intensity: number) => RaceObject;
  Fog: new (color: number, near: number, far: number) => unknown;
  Color: new (hex: number) => unknown;
  Box3: new () => {
    min: RaceVector;
    max: RaceVector;
    setFromObject(object: RaceObject): { min: RaceVector; max: RaceVector };
  };
  VertexColors: number;
  DoubleSide: number;
  BackSide: number;
  RepeatWrapping: number;
  ClampToEdgeWrapping: number;
  AdditiveBlending: number;
}
export const RaceThree = THREE as unknown as RaceGraphicsRuntime;
