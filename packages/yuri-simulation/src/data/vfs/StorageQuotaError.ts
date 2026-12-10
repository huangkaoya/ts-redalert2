export class StorageQuotaError extends Error {
  override name = 'StorageQuotaError';

  constructor(options?: ErrorOptions) {
    super('Storage quota exceeded', options);
  }
}
