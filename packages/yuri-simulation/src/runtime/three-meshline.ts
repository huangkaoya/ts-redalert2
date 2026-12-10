type MeshLineArray = Float32Array | Uint16Array;

interface MeshLineVector3 {
  x: number;
  y: number;
  z: number;
}

interface MeshLineCopyable {
  copy(value: MeshLineCopyable): unknown;
}

interface MeshLineBufferAttribute {
  array: MeshLineArray;
  needsUpdate: boolean;
  copyArray?(source: MeshLineArray): void;
}

interface MeshLineBufferGeometry {
  addAttribute?(name: string, attribute: MeshLineBufferAttribute): void;
  setAttribute(name: string, attribute: MeshLineBufferAttribute): void;
  setIndex(attribute: MeshLineBufferAttribute): void;
}

interface MeshLineShaderMaterial {
  uniforms: Record<string, { value: unknown }>;
  type: string;
  setValues(parameters: MeshLineMaterialParameters): void;
}

interface MeshLineThreeRuntime {
  BufferGeometry: new () => MeshLineBufferGeometry;
  BufferAttribute: new (
    array: MeshLineArray,
    itemSize: number,
  ) => MeshLineBufferAttribute;
  Vector3: new (x?: number, y?: number, z?: number) => MeshLineVector3;
  Color: new (value?: number) => MeshLineCopyable;
  Vector2: new (x?: number, y?: number) => MeshLineCopyable;
  RawShaderMaterial: new (parameters: unknown) => MeshLineShaderMaterial;
}

export interface MeshLine {
  geometry: MeshLineBufferGeometry;
  positions: number[];
  previous: number[];
  next: number[];
  side: number[];
  width: number[];
  indices_array: number[];
  uvs: number[];
  counters: number[];
  attributes: MeshLineAttributes | undefined;
  widthCallback: ((value: number) => number) | undefined;
  setGeometry(
    input: MeshLineGeometryInput,
    widthCallback?: (value: number) => number,
  ): void;
  compareV3(left: number, right: number): boolean;
  copyV3(index: number): [number, number, number];
  process(): void;
  advance(position: MeshLineVector3): void;
}

interface MeshLineAttributes {
  position: MeshLineBufferAttribute;
  previous: MeshLineBufferAttribute;
  next: MeshLineBufferAttribute;
  side: MeshLineBufferAttribute;
  width: MeshLineBufferAttribute;
  uv: MeshLineBufferAttribute;
  index: MeshLineBufferAttribute;
  counters: MeshLineBufferAttribute;
}

interface LegacyGeometry {
  vertices: MeshLineVector3[];
}

interface BufferGeometryInput {
  getAttribute(name: "position"): { array: MeshLineArray };
}

type MeshLineGeometryInput =
  | LegacyGeometry
  | BufferGeometryInput
  | MeshLineVector3[]
  | Float32Array
  | number[];

export interface MeshLineMaterialParameters extends Record<string, unknown> {
  lineWidth?: number;
  map?: unknown;
  useMap?: number;
  alphaMap?: unknown;
  useAlphaMap?: number;
  color?: MeshLineCopyable;
  opacity?: number;
  resolution?: MeshLineCopyable;
  sizeAttenuation?: number;
  near?: number;
  far?: number;
  dashArray?: number;
  dashOffset?: number;
  dashRatio?: number;
  useDash?: number;
  visibility?: number;
  alphaTest?: number;
  repeat?: MeshLineCopyable;
}

const globals = globalThis as typeof globalThis & {
  THREE?: MeshLineThreeRuntime;
};
const THREE = globals.THREE;

if (!THREE) {
  throw new Error("MeshLine requires global THREE.");
}
const three = THREE;

function isLegacyGeometry(input: unknown): input is LegacyGeometry {
  return (
    !!input &&
    typeof input === "object" &&
    Array.isArray((input as { vertices?: unknown }).vertices)
  );
}

