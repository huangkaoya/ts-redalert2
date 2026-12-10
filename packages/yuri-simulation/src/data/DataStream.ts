type Endianness = boolean | number;
type NumericTypedArray =
  | Int8Array
  | Uint8Array
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array
  | Float32Array
  | Float64Array;

export class DataStream {
  static readonly BIG_ENDIAN = false;
  static readonly LITTLE_ENDIAN = true;
  static readonly endianness = 0 < new Int8Array(new Int16Array([1]).buffer)[0];

  endianness: Endianness;
  position = 0;
  private _dynamicSize = true;
  private _byteLength = 0;
  private _byteOffset: number;
  private _buffer!: ArrayBuffer;
  private _dataView!: DataView;

  constructor(data?: number | ArrayBuffer | ArrayBufferView, byteOffset?: number, endianness: Endianness = DataStream.LITTLE_ENDIAN) {
    this.endianness = endianness;
    this._byteOffset = byteOffset || 0;
    if (data instanceof ArrayBuffer) {
      this.buffer = data;
    } else if (typeof data === 'object' && data !== null) {
      this.dataView = data;
      if (byteOffset) {
        this._byteOffset += byteOffset;
        this._dataView = new DataView(this._buffer, this._byteOffset);
      }
    } else {
      this.buffer = new ArrayBuffer(typeof data === 'number' ? data : 0);
    }
  }

  get dynamicSize(): boolean {
    return this._dynamicSize;
  }

  set dynamicSize(value: boolean) {
    if (!value) {
      this._trimAlloc();
    }
    this._dynamicSize = value;
  }

  get byteLength(): number {
    return this._byteLength - this._byteOffset;
  }

  get buffer(): ArrayBuffer {
    this._trimAlloc();
    return this._buffer;
  }

  set buffer(value: ArrayBuffer) {
    this._buffer = value;
    this._dataView = new DataView(this._buffer, this._byteOffset);
    this._byteLength = this._buffer.byteLength;
  }

  get byteOffset(): number {
    return this._byteOffset;
  }

  set byteOffset(value: number) {
    this._byteOffset = value;
    this._dataView = new DataView(this._buffer, this._byteOffset);
    this._byteLength = this._buffer.byteLength;
  }

  get dataView(): DataView {
    return this._dataView;
  }

  set dataView(value: ArrayBufferView) {
    this._byteOffset = value.byteOffset;
    this._buffer = value.buffer as ArrayBuffer;
    this._dataView = new DataView(this._buffer, this._byteOffset);
    this._byteLength = this._byteOffset + value.byteLength;
  }

  bigEndian(): this {
    this.endianness = DataStream.BIG_ENDIAN;
    return this;
  }

  _realloc(byteCount: number): void {
    if (!this._dynamicSize) {
      return;
    }
    const requiredLength = this._byteOffset + this.position + byteCount;
    let capacity = this._buffer.byteLength;
    if (requiredLength <= capacity) {
      if (requiredLength > this._byteLength) {
        this._byteLength = requiredLength;
      }
    } else {
      if (capacity < 1) {
        capacity = 1;
      }
      while (requiredLength > capacity) {
        capacity *= 2;
      }
      const resized = new ArrayBuffer(capacity);
      const sourceBytes = new Uint8Array(this._buffer);
      const resizedBytes = new Uint8Array(resized, 0, sourceBytes.length);
      resizedBytes.set(sourceBytes);
      this.buffer = resized;
      this._byteLength = requiredLength;
    }
  }

  _trimAlloc(): void {
    if (this._byteLength !== this._buffer.byteLength) {
      const trimmed = new ArrayBuffer(this._byteLength);
      const trimmedBytes = new Uint8Array(trimmed);
      const sourceBytes = new Uint8Array(this._buffer, 0, trimmedBytes.length);
      trimmedBytes.set(sourceBytes);
      this.buffer = trimmed;
    }
  }

  seek(position: number): void {
    const clamped = Math.max(0, Math.min(this.byteLength, position));
    this.position = isNaN(clamped) || !isFinite(clamped) ? 0 : clamped;
  }

