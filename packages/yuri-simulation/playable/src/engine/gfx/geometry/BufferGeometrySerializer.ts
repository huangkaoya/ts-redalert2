import { DataStream } from '../../../data/DataStream';

type SerializableBufferArray = Float32Array | Uint32Array | Uint16Array;

interface SerializableBufferAttribute extends ThreeBufferAttributeLike {
  array: SerializableBufferArray;
  itemSize: number;
  normalized: boolean;
}

interface SerializableBufferGeometry extends ThreeBufferGeometryLike {
  morphAttributes: Record<string, ThreeBufferAttributeLike[]>;
  groups: unknown[];
  attributes: Record<string, SerializableBufferAttribute>;
  index: SerializableBufferAttribute | null;
  getAttribute(name: string): SerializableBufferAttribute;
  setIndex(attribute: SerializableBufferAttribute): void;
  addAttribute(name: string, attribute: SerializableBufferAttribute): void;
}

type SerializableBufferAttributeConstructor = new (
  array: SerializableBufferArray,
  itemSize: number,
  normalized?: boolean,
) => SerializableBufferAttribute;

const BufferAttribute = THREE.BufferAttribute as unknown as SerializableBufferAttributeConstructor;

let __export_BufferGeometrySerializer: typeof i;
class i {
  serialize(geometry: SerializableBufferGeometry): ArrayBuffer {
    if (Object.keys(geometry.morphAttributes).length) throw new Error('Morph attributes are not supported');
    if (1 < geometry.groups.length) throw new Error('Groups are not supported');
    const attributeNames = Object.keys(geometry.attributes);
    const index = geometry.index;
    const byteLength =
      1 +
      22 * attributeNames.length +
      Object.values(geometry.attributes)
        .map((attribute) => this.getTypedArrayByteSize(attribute.array))
        .reduce((sum, size) => sum + size, 0) +
      1 +
      (index ? this.getTypedArrayByteSize(index.array) : 0);
    const stream = new DataStream(new ArrayBuffer(byteLength));
    stream.writeUint8(attributeNames.length);
    for (const name of attributeNames) {
      const attribute = geometry.getAttribute(name);
      (stream.writeCString(name, 20),
        stream.writeUint8(attribute.itemSize),
        stream.writeUint8(Number(attribute.normalized)),
        this.writeTypedArray(stream, attribute.array));
    }
    return (
      stream.writeUint8(Number(Boolean(index))),
      index && this.writeTypedArray(stream, index.array),
      stream.seek(0),
      (stream.dynamicSize = !1),
      stream.buffer
    );
  }

  unserialize(stream: DataStream): ThreeBufferGeometryLike {
    const geometry = new THREE.BufferGeometry() as SerializableBufferGeometry;
    const attributeCount = stream.readUint8();
    for (let attributeIndex = 0; attributeIndex < attributeCount; attributeIndex++) {
      const name = stream.readCString(20);
      const itemSize = stream.readUint8();
      const normalized = Boolean(stream.readUint8());
      const array = this.readTypedArray(stream);
      geometry.addAttribute(name, new BufferAttribute(array, itemSize, normalized));
    }
    if (Boolean(stream.readUint8())) geometry.setIndex(new BufferAttribute(this.readTypedArray(stream), 1));
    return geometry;
  }

  writeTypedArray(stream: DataStream, array: SerializableBufferArray): void {
    if ((stream.writeUint32(array.length), array instanceof Float32Array))
      (stream.writeUint8(0), stream.writeFloat32Array(array));
    else if (array instanceof Uint32Array) (stream.writeUint8(1), stream.writeUint32Array(array));
    else {
      if (!(array instanceof Uint16Array))
        throw new Error(
          `Unsupported array type "${(array as { constructor?: { name?: string } }).constructor?.name ?? 'unknown'}"`,
        );
      (stream.writeUint8(2), stream.writeUint16Array(array));
    }
  }

  readTypedArray(stream: DataStream): SerializableBufferArray {
    const length = stream.readUint32();
    const type = stream.readUint8();
    switch (type) {
      case 0:
        return stream.readFloat32Array(length);
      case 1:
        return stream.readUint32Array(length);
      case 2:
        return stream.readUint16Array(length);
      default:
        throw new Error(`Unsupported array type "${type}"`);
    }
  }

  getTypedArrayByteSize(array: SerializableBufferArray): number {
    return 5 + array.BYTES_PER_ELEMENT * array.length;
  }
}
__export_BufferGeometrySerializer = i;
export { __export_BufferGeometrySerializer as BufferGeometrySerializer };