function isBufferGeometry(input: unknown): input is BufferGeometryInput {
  return (
    !!input &&
    typeof input === "object" &&
    typeof (input as { getAttribute?: unknown }).getAttribute === "function"
  );
}

function isVector3List(
  input: MeshLineGeometryInput,
): input is MeshLineVector3[] {
  return (
    Array.isArray(input) &&
    input.length > 0 &&
    input[0] instanceof three.Vector3
  );
}

function addAttribute(
  geometry: MeshLineBufferGeometry,
  name: string,
  attribute: MeshLineBufferAttribute,
): void {
  if (typeof geometry.addAttribute === "function") {
    geometry.addAttribute(name, attribute);
  } else {
    geometry.setAttribute(name, attribute);
  }
}

function copyArray(
  target: MeshLineBufferAttribute,
  source: MeshLineArray,
): void {
  if (typeof target.copyArray === "function") {
    target.copyArray(source);
  } else {
    target.array.set(source);
  }
  target.needsUpdate = true;
}

export function MeshLine(this: MeshLine): void {
  this.geometry = new three.BufferGeometry();
  this.positions = [];
  this.previous = [];
  this.next = [];
  this.side = [];
  this.width = [];
  this.indices_array = [];
  this.uvs = [];
  this.counters = [];
  this.attributes = undefined;
  this.widthCallback = undefined;
}

MeshLine.prototype.setGeometry = function setGeometry(
  this: MeshLine,
  input: MeshLineGeometryInput,
  widthCallback?: (value: number) => number,
): void {
  this.widthCallback = widthCallback;
  this.positions = [];
  this.counters = [];

  if (isLegacyGeometry(input)) {
    for (let index = 0; index < input.vertices.length; index += 1) {
      const point = input.vertices[index];
      const counter = index / input.vertices.length;
      this.positions.push(point.x, point.y, point.z);
      this.positions.push(point.x, point.y, point.z);
      this.counters.push(counter, counter);
    }
  } else if (isBufferGeometry(input)) {
    this.setGeometry(
      input.getAttribute("position").array as Float32Array,
      widthCallback,
    );
    return;
  } else if (input instanceof Float32Array || Array.isArray(input)) {
    if (isVector3List(input)) {
      for (let index = 0; index < input.length; index += 1) {
        const point = input[index];
        const counter = index / input.length;
        this.positions.push(point.x, point.y, point.z);
        this.positions.push(point.x, point.y, point.z);
        this.counters.push(counter, counter);
      }
    } else {
      for (let index = 0; index < input.length; index += 3) {
        const counter = index / input.length;
        this.positions.push(input[index], input[index + 1], input[index + 2]);
        this.positions.push(input[index], input[index + 1], input[index + 2]);
        this.counters.push(counter, counter);
      }
    }
  } else {
    throw new Error("Unsupported MeshLine geometry input.");
  }

  this.process();
};

MeshLine.prototype.compareV3 = function compareV3(
  this: MeshLine,
  a: number,
  b: number,
): boolean {
  const aa = a * 6;
  const bb = b * 6;
  return (
    this.positions[aa] === this.positions[bb] &&
    this.positions[aa + 1] === this.positions[bb + 1] &&
    this.positions[aa + 2] === this.positions[bb + 2]
  );
};

MeshLine.prototype.copyV3 = function copyV3(
  this: MeshLine,
  index: number,
): [number, number, number] {
  const offset = index * 6;
  return [
    this.positions[offset],
    this.positions[offset + 1],
    this.positions[offset + 2],
  ];
};

