export class Base64 {
  static encode(value: string): string {
    return globalThis.btoa !== undefined ? globalThis.btoa(value) : Buffer.from(value, 'binary').toString('base64');
  }

  static decode(value: string): string {
    return globalThis.atob !== undefined ? globalThis.atob(value) : Buffer.from(value, 'base64').toString('binary');
  }

  static isBase64(value: string): boolean {
    return !!value.match(/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{2}==)?$/);
  }
}
