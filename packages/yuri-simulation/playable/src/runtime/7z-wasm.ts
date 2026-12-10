import type { SevenZipModule, SevenZipModuleOptions } from '7z-wasm';
import sevenZipFactory from '7z-wasm';
import { jsAssetUrl, runtimeAsset } from './assetUrl';

function shouldUsePublishedWasm(): boolean {
  return typeof document !== 'undefined' || 'WorkerGlobalScope' in globalThis;
}

export default async function createSevenZip(
  options?: Partial<SevenZipModuleOptions>,
): Promise<SevenZipModule> {
  if (!shouldUsePublishedWasm()) {
    return sevenZipFactory(options);
  }
  const asset = runtimeAsset('7zz.wasm');
  let wasmBinary = options?.wasmBinary;
  if (asset && !wasmBinary) {
    const url = jsAssetUrl('7zz.wasm');
    const response = await fetch(url, { integrity: asset.integrity });
    if (!response.ok) throw new Error(`Unable to load 7z WASM: HTTP ${response.status} ${url}`);
    wasmBinary = await response.arrayBuffer();
  }
  return sevenZipFactory({
    ...options,
    ...(wasmBinary ? { wasmBinary } : {}),
    locateFile: (fileName: string) => jsAssetUrl(fileName.endsWith('.wasm') ? '7zz.wasm' : fileName),
  });
}