  isEof(): boolean {
    return this.position >= this.byteLength;
  }

  mapInt32Array(length: number, endianness?: Endianness): Int32Array {
    this._realloc(4 * length);
    const value = new Int32Array(this._buffer, this.byteOffset + this.position, length);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += 4 * length;
    return value;
  }

  mapInt16Array(length: number, endianness?: Endianness): Int16Array {
    this._realloc(2 * length);
    const value = new Int16Array(this._buffer, this.byteOffset + this.position, length);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += 2 * length;
    return value;
  }

  mapInt8Array(length: number): Int8Array {
    this._realloc(length);
    const value = new Int8Array(this._buffer, this.byteOffset + this.position, length);
    this.position += length;
    return value;
  }

  mapUint32Array(length: number, endianness?: Endianness): Uint32Array {
    this._realloc(4 * length);
    const value = new Uint32Array(this._buffer, this.byteOffset + this.position, length);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += 4 * length;
    return value;
  }

  mapUint16Array(length: number, endianness?: Endianness): Uint16Array {
    this._realloc(2 * length);
    const value = new Uint16Array(this._buffer, this.byteOffset + this.position, length);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += 2 * length;
    return value;
  }

  mapUint8Array(length: number): Uint8Array {
    this._realloc(length);
    const value = new Uint8Array(this._buffer, this.byteOffset + this.position, length);
    this.position += length;
    return value;
  }

  mapFloat64Array(length: number, endianness?: Endianness): Float64Array {
    this._realloc(8 * length);
    const value = new Float64Array(this._buffer, this.byteOffset + this.position, length);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += 8 * length;
    return value;
  }

  mapFloat32Array(length: number, endianness?: Endianness): Float32Array {
    this._realloc(4 * length);
    const value = new Float32Array(this._buffer, this.byteOffset + this.position, length);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += 4 * length;
    return value;
  }

  readInt32Array(length = this.byteLength - this.position / 4, endianness?: Endianness): Int32Array {
    const value = new Int32Array(length);
    DataStream.memcpy(value.buffer, 0, this.buffer, this.byteOffset + this.position, length * value.BYTES_PER_ELEMENT);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += value.byteLength;
    return value;
  }

  readInt16Array(length = this.byteLength - this.position / 2, endianness?: Endianness): Int16Array {
    const value = new Int16Array(length);
    DataStream.memcpy(value.buffer, 0, this.buffer, this.byteOffset + this.position, length * value.BYTES_PER_ELEMENT);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += value.byteLength;
    return value;
  }

  readInt8Array(length = this.byteLength - this.position): Int8Array {
    const value = new Int8Array(length);
    DataStream.memcpy(value.buffer, 0, this.buffer, this.byteOffset + this.position, length * value.BYTES_PER_ELEMENT);
    this.position += value.byteLength;
    return value;
  }

  readUint32Array(length = this.byteLength - this.position / 4, endianness?: Endianness): Uint32Array {
    const value = new Uint32Array(length);
    DataStream.memcpy(value.buffer, 0, this.buffer, this.byteOffset + this.position, length * value.BYTES_PER_ELEMENT);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += value.byteLength;
    return value;
  }

  readUint16Array(length = this.byteLength - this.position / 2, endianness?: Endianness): Uint16Array {
    const value = new Uint16Array(length);
    DataStream.memcpy(value.buffer, 0, this.buffer, this.byteOffset + this.position, length * value.BYTES_PER_ELEMENT);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += value.byteLength;
    return value;
  }

  readUint8Array(length = this.byteLength - this.position): Uint8Array {
    const value = new Uint8Array(length);
    DataStream.memcpy(value.buffer, 0, this.buffer, this.byteOffset + this.position, length * value.BYTES_PER_ELEMENT);
    this.position += value.byteLength;
    return value;
  }