MeshLine.prototype.process = function process(this: MeshLine): void {
  const pointCount = this.positions.length / 6;
  this.previous = [];
  this.next = [];
  this.side = [];
  this.width = [];
  this.indices_array = [];
  this.uvs = [];

  if (pointCount === 0) {
    return;
  }

  let vector =
    this.compareV3(0, pointCount - 1) && pointCount > 1
      ? this.copyV3(pointCount - 2)
      : this.copyV3(0);
  this.previous.push(vector[0]!, vector[1]!, vector[2]!);
  this.previous.push(vector[0]!, vector[1]!, vector[2]!);

  for (let index = 0; index < pointCount; index += 1) {
    this.side.push(1, -1);

    const width = this.widthCallback
      ? this.widthCallback(index / (pointCount - 1))
      : 1;
    this.width.push(width, width);

    this.uvs.push(index / (pointCount - 1), 0);
    this.uvs.push(index / (pointCount - 1), 1);

    if (index < pointCount - 1) {
      vector = this.copyV3(index);
      this.previous.push(vector[0]!, vector[1]!, vector[2]!);
      this.previous.push(vector[0]!, vector[1]!, vector[2]!);

      const vertexIndex = index * 2;
      this.indices_array.push(vertexIndex, vertexIndex + 1, vertexIndex + 2);
      this.indices_array.push(
        vertexIndex + 2,
        vertexIndex + 1,
        vertexIndex + 3,
      );
    }

    if (index > 0) {
      vector = this.copyV3(index);
      this.next.push(vector[0]!, vector[1]!, vector[2]!);
      this.next.push(vector[0]!, vector[1]!, vector[2]!);
    }
  }

  vector =
    this.compareV3(pointCount - 1, 0) && pointCount > 1
      ? this.copyV3(1)
      : this.copyV3(pointCount - 1);
  this.next.push(vector[0]!, vector[1]!, vector[2]!);
  this.next.push(vector[0]!, vector[1]!, vector[2]!);

  const nextAttributes = {
    position: new THREE.BufferAttribute(new Float32Array(this.positions), 3),
    previous: new THREE.BufferAttribute(new Float32Array(this.previous), 3),
    next: new THREE.BufferAttribute(new Float32Array(this.next), 3),
    side: new THREE.BufferAttribute(new Float32Array(this.side), 1),
    width: new THREE.BufferAttribute(new Float32Array(this.width), 1),
    uv: new THREE.BufferAttribute(new Float32Array(this.uvs), 2),
    index: new THREE.BufferAttribute(new Uint16Array(this.indices_array), 1),
    counters: new THREE.BufferAttribute(new Float32Array(this.counters), 1),
  };

  if (
    this.attributes &&
    this.attributes.position.array.length ===
      nextAttributes.position.array.length &&
    this.attributes.index.array.length === nextAttributes.index.array.length
  ) {
    copyArray(this.attributes.position, nextAttributes.position.array);
    copyArray(this.attributes.previous, nextAttributes.previous.array);
    copyArray(this.attributes.next, nextAttributes.next.array);
    copyArray(this.attributes.side, nextAttributes.side.array);
    copyArray(this.attributes.width, nextAttributes.width.array);
    copyArray(this.attributes.uv, nextAttributes.uv.array);
    copyArray(this.attributes.index, nextAttributes.index.array);
    copyArray(this.attributes.counters, nextAttributes.counters.array);
  } else {
    this.attributes = nextAttributes;
  }

  addAttribute(this.geometry, "position", this.attributes.position);
  addAttribute(this.geometry, "previous", this.attributes.previous);
  addAttribute(this.geometry, "next", this.attributes.next);
  addAttribute(this.geometry, "side", this.attributes.side);
  addAttribute(this.geometry, "width", this.attributes.width);
  addAttribute(this.geometry, "uv", this.attributes.uv);
  addAttribute(this.geometry, "counters", this.attributes.counters);
  this.geometry.setIndex(this.attributes.index);
};

MeshLine.prototype.advance = function advance(
  this: MeshLine,
  position: MeshLineVector3,
): void {
  const attributes = this.attributes!;
  const positions = attributes.position.array;
  const previous = attributes.previous.array;
  const next = attributes.next.array;
  const length = positions.length;

  previous.set(positions);
  positions.copyWithin(0, 6);
  positions[length - 6] = position.x;
  positions[length - 5] = position.y;
  positions[length - 4] = position.z;
  positions[length - 3] = position.x;
  positions[length - 2] = position.y;
  positions[length - 1] = position.z;
  next.set(positions.subarray(6), 0);
  next[length - 6] = position.x;
  next[length - 5] = position.y;
  next[length - 4] = position.z;
  next[length - 3] = position.x;
  next[length - 2] = position.y;
  next[length - 1] = position.z;

  attributes.position.needsUpdate = true;
  attributes.previous.needsUpdate = true;
  attributes.next.needsUpdate = true;
};

