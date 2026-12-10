export class WolError extends Error {
  code: WolError.Code;
  reason?: string;

  constructor(message: string, code: WolError.Code, reason?: string) {
    super(message);
    this.code = code;
    this.reason = reason;
  }
}

export namespace WolError {
  export enum Code {
    OutdatedClient = 0,
    BadLogin = 1,
    BadChannelPass = 2,
    GameHasClosed = 3,
    ChannelFull = 4,
    BannedFromChannel = 5,
    BannedFromServer = 6,
    NoSuchChannel = 7,
    ServerFull = 8,
    RoomSessionConflict = 9,
  }
}