  readFloat64Array(length = this.byteLength - this.position / 8, endianness?: Endianness): Float64Array {
    const value = new Float64Array(length);
    DataStream.memcpy(value.buffer, 0, this.buffer, this.byteOffset + this.position, length * value.BYTES_PER_ELEMENT);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += value.byteLength;
    return value;
  }

  readFloat32Array(length = this.byteLength - this.position / 4, endianness?: Endianness): Float32Array {
    const value = new Float32Array(length);
    DataStream.memcpy(value.buffer, 0, this.buffer, this.byteOffset + this.position, length * value.BYTES_PER_ELEMENT);
    DataStream.arrayToNative(value, endianness === undefined ? this.endianness : endianness);
    this.position += value.byteLength;
    return value;
  }

  writeInt32Array(values: ArrayLike<number>, endianness?: Endianness): this {
    this._realloc(4 * values.length);
    if (values instanceof Int32Array && (this.byteOffset + this.position) % values.BYTES_PER_ELEMENT === 0) {
      DataStream.memcpy(this._buffer, this.byteOffset + this.position, values.buffer, values.byteOffset, values.byteLength);
      this.mapInt32Array(values.length, endianness);
    } else {
      for (let index = 0; index < values.length; index++) this.writeInt32(values[index], endianness);
    }
    return this;
  }

  writeInt16Array(values: ArrayLike<number>, endianness?: Endianness): this {
    this._realloc(2 * values.length);
    if (values instanceof Int16Array && (this.byteOffset + this.position) % values.BYTES_PER_ELEMENT === 0) {
      DataStream.memcpy(this._buffer, this.byteOffset + this.position, values.buffer, values.byteOffset, values.byteLength);
      this.mapInt16Array(values.length, endianness);
    } else {
      for (let index = 0; index < values.length; index++) this.writeInt16(values[index], endianness);
    }
    return this;
  }

  writeInt8Array(values: ArrayLike<number>): this {
    this._realloc(values.length);
    if (values instanceof Int8Array && (this.byteOffset + this.position) % values.BYTES_PER_ELEMENT === 0) {
      DataStream.memcpy(this._buffer, this.byteOffset + this.position, values.buffer, values.byteOffset, values.byteLength);
      this.mapInt8Array(values.length);
    } else {
      for (let index = 0; index < values.length; index++) this.writeInt8(values[index]);
    }
    return this;
  }

  writeUint32Array(values: ArrayLike<number>, endianness?: Endianness): this {
    this._realloc(4 * values.length);
    if (values instanceof Uint32Array && (this.byteOffset + this.position) % values.BYTES_PER_ELEMENT === 0) {
      DataStream.memcpy(this._buffer, this.byteOffset + this.position, values.buffer, values.byteOffset, values.byteLength);
      this.mapUint32Array(values.length, endianness);
    } else {
      for (let index = 0; index < values.length; index++) this.writeUint32(values[index], endianness);
    }
    return this;
  }

  writeUint16Array(values: ArrayLike<number>, endianness?: Endianness): this {
    this._realloc(2 * values.length);
    if (values instanceof Uint16Array && (this.byteOffset + this.position) % values.BYTES_PER_ELEMENT === 0) {
      DataStream.memcpy(this._buffer, this.byteOffset + this.position, values.buffer, values.byteOffset, values.byteLength);
      this.mapUint16Array(values.length, endianness);
    } else {
      for (let index = 0; index < values.length; index++) this.writeUint16(values[index], endianness);
    }
    return this;
  }

  writeUint8Array(values: ArrayLike<number>): this {
    this._realloc(values.length);
    if (values instanceof Uint8Array && (this.byteOffset + this.position) % values.BYTES_PER_ELEMENT === 0) {
      DataStream.memcpy(this._buffer, this.byteOffset + this.position, values.buffer, values.byteOffset, values.byteLength);
      this.mapUint8Array(values.length);
    } else {
      for (let index = 0; index < values.length; index++) this.writeUint8(values[index]);
    }
    return this;
  }

