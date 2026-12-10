export class Variable {
  constructor(
    public name: string,
    public value: boolean,
  ) {}

  clone(): Variable {
    return new Variable(this.name, this.value);
  }
}
