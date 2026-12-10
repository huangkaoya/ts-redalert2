let __export_FlhCoords: typeof i;
class i {
  forward: number;
  lateral: number;
  vertical: number;

  constructor(values?: ArrayLike<number>) {
    ((this.forward = 0), (this.lateral = 0), (this.vertical = 0), values && 3 === values.length && this.fromArray(values));
  }

  fromArray(values: ArrayLike<number>): this {
    return ((this.forward = values[0]), (this.lateral = values[1]), (this.vertical = values[2]), this);
  }

  clone(): i {
    return new i([this.forward, this.lateral, this.vertical]);
  }
}
__export_FlhCoords = i;
export { __export_FlhCoords as FlhCoords };
