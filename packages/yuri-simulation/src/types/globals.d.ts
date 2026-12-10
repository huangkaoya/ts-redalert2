import type { P2pCdnStats } from '../engine/gameRes/p2p/WebRtcP2pCdnClient';
import type { PwaUpdateController } from '../pwa/registerServiceWorker';
import type { ClientIncidentReporter } from '../util/ClientIncidentReporter';
import type { RuntimePerformanceControl } from '../util/RuntimePerformanceMonitor';
import type { JoystickLite } from '../VirtualJoystickPatch';
import type { ClientApi } from '../ClientApi';
import type { PlayerConsolePublicApi, WerhdClientPublicApi } from '../game/api/PlayerConsoleApi';
import type { RuntimeDiagnosticControl } from '../diagnostics/RuntimeDiagnostics';

declare global {
  const THREE: ThreeGlobal;
  /** SPE particle engine (Group / Emitter). Typed for FX without per-file never bridges. */
  const SPE: {
    Group: new (parameters: Record<string, unknown>) => {
      mesh: { name: string; frustumCulled: boolean; geometry: { dispose(): void }; material: { dispose(): void } };
      addEmitter(emitter: unknown): void;
      tick(deltaSeconds: number): void;
    };
    Emitter: new (parameters: Record<string, unknown>) => {
      alive: boolean;
      disable(): void;
      enable(): void;
      position?: { value: ThreeVector3Like };
    };
  };
  /** Growing bin packer used by texture atlases. */
  const GrowingPacker: new () => {
    root: { w: number; h: number };
    fit(blocks: Array<{ w: number; h: number; fit?: { x: number; y: number } }>): void;
  };
  const lzo1x: Lzo1xGlobal;
  /** Spatial octree used by OctreeContainer. */
  const Octree: new (
    bounds: ThreeBox3Like,
    config: {
      maxDepth: number;
      splitThreshold: number;
      joinThreshold: number;
      skipInvisMatrixUpdate: boolean;
    },
  ) => ThreeObject3DLike & {
    name: string;
    updateObject(object: unknown): void;
    children: unknown;
    box: ThreeBox3Like;
    visible: boolean;
    config: { skipInvisMatrixUpdate: boolean };
    updateMatrixWorld(force: boolean): void;
  };
  const SimplexNoise: unknown;
  const TrailRenderer: unknown;
  const __classPrivateFieldGet: unknown;
  const __classPrivateFieldSet: unknown;
  const __decorate: unknown;
  const __RA2WEB_ASSET_VERSION__: string | undefined;
  const __RA2WEB_TOY_DIAGNOSTICS__: boolean | undefined;
  /** SHA-256 of the published werhdexp.mix; empty when serving sources. */
  const __RA2WEB_WERHDEXP_SHA256__: string | undefined;
  const __RA2WEB_JS_BASE_URL__: string | undefined;
  const __RA2WEB_RUNTIME_ASSETS__: Record<string, { fileName: string; integrity: string }>;
  const __RA2WEB_HEADLESS_BUILD_ID__: string;

  interface FfmpegInstance {
    load(): Promise<void>;
    FS(command: 'writeFile', fileName: string, bytes: Uint8Array): void;
    FS(command: 'readFile', fileName: string): Uint8Array;
    FS(command: 'unlink', fileName: string): void;
    run(...args: string[]): Promise<void>;
  }

  interface FfmpegGlobal {
    createFFmpeg(options?: { corePath?: string; wasmPath?: string; coreIntegrity?: string; wasmIntegrity?: string; workerPath?: string; log?: boolean }): FfmpegInstance;
    fetchFile(input: string | Blob | File | ArrayBuffer | Uint8Array): Promise<Uint8Array>;
  }

  interface Lzo1xState {
    inputBuffer: Uint8Array;
    outputBuffer: Uint8Array | null;
  }

  interface Lzo1xGlobal {
    decompress(state: Lzo1xState, options: { outputSize: number }): number;
  }

  type SevenZipFactory = <T = unknown>(options?: unknown) => T;

  interface StringLookup {
    get(key: string, ...args: unknown[]): string;
  }

  interface ScreenRect {
    x: number;
    y: number;
    width: number;
    height: number;
  }

  interface Point2 {
    x: number;
    y: number;
  }

  interface ThreeVector2Like {
    x: number;
    y: number;
    clone(): ThreeVector2Like;
    copy(vector: ThreeVector2Like): ThreeVector2Like;
    add(vector: ThreeVector2Like): ThreeVector2Like;
    addScalar(scalar: number): ThreeVector2Like;
    sub(vector: ThreeVector2Like): ThreeVector2Like;
    equals(vector: ThreeVector2Like): boolean;
    distanceToSquared(vector: Pick<ThreeVector2Like, 'x' | 'y'>): number;
    distanceTo(vector: Pick<ThreeVector2Like, 'x' | 'y'>): number;
    angle(): number;
    length(): number;
    multiplyScalar(scalar: number): ThreeVector2Like;
    setLength(length: number): ThreeVector2Like;
    rotateAround(center: ThreeVector2Like, angle: number): ThreeVector2Like;
    round(): ThreeVector2Like;
    floor(): ThreeVector2Like;
    normalize(): ThreeVector2Like;
    lerp(vector: ThreeVector2Like, alpha: number): ThreeVector2Like;
    set(x: number, y: number): ThreeVector2Like;
  }

  interface ThreeCurve2Like {
    getPoint(time: number, target?: ThreeVector2Like): ThreeVector2Like;
  }

  interface ThreeCurvePathLike {
    curves: ThreeCurve2Like[];
    add(curve: ThreeCurve2Like): this;
    getLength(): number;
    getPointAt(alpha: number, target?: ThreeVector2Like): ThreeVector2Like;
    getTangentAt(alpha: number, target?: ThreeVector2Like): ThreeVector2Like;
  }

  interface ThreeEulerLike {
    x: number;
    y: number;
    z: number;
    order: string;
    isEuler: boolean;
    _x: number;
    _y: number;
    _z: number;
    _order: string;
    onChangeCallback(): void;
    set(x: number, y: number, z: number): ThreeEulerLike;
    setFromQuaternion(quaternion: unknown, order?: string): ThreeEulerLike;
  }

  interface ThreeCircleGeometryLike {
    vertices: ThreeVector3Like[];
  }

  interface ThreeLineLike {
    children: ThreeObject3DLike[];
    name: string;
    parent?: ThreeObject3DLike;
    userData: Record<string, unknown>;
    position: ThreeVector3Like;
    visible: boolean;
    matrixAutoUpdate: boolean;
    matrix: ThreeMatrix4Like;
    matrixWorld: ThreeMatrix4Like;
    matrixWorldNeedsUpdate: boolean;
    rotation: ThreeEulerLike;
    renderOrder: number;
    geometry?: { dispose(): void };
    material?: { dispose(): void };
    add(object: unknown): void;
    remove(object: unknown): void;
    updateMatrix(): void;
  }

  interface ThreeLegacyGeometryLike {
    vertices: ThreeVector3Like[];
    colors: ThreeColorLike[];
    colorsNeedUpdate: boolean;
    dispose(): void;
  }

  interface ThreeLineBasicMaterialLike {
    dispose(): void;
  }

  interface ThreeMaterialLike {
    uuid: string;
    dispose(): void;
  }

  interface ThreeMeshBasicMaterialLike extends ThreeMaterialLike {
    alphaTest: number;
    blending: unknown;
    blendDst: unknown;
    blendEquation: unknown;
    blendSrc: unknown;
    depthTest: boolean;
    depthWrite: boolean;
    flatShading: boolean;
    map?: ThreeTextureLike;
    opacity: number;
    transparent: boolean;
  }

  interface ThreeMeshBasicMaterialParameters {
    alphaTest?: number;
    blendDst?: unknown;
    blendEquation?: unknown;
    blendSrc?: unknown;
    blending?: unknown;
    color?: number | string;
    depthTest?: boolean;
    depthWrite?: boolean;
    flatShading?: boolean;
    map?: ThreeTextureLike;
    opacity?: number;
    side?: unknown;
    transparent?: boolean;
    vertexColors?: unknown;
    wireframe?: boolean;
  }

  interface ThreeShadowMaterialLike extends ThreeMaterialLike {
    opacity: number;
  }

  interface ThreeLambertMaterialLike extends ThreeMaterialLike {
    color: ThreeColorLike;
    depthTest: boolean;
    depthWrite: boolean;
    emissive: ThreeColorLike;
    opacity: number;
    side: unknown;
    transparent: boolean;
  }

  interface ThreePlaneLike {
    normal: ThreeVector3Like;
    constant: number;
  }

  interface ThreeLayersLike {
    disable(channel: number): void;
  }

  interface ThreeMeshLike extends ThreeObject3DLike {
    applyMatrix(matrix: ThreeMatrix4Like): void;
    geometry: ThreeBufferGeometryLike;
    material: ThreeMaterialLike | ThreeMaterialLike[];
    castShadow: boolean;
    receiveShadow: boolean;
    /** Used by HUD/minimap meshes that opt out of frustum culling. */
    frustumCulled: boolean;
    renderOrder: number;
    layers: ThreeLayersLike;
  }

  interface ThreeSpriteLike extends ThreeObject3DLike {
    material: ThreeMaterialLike;
    renderOrder: number;
  }

  interface ThreeScaleLike {
    x: number;
    y: number;
    z: number;
    set(x: number, y: number, z: number): void;
  }

  interface ThreeLineSegmentsLike<Geometry extends ThreeLegacyGeometryLike | ThreeBufferGeometryLike = ThreeLegacyGeometryLike>
    extends ThreeObject3DLike {
    /** LineSegments commonly mutate xy scale; keep full Object3D scale surface. */
    scale: ThreeScaleLike;
    geometry: Geometry;
    material: ThreeLineBasicMaterialLike;
  }

  interface ThreeLineBasicMaterialParameters {
    color?: number | string;
    transparent?: boolean;
    depthTest?: boolean;
    depthWrite?: boolean;
    vertexColors?: unknown;
    side?: unknown;
  }

  interface ThreeVector3Like {
    x: number;
    y: number;
    z: number;
    clone(): ThreeVector3Like;
    equals(vector: ThreeVector3Like): boolean;
    add(vector: ThreeVector3Like): ThreeVector3Like;
    addScalar(scalar: number): ThreeVector3Like;
    sub(vector: ThreeVector3Like): ThreeVector3Like;
    set(x: number, y: number, z: number): ThreeVector3Like;
    setY(y: number): ThreeVector3Like;
    setScalar(value: number): ThreeVector3Like;
    copy(vector: ThreeVector3Like): ThreeVector3Like;
    negate(): ThreeVector3Like;
    applyQuaternion(quaternion: unknown): ThreeVector3Like;
    applyMatrix4(matrix: ThreeMatrix4Like): ThreeVector3Like;
    distanceTo(vector: ThreeVector3Like): number;
    distanceToSquared(vector: ThreeVector3Like): number;
    dot(vector: ThreeVector3Like): number;
    length(): number;
    lengthSq(): number;
    multiplyScalar(scalar: number): ThreeVector3Like;
    applyAxisAngle(axis: ThreeVector3Like, angle: number): ThreeVector3Like;
    normalize(): ThreeVector3Like;
    lerp(vector: ThreeVector3Like, alpha: number): ThreeVector3Like;
    toArray(): number[];
    projectOnVector(vector: ThreeVector3Like): ThreeVector3Like;
    setLength(length: number): ThreeVector3Like;
  }

  interface ThreeCurve3Like {
    getPoint(time: number, target?: ThreeVector3Like): ThreeVector3Like;
    getLength(): number;
    getPointAt(time: number, target?: ThreeVector3Like): ThreeVector3Like;
    getTangentAt(time: number, target?: ThreeVector3Like): ThreeVector3Like;
  }

  interface ThreeColorLike {
    r: number;
    g: number;
    b: number;
    clone(): ThreeColorLike;
    copy(color: ThreeColorLike): ThreeColorLike;
    equals(color: ThreeColorLike): boolean;
    fromArray(array: number[]): ThreeColorLike;
    lerp(color: ThreeColorLike, alpha: number): ThreeColorLike;
    multiplyScalar(scalar: number): ThreeColorLike;
    getHex(): number;
    getHexString(): string;
    setHex(color: number): ThreeColorLike;
  }

  interface ThreeQuaternionLike {
    _x: number;
    _y: number;
    _z: number;
    _w: number;
    copy(quaternion: ThreeQuaternionLike): ThreeQuaternionLike;
    dot(quaternion: ThreeQuaternionLike): number;
    normalize(): ThreeQuaternionLike;
    setFromRotationMatrix(matrix: ThreeMatrix4Like): ThreeQuaternionLike;
    slerp(quaternion: ThreeQuaternionLike, t: number): ThreeQuaternionLike;
    onChangeCallback(): void;
  }

  interface ThreeCylindricalLike {
    radius: number;
    theta: number;
    y: number;
  }

  interface ThreeSphericalLike {
    radius: number;
    theta: number;
    phi: number;
  }

  interface ThreeMatrix4Like {
    elements: ArrayLike<number>;
    identity(): ThreeMatrix4Like;
    makeTranslation(x: number, y: number, z: number): ThreeMatrix4Like;
    makeRotationFromEuler(euler: ThreeEulerLike): ThreeMatrix4Like;
    makeRotationFromQuaternion(quaternion: ThreeQuaternionLike): ThreeMatrix4Like;
    makeRotationX(angle: number): ThreeMatrix4Like;
    lookAt(eye: ThreeVector3Like, target: ThreeVector3Like, up: ThreeVector3Like): ThreeMatrix4Like;
    multiply(matrix: ThreeMatrix4Like): ThreeMatrix4Like;
    setPosition(position: ThreeVector3Like): void;
    getInverse(matrix: ThreeMatrix4Like): ThreeMatrix4Like;
  }

  interface ThreeObject3DLike {
    name: string;
    type: string;
    parent?: ThreeObject3DLike;
    userData: Record<string, unknown>;
    position: ThreeVector3Like;
    rotation: ThreeEulerLike;
    scale: ThreeScaleLike;
    visible: boolean;
    matrixAutoUpdate: boolean;
    matrix: ThreeMatrix4Like;
    matrixWorld: ThreeMatrix4Like;
    matrixWorldNeedsUpdate: boolean;
    add(object: unknown): void;
    remove(object: unknown): void;
    frustumCulled?: boolean;
    traverse(callback: (object: ThreeObject3DLike) => void): void;
    traverseAncestors(callback: (object: ThreeObject3DLike) => void): void;
    updateMatrix(): void;
    /** Legacy THREE.Object3D.applyMatrix (r71-era); used by PipOverlay / map helpers. */
    applyMatrix(matrix: ThreeMatrix4Like): void;
    translateX(distance: number): void;
    translateY(distance: number): void;
    translateZ(distance: number): void;
    setRotationFromEuler(euler: unknown): void;
    setRotationFromQuaternion(quaternion: unknown): void;
    localToWorld(vector: ThreeVector3Like): ThreeVector3Like;
    worldToLocal(vector: ThreeVector3Like): ThreeVector3Like;
    rotateOnAxis(axis: ThreeVector3Like, angle: number): void;
  }

  interface ThreeSceneLike extends ThreeObject3DLike {
    autoUpdate: boolean;
    updateMatrixWorld(force: boolean): void;
  }

  interface ThreeOrthographicCameraLike {
    rotation: ThreeEulerLike;
    position: ThreeVector3Like;
  }

  interface ThreeRayLike {
    origin: ThreeVector3Like;
    copy(ray: ThreeRayLike): ThreeRayLike;
    applyMatrix4(matrix: ThreeMatrix4Like): ThreeRayLike;
    intersectsBox(box: ThreeBox3Like): boolean;
  }

  interface ThreeBox3Like {
    setFromCenterAndSize(center: ThreeVector3Like, size: ThreeVector3Like): ThreeBox3Like;
    getCenter(target: ThreeVector3Like): ThreeVector3Like;
  }

  interface ThreeRaycastParams {
    ray: ThreeRayLike;
  }

  interface ThreeRaycastIntersection {
    distance: number;
    point: ThreeVector3Like;
    object: ThreeObject3DLike;
  }

  interface ThreeBox2Like {
    min: Point2;
    max: Point2;
    clampPoint(point: ThreeVector2Like, target: ThreeVector2Like): ThreeVector2Like;
    clone(): ThreeBox2Like;
    containsBox(box: ThreeBox2Like): boolean;
    containsPoint(point: Point2): boolean;
    getCenter(target: ThreeVector2Like): ThreeVector2Like;
    intersectsBox(box: ThreeBox2Like): boolean;
    setFromCenterAndSize(center: ThreeVector2Like, size: ThreeVector2Like): ThreeBox2Like;
    setFromPoints?(points: ThreeVector2Like[]): ThreeBox2Like;
  }

  interface ThreeRaycasterLike {
    setFromCamera(pointer: { x: number; y: number }, camera: unknown): void;
    intersectObjects(objects: unknown[], recursive?: boolean): unknown[];
  }

  interface ThreeTextureLike {
    uuid: string;
    format?: unknown;
    minFilter: unknown;
    magFilter: unknown;
    needsUpdate: boolean;
    flipY: boolean;
    dispose(): void;
  }

  interface ThreeDataTextureLike extends ThreeTextureLike {
    image: { data: Uint8Array; height: number; width: number };
  }

  type ThreeBufferArray =
    | Int8Array
    | Uint8Array
    | Uint8ClampedArray
    | Int16Array
    | Uint16Array
    | Int32Array
    | Uint32Array
    | Float32Array
    | Float64Array;

  interface ThreeBufferAttributeLike {
    array: ThreeBufferArray;
    itemSize: number;
    normalized: boolean;
    count: number;
    isInterleavedBufferAttribute: boolean;
    /** Legacy BufferAttribute flag used by map/shroud UV updates. */
    needsUpdate?: boolean;
    getX(index: number): number;
    getY(index: number): number;
    getZ(index: number): number;
    getW(index: number): number;
    setY(index: number, value: number): void;
    setZ(index: number, value: number): void;
  }

  interface ThreeBufferGeometryLike {
    index: ThreeBufferAttributeLike | null;
    attributes: Record<string, ThreeBufferAttributeLike>;
    morphAttributes: Record<string, ThreeBufferAttributeLike[]>;
    groups: unknown[];
    userData: Record<string, unknown>;
    getIndex(): ThreeBufferAttributeLike | null;
    getAttribute(name: string): ThreeBufferAttributeLike;
    setIndex(attribute: ThreeBufferAttributeLike | number[]): void;
    addAttribute(name: string, attribute: ThreeBufferAttributeLike): void;
    removeAttribute(name: string): void;
    addGroup(start: number, count: number, materialIndex?: number): void;
    applyMatrix(matrix: ThreeMatrix4Like): ThreeBufferGeometryLike;
    translate(x: number, y: number, z: number): ThreeBufferGeometryLike;
    clone(): ThreeBufferGeometryLike;
    dispose(): void;
    computeBoundingBox(): void;
    computeVertexNormals(): void;
  }

  interface ThreeBoxBufferGeometryLike extends ThreeBufferGeometryLike {
    getAttribute(name: 'position' | 'normal'): ThreeBufferAttributeLike;
    getIndex(): ThreeBufferAttributeLike;
  }

  interface ThreeGlobal {
    Box2: new (min: ThreeVector2Like, max: ThreeVector2Like) => ThreeBox2Like;
    Vector2: new (x?: number, y?: number) => ThreeVector2Like;
    Vector3: new (x?: number, y?: number, z?: number) => ThreeVector3Like;
    Color: {
      new (color?: number | string): ThreeColorLike;
      new (red: number, green: number, blue: number): ThreeColorLike;
    };
    Quaternion: new () => ThreeQuaternionLike;
    Ray: new () => ThreeRayLike;
    Matrix4: new () => ThreeMatrix4Like;
    Euler: new (x?: number, y?: number, z?: number, order?: string) => ThreeEulerLike;
    Box3: new () => ThreeBox3Like;
    Object3D: new () => ThreeObject3DLike;
    Scene: new () => ThreeSceneLike;
    OrthographicCamera: new (left: number, right: number, top: number, bottom: number, near: number, far: number) => ThreeOrthographicCameraLike;
    LineCurve: new (start?: ThreeVector2Like, end?: ThreeVector2Like) => ThreeCurve2Like;
    QuadraticBezierCurve: new (start?: ThreeVector2Like, control?: ThreeVector2Like, end?: ThreeVector2Like) => ThreeCurve2Like;
    CurvePath: new () => ThreeCurvePathLike;
    CubicBezierCurve3: new (start?: ThreeVector3Like, control1?: ThreeVector3Like, control2?: ThreeVector3Like, end?: ThreeVector3Like) => ThreeCurve3Like;
    Cylindrical: new (radius?: number, theta?: number, y?: number) => ThreeCylindricalLike;
    Spherical: new (radius?: number, phi?: number, theta?: number) => ThreeSphericalLike;
    Raycaster: new () => ThreeRaycasterLike;
    Geometry: new () => ThreeLegacyGeometryLike;
    Mesh: new (geometry: ThreeBufferGeometryLike, material: ThreeMaterialLike | ThreeMaterialLike[]) => ThreeMeshLike;
    MeshBasicMaterial: new (parameters: ThreeMeshBasicMaterialParameters) => ThreeMeshBasicMaterialLike;
    LineBasicMaterial: new (parameters: ThreeLineBasicMaterialParameters) => ThreeLineBasicMaterialLike;
    LineSegments: {
      new (geometry: ThreeLegacyGeometryLike, material: ThreeLineBasicMaterialLike): ThreeLineSegmentsLike<ThreeLegacyGeometryLike>;
      new (geometry: ThreeBufferGeometryLike, material: ThreeLineBasicMaterialLike): ThreeLineSegmentsLike<ThreeBufferGeometryLike>;
    };
    CircleGeometry: new (radius: number, segments: number) => ThreeCircleGeometryLike;
    PlaneGeometry: new (width: number, height: number) => ThreeBufferGeometryLike;
    PlaneBufferGeometry: new (
      width: number,
      height: number,
      widthSegments?: number,
      heightSegments?: number,
    ) => ThreeBufferGeometryLike;
    Line: new (geometry: ThreeCircleGeometryLike, material: unknown) => ThreeLineLike;
    Texture: new (image: HTMLCanvasElement) => ThreeTextureLike;
    DataTexture: new (data: Uint8Array, width: number, height: number, format: unknown) => ThreeDataTextureLike;
    CanvasTexture: new (canvas: HTMLCanvasElement) => ThreeTextureLike;
    MeshLambertMaterial: new (parameters: {
      color: number;
      depthTest: boolean;
      depthWrite: boolean;
      emissive: ThreeColorLike;
      opacity: number;
      side: unknown;
      transparent: boolean;
    }) => ThreeLambertMaterialLike;
    ShadowMaterial: new () => ThreeShadowMaterialLike;
    SpriteMaterial: new (parameters: { color: number; depthTest: boolean; depthWrite: boolean; map?: ThreeTextureLike; opacity?: number; transparent: boolean }) => ThreeMaterialLike;
    Sprite: new (material: ThreeMaterialLike) => ThreeSpriteLike;
    BufferAttribute: new (array: ThreeBufferArray, itemSize: number, normalized?: boolean) => ThreeBufferAttributeLike;
    BufferGeometry: new () => ThreeBufferGeometryLike;
    BoxBufferGeometry: new (width: number, height: number, depth: number) => ThreeBoxBufferGeometryLike;
    CylinderBufferGeometry: new (radiusTop: number, radiusBottom: number, height: number, radialSegments?: number) => ThreeBufferGeometryLike;
    ConeBufferGeometry: new (radius: number, height: number, radialSegments?: number) => ThreeBufferGeometryLike;
    SphereBufferGeometry: new (radius: number, widthSegments?: number, heightSegments?: number) => ThreeBufferGeometryLike;
    LightningStrike?: unknown;
    TrailRenderer?: unknown;
    FrontSide: unknown;
    NearestFilter: unknown;
    VertexColors: unknown;
    AlphaFormat: unknown;
    DoubleSide: unknown;
    CustomBlending: unknown;
    AddEquation: unknown;
    ReverseSubtractEquation: unknown;
    DstColorFactor: unknown;
    OneFactor: unknown;
    Math: {
      DEG2RAD: number;
      RAD2DEG: number;
      lerp(start: number, end: number, alpha: number): number;
      degToRad(degrees: number): number;
    };
  }

  interface FileExplorerEntryAttributes {
    canmodify?: boolean;
    [name: string]: unknown;
  }

  interface FileExplorerEntry {
    id: string;
    name: string;
    type: 'file' | 'folder';
    hash?: string;
    attrs?: FileExplorerEntryAttributes;
    size?: number;
  }

  interface FileExplorerFolder {
    GetPathIDs(): string[];
    SetEntries(entries: FileExplorerEntry[]): void;
  }

  interface FileExplorerProgressTracker {
    cancelcallback: (() => void) | null;
    faileditems: number;
    itemsdone: number;
    queueditems: number;
    queuesizeunknown: boolean;
    showbyterate: boolean;
    started: number;
    totalbytes: number;
    uploading: boolean | number;
  }

  interface FileExplorerUploadFileInfo {
    file: File;
    folder: FileExplorerFolder;
    fullPath: string;
  }

  type FileExplorerOperationResult = FileExplorerEntry | string | false | undefined;
  type FileExplorerOperationCallback = (result: FileExplorerOperationResult) => void;

  interface FileExplorerOptions {
    concurrentuploads?: number;
    initpath?: Array<[id: string, name: string, attributes?: FileExplorerEntryAttributes]>;
    ondelete?: (
      callback: (result: true | false | string | undefined) => void,
      folder: FileExplorerFolder,
      ids: string[],
      entries: FileExplorerEntry[],
      recycle: boolean,
    ) => void;
    oninitdownload?: (
      callback: (options: unknown) => void,
      folder: FileExplorerFolder,
      ids: string[],
      entries: FileExplorerEntry[],
    ) => void;
    oninitupload?: (
      callback: (result: boolean | string) => void,
      fileInfo: FileExplorerUploadFileInfo,
      queueStartedAt: number,
    ) => void;
    onnewfolder?: (callback: FileExplorerOperationCallback, folder: FileExplorerFolder) => void;
    onopenfile?: (folder: FileExplorerFolder, entry: FileExplorerEntry) => void;
    onrefresh?: (folder: FileExplorerFolder, isInitial: boolean) => void;
  }

  interface FileExplorerInstance {
    CreateProgressTracker(cancelCallback: () => void): FileExplorerProgressTracker & { cancelcallback: () => void };
    CreateProgressTracker(cancelCallback?: undefined): FileExplorerProgressTracker;
    Destroy(): void;
    GetDisplayFilesize(bytes: number): string;
    IsDestroyed(): boolean;
    OpenSelectedItems(): void;
    RefreshFolders(forceCurrentFolder?: boolean): void;
    RemoveProgressTracker(tracker: FileExplorerProgressTracker, finishMessage?: string): void;
    SetNamedStatusBarText(name: string, text: string, timeout?: number): void;
  }

  interface FileExplorerConstructor {
    new (parentElement: HTMLElement, options: FileExplorerOptions): FileExplorerInstance;
  }

  interface ToyContainerState {
    deviceType: 'phone' | 'tablet' | 'desktop' | 'unknown';
    viewport: { width: number; height: number };
    safeArea: { top: number; right: number; bottom: number; left: number };
    orientation: 'portrait' | 'landscape';
    immersive: boolean;
    changedFields: Array<'deviceType' | 'viewport' | 'safeArea' | 'orientation' | 'immersive'>;
  }

  interface ToyRankItem {
    rank: number;
    score: number;
    nickname: string;
    avatar: string;
  }

  interface ToySdk {
    isSupport(ability: string): Promise<boolean>;
    navigate(req: {
      type: 'video' | 'space' | 'search' | 'opus' | 'tribee' | 'toy';
      id: string;
      extra?: Record<string, string>;
    }): Promise<void>;
    saveImageToAlbum(req: {
      url?: string;
      base64Data?: string;
      hintMsg?: string;
    }): Promise<{ localPath: string }>;
    share(req: { path: string }): Promise<void>;
    getQrCode(req?: { path?: string; size?: number }): Promise<{ base64: string; url: string }>;
    closeBrowser(): Promise<void>;
    getUserProfile(): Promise<{ avatar: string; nickname: string; toyOpenId?: string }>;
    getAuthorProfile(): Promise<{
      status: string;
      data?: {
        mid?: number | string;
        nickname?: string;
        avatar?: string;
        follower?: number;
        archiveCount?: number;
        [key: string]: unknown;
      };
    }>;
    getAuthorVideos(req: {
      videos: Array<{ aid: number } | { bvid: string }>;
    }): Promise<{ status: string; items?: unknown[] }>;
    getAuthorRelation(): Promise<{
      status: string;
      data?: {
        isFollowing?: boolean;
        isAuthor?: boolean;
        isOldFan?: boolean;
        hasFanMedal?: boolean;
        isCharging?: boolean;
        [key: string]: unknown;
      };
    }>;
    getVideoUserActions(req: {
      aids?: number[];
      videos?: Array<{ aid: number } | { bvid: string }>;
    }): Promise<{ status: string; items?: unknown[] }>;
    setCloudStorage(items: Record<string, string>): Promise<void>;
    getCloudStorage(keys?: string[]): Promise<Record<string, string>>;
    removeCloudStorage(keys: string[]): Promise<void>;
    submitScore(req: { board?: number; score: number }): Promise<{ score: number }>;
    getRankList(req?: {
      board?: number;
      period?: 'all' | 'month' | 'week' | 'day';
      limit?: number;
    }): Promise<ToyRankItem[]>;
    getMyRank(req?: {
      board?: number;
      period?: 'all' | 'month' | 'week' | 'day';
    }): Promise<{ ranked: boolean; rank: number; score: number }>;
    requestCamera(options?: { facingMode?: 'user' | 'environment' }): Promise<MediaStream>;
    requestMicrophone(): Promise<MediaStream>;
    stopMedia(stream: MediaStream): Promise<void>;
    onContainerChange(listener: (state: ToyContainerState) => void): () => void;
    getContainerState(): Promise<ToyContainerState>;
    setContainerMode(req: {
      orientation?: 'portrait' | 'landscape' | 'auto';
      immersive?: boolean;
    }): Promise<void>;
    checkInputSafety(req: {
      text: string;
      scene?: string;
    }): Promise<{ passed: boolean; status: 'ok' | 'rejected' | 'unavailable' }>;
  }

  interface Window {
    toy?: ToySdk;
    CdApi?: ClientApi;
    werhd?: PlayerConsolePublicApi;
    werhdClient?: WerhdClientPublicApi;
    Octree?: unknown;
    SimplexNoise?: unknown;
    r?: Record<string, unknown>;
    THREE: ThreeGlobal;
    SPE: unknown;
    GrowingPacker: unknown;
    lzo1x: Lzo1xGlobal;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    define?: unknown;
    FFmpeg?: FfmpegGlobal;
    SevenZip?: SevenZipFactory;
    webkitAudioContext?: typeof AudioContext;
    __ra2webClientIncidentReporter?: ClientIncidentReporter;
    __ra2webP2pCdnStats?: P2pCdnStats;
    __ra2webPwaUpdate?: PwaUpdateController;
    __ra2webRuntimePerformance?: RuntimePerformanceControl;
    browserSupported?: boolean;
    __ra2webStartupDiagnostic?: { snapshot(): { assetVersion: string; [key: string]: unknown } };
    __ra2webRuntimeDiagnostic?: RuntimeDiagnosticControl;
    __ra2webStartupLoadCheck?: {
      mount(): void;
      ready(): void;
      fail(message: string, reason?: unknown, resourceUrl?: string, kind?: string): void;
      beginDownload?(): () => void;
      observe?(kind: string, reason?: unknown, resourceUrl?: string, attribution?: string): void;
      setPhase(message: string, description?: string, progress?: number): void;
      setProgress(progress: number): void;
    };
    __ra2webVirtualJoystickLite?: JoystickLite;
    __ra2webVirtualJoystickLiteMountActiveGame?: () => void;
    FileExplorer: FileExplorerConstructor;
  }

  interface Navigator {
    keyboard?: {
      lock(keys: string[]): Promise<void>;
      unlock(): void;
    };
  }

  var define: unknown;

}

declare module 'file-system-access/lib/adapters/cache';
declare module 'file-system-access/lib/adapters/indexeddb';
declare module 'file-system-access/lib/adapters/node.js';

declare module '*?worker&url' {
  const workerUrl: string;
  export default workerUrl;
}