  writeFloat64Array(values: ArrayLike<number>, endianness?: Endianness): this {
    this._realloc(8 * values.length);
    if (values instanceof Float64Array && (this.byteOffset + this.position) % values.BYTES_PER_ELEMENT === 0) {
      DataStream.memcpy(this._buffer, this.byteOffset + this.position, values.buffer, values.byteOffset, values.byteLength);
      this.mapFloat64Array(values.length, endianness);
    } else {
      for (let index = 0; index < values.length; index++) this.writeFloat64(values[index], endianness);
    }
    return this;
  }

  writeFloat32Array(values: ArrayLike<number>, endianness?: Endianness): this {
    this._realloc(4 * values.length);
    if (values instanceof Float32Array && (this.byteOffset + this.position) % values.BYTES_PER_ELEMENT === 0) {
      DataStream.memcpy(this._buffer, this.byteOffset + this.position, values.buffer, values.byteOffset, values.byteLength);
      this.mapFloat32Array(values.length, endianness);
    } else {
      for (let index = 0; index < values.length; index++) this.writeFloat32(values[index], endianness);
    }
    return this;
  }

  readInt32(endianness?: Endianness): number {
    const value = this._dataView.getInt32(this.position, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 4;
    return value;
  }

  readInt16(endianness?: Endianness): number {
    const value = this._dataView.getInt16(this.position, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 2;
    return value;
  }

  readInt8(): number {
    const value = this._dataView.getInt8(this.position);
    this.position += 1;
    return value;
  }

  readUint32(endianness?: Endianness): number {
    const value = this._dataView.getUint32(this.position, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 4;
    return value;
  }

  readUint16(endianness?: Endianness): number {
    const value = this._dataView.getUint16(this.position, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 2;
    return value;
  }

  readUint8(): number {
    const value = this._dataView.getUint8(this.position);
    this.position += 1;
    return value;
  }

  readFloat32(endianness?: Endianness): number {
    const value = this._dataView.getFloat32(this.position, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 4;
    return value;
  }

  readFloat64(endianness?: Endianness): number {
    const value = this._dataView.getFloat64(this.position, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 8;
    return value;
  }

  writeInt32(value: number, endianness?: Endianness): this {
    this._realloc(4);
    this._dataView.setInt32(this.position, value, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 4;
    return this;
  }

  writeInt16(value: number, endianness?: Endianness): this {
    this._realloc(2);
    this._dataView.setInt16(this.position, value, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 2;
    return this;
  }

  writeInt8(value: number): this {
    this._realloc(1);
    this._dataView.setInt8(this.position, value);
    this.position += 1;
    return this;
  }

  writeUint32(value: number, endianness?: Endianness): this {
    this._realloc(4);
    this._dataView.setUint32(this.position, value, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 4;
    return this;
  }

  writeUint16(value: number, endianness?: Endianness): this {
    this._realloc(2);
    this._dataView.setUint16(this.position, value, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 2;
    return this;
  }

  writeUint8(value: number): this {
    this._realloc(1);
    this._dataView.setUint8(this.position, value);
    this.position += 1;
    return this;
  }

  writeFloat32(value: number, endianness?: Endianness): this {
    this._realloc(4);
    this._dataView.setFloat32(this.position, value, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 4;
    return this;
  }

  writeFloat64(value: number, endianness?: Endianness): this {
    this._realloc(8);
    this._dataView.setFloat64(this.position, value, DataStream.toLittleEndian(endianness === undefined ? this.endianness : endianness));
    this.position += 8;
    return this;
  }

  static memcpy(target: ArrayBufferLike, targetOffset: number, source: ArrayBufferLike, sourceOffset: number, byteLength: number): void {
    const targetBytes = new Uint8Array(target, targetOffset, byteLength);
    const sourceBytes = new Uint8Array(source, sourceOffset, byteLength);
    targetBytes.set(sourceBytes);
  }

  static arrayToNative<T extends NumericTypedArray>(value: T, endianness?: Endianness): T {
    return DataStream.toLittleEndian(endianness) === this.endianness ? value : this.flipArrayEndianness(value);
  }

  static nativeToEndian<T extends NumericTypedArray>(value: T, endianness?: Endianness): T {
    return this.endianness === DataStream.toLittleEndian(endianness) ? value : this.flipArrayEndianness(value);
  }

  static flipArrayEndianness<T extends NumericTypedArray>(value: T): T {
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    for (let arrayOffset = 0; arrayOffset < value.byteLength; arrayOffset += value.BYTES_PER_ELEMENT) {
      for (
        let high = arrayOffset + value.BYTES_PER_ELEMENT - 1, low = arrayOffset;
        high > low;
        high--, low++
      ) {
        const byte = bytes[low];
        bytes[low] = bytes[high];
        bytes[high] = byte;
      }
    }
    return value;
  }

  static createStringFromArray(value: Uint8Array | Uint16Array): string {
    const chunks: string[] = [];
    for (let index = 0; index < value.length; index += 32768) {
      chunks.push(String.fromCharCode.apply(undefined, Array.from(value.subarray(index, index + 32768))));
    }
    return chunks.join('');
  }

  readUCS2String(length: number, endianness?: Endianness): string {
    return DataStream.createStringFromArray(this.readUint16Array(length, endianness));
  }

  writeUCS2String(value: string, endianness?: Endianness, length = value.length): this {
    let index = 0;
    for (; index < value.length && index < length; index++) this.writeUint16(value.charCodeAt(index), endianness);
    for (; index < length; index++) this.writeUint16(0);
    return this;
  }

  readString(length?: number, encoding?: string): string {
    if (encoding === undefined || encoding === 'ASCII') {
      return DataStream.createStringFromArray(this.mapUint8Array(length === undefined ? this.byteLength - this.position : length));
    }
    return new TextDecoder(encoding).decode(this.mapUint8Array(length === undefined ? this.byteLength - this.position : length));
  }

  writeString(value: string, encoding?: string, length?: number): this {
    if (encoding === undefined || encoding === 'ASCII') {
      if (length !== undefined) {
        let index: number;
        const writeLength = Math.min(value.length, length);
        for (index = 0; index < writeLength; index++) this.writeUint8(value.charCodeAt(index));
        for (; index < length; index++) this.writeUint8(0);
      } else {
        for (let index = 0; index < value.length; index++) this.writeUint8(value.charCodeAt(index));
      }
    } else {
      this.writeUint8Array(new TextEncoder().encode(value.substring(0, length)));
    }
    return this;
  }

  writeUtf8WithLen(value: string): this {
    const bytes = new TextEncoder().encode(value);
    return this.writeUint16(bytes.length).writeUint8Array(bytes);
  }

  readUtf8WithLen(): string {
    const byteLength = this.readUint16();
    return new TextDecoder().decode(this.mapUint8Array(byteLength));
  }

  readCString(length?: number): string {
    const remainingLength = this.byteLength - this.position;
    const bytes = new Uint8Array(this._buffer, this._byteOffset + this.position);
    let readLength = remainingLength;
    if (length !== undefined) {
      readLength = Math.min(length, remainingLength);
    }
    let stringLength = 0;
    for (; stringLength < readLength && bytes[stringLength] !== 0; stringLength++);
    const value = DataStream.createStringFromArray(this.mapUint8Array(stringLength));
    if (length !== undefined) {
      this.position += readLength - stringLength;
    } else if (stringLength !== remainingLength) {
      this.position += 1;
    }
    return value;
  }

  writeCString(value: string, length?: number): this {
    if (length !== undefined) {
      let index: number;
      const writeLength = Math.min(value.length, length);
      for (index = 0; index < writeLength; index++) this.writeUint8(value.charCodeAt(index));
      for (; index < length; index++) this.writeUint8(0);
    } else {
      for (let index = 0; index < value.length; index++) this.writeUint8(value.charCodeAt(index));
      this.writeUint8(0);
    }
    return this;
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.buffer, this.byteOffset, this.byteLength);
  }

  private static toLittleEndian(value: Endianness | undefined): boolean {
    return Boolean(value);
  }
}
