export type ZipByteArrayEntry =
  | {
      data: ArrayLike<number>;
      size?: undefined;
    }
  | {
      data: number | bigint;
      size: 1 | 2 | 4 | 8;
    };

function hasArrayData(entry: ZipByteArrayEntry): entry is { data: ArrayLike<number>; size?: undefined } {
  return entry.size === undefined;
}

function getEntrySize(entry: ZipByteArrayEntry): number {
  return hasArrayData(entry) ? entry.data.length : entry.size;
}

export class ZipUtils {
  static createByteArray(entries: ZipByteArrayEntry[]): Uint8Array {
    const byteLength = entries.reduce((total, entry) => total + getEntrySize(entry), 0);
    const bytes = new Uint8Array(byteLength);
    const view = new DataView(bytes.buffer);
    let offset = 0;

    entries.forEach((entry) => {
      if (hasArrayData(entry)) {
        bytes.set(entry.data, offset);
        offset += entry.data.length;
        return;
      }

      const { data, size } = entry;
      switch (size) {
        case 1:
          view.setInt8(offset, parseInt(String(data)));
          break;
        case 2:
          view.setInt16(offset, parseInt(String(data)), true);
          break;
        case 4:
          view.setInt32(offset, parseInt(String(data)), true);
          break;
        case 8:
          view.setBigInt64(offset, BigInt(data), true);
          break;
        default:
          throw new Error(
            'createByteArray: No handler defined for data size ' +
              size +
              ' of entry data ' +
              JSON.stringify(data),
          );
      }
      offset += size;
    });

    return bytes;
  }

  static getTimeStruct(date: Date): number {
    return (((date.getHours() << 6) | date.getMinutes()) << 5) | (date.getSeconds() / 2);
  }

  static getDateStruct(date: Date): number {
    return ((((date.getFullYear() - 1980) << 4) | (date.getMonth() + 1)) << 5) | date.getDate();
  }
}
