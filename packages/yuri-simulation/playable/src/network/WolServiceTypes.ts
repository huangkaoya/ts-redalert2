export interface WolCredentials {
  pass: string;
  user: string;
}

export interface WolConfigLike {
  getClientSku(): number;
}

export interface WolServiceLike {
  getCredentials(): WolCredentials | undefined;
}
