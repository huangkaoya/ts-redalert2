export class ArchiveDownloadError extends Error {
  readonly url: string;

  constructor(url: string, message?: string, options?: ErrorOptions) {
    super(message, options);
    this.url = url;
  }
}
