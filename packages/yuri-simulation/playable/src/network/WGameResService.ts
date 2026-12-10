import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import * as Base64Module from '../util/Base64';
import * as stringUtil from '../util/string';
import type { WolConfigLike, WolServiceLike } from './WolServiceTypes';
import { HttpRequest } from './HttpRequest';

const Base64: {
  encode(value: string): string;
} = Base64Module.Base64;
const uint8ArrayToBase64String: (value: Uint8Array) => string = stringUtil.uint8ArrayToBase64String;

export class WGameResService {
  private url?: string;

  constructor(
    private wolService: WolServiceLike,
    private wolConfig: WolConfigLike,
  ) {}

  setUrl(url: string | undefined): void {
    this.url = url;
  }

  getUrl(): string | undefined {
    return this.url;
  }

  async sendGameResPacket(packet: Uint8Array, cancelToken?: CancellationToken): Promise<void> {
    if (!this.url) throw new Error('No WGameRes URL is set');

    const clientSku = this.wolConfig.getClientSku();
    const credentials = this.wolService.getCredentials();
    if (!credentials) throw new Error('Missing WOL credentials');

    await new HttpRequest().fetchRaw(this.url + '/' + clientSku, cancelToken, {
      method: 'POST',
      body: uint8ArrayToBase64String(packet),
      headers: {
        authorization: Base64.encode(
          JSON.stringify({
            nick: credentials.user,
            pass: credentials.pass,
          }),
        ),
      },
    });
  }
}
