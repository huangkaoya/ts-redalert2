declare module 'three' {
  export class Color {
    r: number;
    g: number;
    b: number;

    constructor(r?: number, g?: number, b?: number);
  }

  export class Vector3 {
    x: number;
    y: number;
    z: number;

    constructor(x?: number, y?: number, z?: number);
    fromArray(values: ArrayLike<number>, offset?: number): this;
    toArray(): number[];
  }

  export class Matrix4 {
    elements: number[];

    constructor();
    fromArray(values: ArrayLike<number>, offset?: number): this;
    toArray(): number[];
    transpose(): this;
    clone(): Matrix4;
  }

  export class Mesh {
    constructor(geometry: unknown, material: unknown);
  }
}