const vertexShader = [
  "precision highp float;",
  "",
  "attribute vec3 position;",
  "attribute vec3 previous;",
  "attribute vec3 next;",
  "attribute float side;",
  "attribute float width;",
  "attribute vec2 uv;",
  "attribute float counters;",
  "",
  "uniform mat4 projectionMatrix;",
  "uniform mat4 modelViewMatrix;",
  "uniform vec2 resolution;",
  "uniform float lineWidth;",
  "uniform vec3 color;",
  "uniform float opacity;",
  "uniform float near;",
  "uniform float far;",
  "uniform float sizeAttenuation;",
  "",
  "varying vec2 vUV;",
  "varying vec4 vColor;",
  "varying float vCounters;",
  "",
  "vec2 fix( vec4 i, float aspect ) {",
  "  vec2 res = i.xy / i.w;",
  "  res.x *= aspect;",
  "  vCounters = counters;",
  "  return res;",
  "}",
  "",
  "void main() {",
  "  float aspect = resolution.x / resolution.y;",
  "  float pixelWidthRatio = 1. / (resolution.x * projectionMatrix[0][0]);",
  "",
  "  vColor = vec4( color, opacity );",
  "  vUV = uv;",
  "",
  "  mat4 m = projectionMatrix * modelViewMatrix;",
  "  vec4 finalPosition = m * vec4( position, 1.0 );",
  "  vec4 prevPos = m * vec4( previous, 1.0 );",
  "  vec4 nextPos = m * vec4( next, 1.0 );",
  "",
  "  vec2 currentP = fix( finalPosition, aspect );",
  "  vec2 prevP = fix( prevPos, aspect );",
  "  vec2 nextP = fix( nextPos, aspect );",
  "",
  "  float pixelWidth = finalPosition.w * pixelWidthRatio;",
  "  float w = 1.8 * pixelWidth * lineWidth * width;",
  "",
  "  if( sizeAttenuation == 1. ) {",
  "    w = 1.8 * lineWidth * width;",
  "  }",
  "",
  "  vec2 dir;",
  "  if( nextP == currentP ) dir = normalize( currentP - prevP );",
  "  else if( prevP == currentP ) dir = normalize( nextP - currentP );",
  "  else {",
  "    vec2 dir1 = normalize( currentP - prevP );",
  "    vec2 dir2 = normalize( nextP - currentP );",
  "    dir = normalize( dir1 + dir2 );",
  "  }",
  "",
  "  vec2 normal = vec2( -dir.y, dir.x );",
  "  normal.x /= aspect;",
  "  normal *= .5 * w;",
  "",
  "  vec4 offset = vec4( normal * side, 0.0, 1.0 );",
  "  finalPosition.xy += offset.xy;",
  "",
  "  gl_Position = finalPosition;",
  "}",
].join("\n");

const fragmentShader = [
  "#extension GL_OES_standard_derivatives : enable",
  "precision mediump float;",
  "",
  "uniform sampler2D map;",
  "uniform sampler2D alphaMap;",
  "uniform float useMap;",
  "uniform float useAlphaMap;",
  "uniform float useDash;",
  "uniform float dashArray;",
  "uniform float dashOffset;",
  "uniform float dashRatio;",
  "uniform float visibility;",
  "uniform float alphaTest;",
  "uniform vec2 repeat;",
  "",
  "varying vec2 vUV;",
  "varying vec4 vColor;",
  "varying float vCounters;",
  "",
  "void main() {",
  "  vec4 c = vColor;",
  "  if( useMap == 1. ) c *= texture2D( map, vUV * repeat );",
  "  if( useAlphaMap == 1. ) c.a *= texture2D( alphaMap, vUV * repeat ).a;",
  "  if( c.a < alphaTest ) discard;",
  "  if( useDash == 1. ){",
  "    c.a *= ceil(mod(vCounters + dashOffset, dashArray) - (dashArray * dashRatio));",
  "  }",
  "  gl_FragColor = c;",
  "  gl_FragColor.a *= step(vCounters, visibility);",
  "}",
].join("\n");

