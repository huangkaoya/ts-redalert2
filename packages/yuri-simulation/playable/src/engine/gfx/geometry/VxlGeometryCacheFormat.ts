/** Structural validation only: never allocates geometry or copies array payloads. */
export class GeometryCacheFormatError extends RangeError {
  readonly code = 'geometry-cache-format';

  constructor(
    readonly reason: string,
    readonly byteOffset: number,
    readonly requestedWidth: number,
    readonly availableBytes: number,
  ) {
    super(`Invalid geometry cache: ${reason} at byte ${byteOffset}`);
    this.name = 'GeometryCacheFormatError';
  }
}

/** Matches BufferGeometrySerializer's existing little-endian byte grammar. */
export function validateSerializedVxlGeometry(input: ArrayBuffer | ArrayBufferView): void {
  const view = input instanceof ArrayBuffer
    ? new DataView(input)
    : ArrayBuffer.isView(input)
      ? new DataView(input.buffer, input.byteOffset, input.byteLength)
      : undefined;
  if (!view) throw new TypeError('Geometry cache validation requires a logical byte view');
  let position = 0;
  const fail = (reason: string, width = 0): never => {
    throw new GeometryCacheFormatError(reason, position, width, view.byteLength - position);
  };
  const requireBytes = (width: number): void => {
    if (!Number.isSafeInteger(width) || width < 0 || width > view.byteLength - position)
      fail('truncated payload', width);
  };
  const byte = (): number => { requireBytes(1); return view.getUint8(position++); };
  const flag = (): number => {
    const value = byte();
    if (value > 1) fail('invalid boolean');
    return value;
  };
  const typedArray = (): number => {
    requireBytes(5);
    const length = view.getUint32(position, true);
    const type = view.getUint8(position + 4);
    position += 5;
    if (type > 2) fail('unsupported array type');
    const bytes = length * (type === 2 ? 2 : 4);
    requireBytes(bytes);
    position += bytes;
    return length;
  };
  const names = new Set<string>();
  const attributes = byte();
  for (let index = 0; index < attributes; index++) {
    requireBytes(22);
    let name = '';
    for (let i = 0; i < 20; i++) {
      const value = view.getUint8(position + i);
      if (value === 0) break;
      name += String.fromCharCode(value);
    }
    if (!name || names.has(name)) fail('empty or duplicate attribute name');
    names.add(name);
    position += 20;
    const itemSize = byte();
    if (!itemSize) fail('zero attribute item size');
    flag();
    if (typedArray() % itemSize) fail('attribute length is not divisible by item size');
  }
  if (flag()) typedArray();
  if (position !== view.byteLength) fail('trailing bytes');
}
