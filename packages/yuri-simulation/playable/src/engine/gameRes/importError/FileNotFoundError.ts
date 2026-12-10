export class FileNotFoundError extends Error {
  readonly file: string;

  constructor(file: string) {
    super(`File "${file}" not found.`);
    this.file = file;
  }
}