function defineUniformProperty(
  material: MeshLineShaderMaterial,
  property: string,
  uniformName = property,
  copy = false,
  afterSet?: (this: MeshLineShaderMaterial, value: unknown) => void,
): void {
  Object.defineProperty(material, property, {
    enumerable: true,
    get() {
      return this.uniforms[uniformName].value;
    },
    set(value) {
      if (copy) {
        (this.uniforms[uniformName]!.value as MeshLineCopyable).copy(
          value as MeshLineCopyable,
        );
      } else {
        this.uniforms[uniformName].value = value;
      }
      afterSet?.call(this, value);
    },
  });
}

export function MeshLineMaterial(
  parameters: MeshLineMaterialParameters = {},
): MeshLineShaderMaterial {
  const materialParameters: Record<string, unknown> = {
    uniforms: {
      lineWidth: { value: parameters.lineWidth ?? 1 },
      map: { value: parameters.map ?? null },
      useMap: { value: parameters.useMap ?? (parameters.map ? 1 : 0) },
      alphaMap: { value: parameters.alphaMap ?? null },
      useAlphaMap: {
        value: parameters.useAlphaMap ?? (parameters.alphaMap ? 1 : 0),
      },
      color: { value: parameters.color ?? new three.Color(0xffffff) },
      opacity: { value: parameters.opacity ?? 1 },
      resolution: { value: parameters.resolution ?? new three.Vector2(1, 1) },
      sizeAttenuation: { value: parameters.sizeAttenuation ?? 1 },
      near: { value: parameters.near ?? 1 },
      far: { value: parameters.far ?? 1 },
      dashArray: { value: parameters.dashArray ?? 0 },
      dashOffset: { value: parameters.dashOffset ?? 0 },
      dashRatio: { value: parameters.dashRatio ?? 0.5 },
      useDash: { value: parameters.useDash ?? (parameters.dashArray ? 1 : 0) },
      visibility: { value: parameters.visibility ?? 1 },
      alphaTest: { value: parameters.alphaTest ?? 0 },
      repeat: { value: parameters.repeat ?? new three.Vector2(1, 1) },
    },
    vertexShader,
    fragmentShader,
  };

  for (const key of ["transparent", "depthTest", "depthWrite", "blending"]) {
    if (parameters[key] !== undefined) {
      materialParameters[key] = parameters[key];
    }
  }

  const material = new three.RawShaderMaterial(materialParameters);

  material.type = "MeshLineMaterial";
  defineUniformProperty(material, "lineWidth");
  defineUniformProperty(material, "map");
  defineUniformProperty(material, "useMap");
  defineUniformProperty(material, "alphaMap");
  defineUniformProperty(material, "useAlphaMap");
  defineUniformProperty(material, "color");
  defineUniformProperty(material, "opacity");
  defineUniformProperty(material, "resolution", "resolution", true);
  defineUniformProperty(material, "sizeAttenuation");
  defineUniformProperty(material, "near");
  defineUniformProperty(material, "far");
  defineUniformProperty(
    material,
    "dashArray",
    "dashArray",
    false,
    function updateUseDash(value: unknown) {
      this.uniforms.useDash.value = value !== 0 ? 1 : 0;
    },
  );
  defineUniformProperty(material, "dashOffset");
  defineUniformProperty(material, "dashRatio");
  defineUniformProperty(material, "useDash");
  defineUniformProperty(material, "visibility");
  defineUniformProperty(material, "alphaTest");
  defineUniformProperty(material, "repeat", "repeat", true);

  material.setValues(parameters);
  return material;
}
