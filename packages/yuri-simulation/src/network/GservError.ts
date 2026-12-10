export class GservError extends Error {
  code: GservError.Code;

  constructor(message: string, code: GservError.Code = GservError.Code.Unknown) {
    super(message);
    this.name = 'GservError';
    this.code = code;
  }
}

export namespace GservError {
  export enum Code {
    Unknown = 0,
    OutdatedClient = 1,
    BadLogin = 2,
    TooManyLoginAttempts = 3,
    AlreadyLoggedIn = 4,
    InstanceNonExistent = 5,
    InstanceAlreadyExists = 6,
    InstanceNotAllowed = 7,
    InstanceAlreadyStarted = 8,
    InstanceVersMismatch = 9,
    CreatedTooManyInstances = 10,
  }
}
