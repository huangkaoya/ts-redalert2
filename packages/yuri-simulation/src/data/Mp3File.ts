export class Mp3File {
  constructor(
    private readonly file: File,
    private readonly mediaType = file.type || 'audio/mp3',
  ) {}

  asFile(): File {
    return new File([this.file], this.file.name, {
      type: this.mediaType,
    });
  }
}
