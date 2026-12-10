export class ChecksumError extends Error {
  readonly file: string;

  constructor(message: string, file: string) {
    super(message);
    this.file = file;
  }
}
