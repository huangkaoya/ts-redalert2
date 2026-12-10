import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { sleep } from '@puzzl/core/lib/async/sleep';
import * as Base64Module from '../util/Base64';
import { DownloadError, HttpRequest, type HttpRequestOptions } from './HttpRequest';
import type { WolServiceLike } from './WolServiceTypes';

const Base64: {
  encode(value: string): string;
} = Base64Module.Base64;

export class MapTransferService {
  private url?: string;

  constructor(private wolService: WolServiceLike) {}

  setUrl(url: string | undefined): void {
    this.url = url;
  }

  getUrl(): string | undefined {
    return this.url;
  }

  async putMap(mapData: Uint8Array, mapId: string, cancelToken?: CancellationToken): Promise<void> {
    if (!this.url) throw new Error('No MapTransfer URL is set');
    const authorization = this.makeAuthorizationHeader();
    let lastError: unknown;
    let retries = 3;

    while (retries--) {
      try {
        console.log('Uploading map...', retries + ' retries left');
        cancelToken?.throwIfCancelled();
        const body = mapData.buffer.slice(mapData.byteOffset, mapData.byteOffset + mapData.byteLength) as ArrayBuffer;
        await new HttpRequest().fetchRaw(this.url + '/' + mapId, cancelToken, {
          method: 'PUT',
          body,
          headers: {
            authorization,
            'Content-Type': 'application/octet-stream',
          },
        });
        console.log(`Map upload finished. (size=${mapData.byteLength})`);
        return;
      } catch (e) {
        if (!(e instanceof DownloadError) || (e.statusCode && e.statusCode >= 400 && e.statusCode <= 499)) throw e;
        lastError = e;
        await sleep(1000, cancelToken);
      }
    }

    throw lastError;
  }

  async getMap(mapId: string, cancelToken?: CancellationToken, onDownloadStateChange?: HttpRequestOptions['onDownloadStateChange']): Promise<Uint8Array> {
    if (!this.url) throw new Error('No MapTransfer URL is set');
    const authorization = this.makeAuthorizationHeader();
    let lastError: unknown;
    let retries = 6;

    while (retries--) {
      try {
        console.log('Transferring map...', retries + ' retries left');
        cancelToken?.throwIfCancelled();
        const mapData = await new HttpRequest().fetchBinary(this.url + '/' + mapId, cancelToken, {
          onDownloadStateChange,
          headers: {
            authorization,
          },
        });
        console.log(`Map download finished. (size=${mapData.byteLength})`);
        return mapData;
      } catch (e) {
        if (!(e instanceof DownloadError && e.statusCode === 404)) throw e;
        lastError = e;
        await sleep(3000, cancelToken);
      }
    }

    throw lastError;
  }

  makeAuthorizationHeader(): string {
    const credentials = this.wolService.getCredentials();
    if (!credentials) throw new Error('Missing WOL credentials');
    return Base64.encode(
      JSON.stringify({
        nick: credentials.user,
        pass: credentials.pass,
      }),
    );
  }
}
