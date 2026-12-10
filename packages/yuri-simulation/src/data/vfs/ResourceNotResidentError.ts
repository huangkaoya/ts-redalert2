export class ResourceNotResidentError extends Error {
  constructor(readonly fileName: string, readonly archiveName: string) {
    super(`Resource "${fileName}" in "${archiveName}" is not resident; acquire an asynchronous lease before synchronous access`);
    this.name = 'ResourceNotResidentError';
  }
}
