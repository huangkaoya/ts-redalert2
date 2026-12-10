import { Crc32 } from '../Crc32';
import { ZipUtils } from './ZipUtils';

interface ZipFileRecord {
  name: string;
  sizeBig: bigint;
  crc: InstanceType<typeof Crc32>;
  done: boolean;
  date: Date;
  headerOffsetBig: bigint;
}

type ZipFileTimestamp = number | string | Date;

export class Zip {
  readonly outputStream: ReadableStream<Uint8Array>;

  private readonly fileRecord: ZipFileRecord[] = [];
  private finished = false;
  private byteCounterBig = BigInt(0);
  private outputController!: ReadableStreamDefaultController<Uint8Array>;

  constructor(private readonly zip64 = false) {
    console.info('Started zip with zip64: ' + this.zip64);
    this.outputStream = new ReadableStream<Uint8Array>({
      start: (controller) => {
        console.info('OutputStream has started!');
        this.outputController = controller;
      },
      cancel: () => {
        console.info('OutputStream has been canceled!');
      },
    });
  }

  enqueue(bytes: Uint8Array): void {
    this.outputController.enqueue(bytes);
  }

  close(): void {
    this.outputController.close();
  }

  getZip64ExtraField(size: bigint, headerOffset: bigint): Uint8Array {
    return ZipUtils.createByteArray([
      {
        data: 1,
        size: 2,
      },
      {
        data: 28,
        size: 2,
      },
      {
        data: size,
        size: 8,
      },
      {
        data: size,
        size: 8,
      },
      {
        data: headerOffset,
        size: 8,
      },
      {
        data: 0,
        size: 4,
      },
    ]);
  }

  isWritingFile(): boolean {
    return this.fileRecord.length > 0 && this.fileRecord[this.fileRecord.length - 1].done === false;
  }

  startFile(name: string, timestamp: ZipFileTimestamp): void {
    if (this.isWritingFile() || this.finished)
      throw new Error('Tried adding file while adding other file or while zip has finished');

    console.info('Start file: ' + name);
    const date = new Date(timestamp);
    this.fileRecord.push({
      name,
      sizeBig: BigInt(0),
      crc: new Crc32(),
      done: false,
      date,
      headerOffsetBig: this.byteCounterBig,
    });

    const encodedName = new TextEncoder().encode(name);
    const header = ZipUtils.createByteArray([
      {
        data: 67324752,
        size: 4,
      },
      {
        data: 45,
        size: 2,
      },
      {
        data: 2056,
        size: 2,
      },
      {
        data: 0,
        size: 2,
      },
      {
        data: ZipUtils.getTimeStruct(date),
        size: 2,
      },
      {
        data: ZipUtils.getDateStruct(date),
        size: 2,
      },
      {
        data: 0,
        size: 4,
      },
      {
        data: this.zip64 ? 4294967295 : 0,
        size: 4,
      },
      {
        data: this.zip64 ? 4294967295 : 0,
        size: 4,
      },
      {
        data: encodedName.length,
        size: 2,
      },
      {
        data: this.zip64 ? 32 : 0,
        size: 2,
      },
      {
        data: encodedName,
      },
      {
        data: this.zip64 ? this.getZip64ExtraField(BigInt(0), this.byteCounterBig) : [],
      },
    ]);
    this.enqueue(header);
    this.byteCounterBig += BigInt(header.length);
  }

  appendData(bytes: Uint8Array): void {
    if (!this.isWritingFile() || this.finished) throw new Error('Tried to append file data, but there is no open file!');

    this.enqueue(bytes);
    this.byteCounterBig += BigInt(bytes.length);
    const currentFile = this.fileRecord[this.fileRecord.length - 1];
    currentFile.crc.append(bytes);
    currentFile.sizeBig += BigInt(bytes.length);
  }

  endFile(): void {
    if (!this.isWritingFile() || this.finished) throw new Error('Tried to end file, but there is no open file!');

    const currentFile = this.fileRecord[this.fileRecord.length - 1];
    console.info('End file: ' + currentFile.name);
    const descriptor = ZipUtils.createByteArray([
      {
        data: currentFile.crc.get(),
        size: 4,
      },
      {
        data: currentFile.sizeBig,
        size: this.zip64 ? 8 : 4,
      },
      {
        data: currentFile.sizeBig,
        size: this.zip64 ? 8 : 4,
      },
    ]);
    this.enqueue(descriptor);
    this.byteCounterBig += BigInt(descriptor.length);
    currentFile.done = true;
  }

  finish(): void {
    if (this.isWritingFile() || this.finished) throw new Error('Empty zip, or there is still a file open');

    console.info('Finishing zip');
    let centralDirectorySize = BigInt(0);
    const centralDirectoryOffset = this.byteCounterBig;

    this.fileRecord.forEach((record) => {
      const { date, crc, sizeBig, name, headerOffsetBig } = record;
      const encodedName = new TextEncoder().encode(name);
      const centralDirectoryHeader = ZipUtils.createByteArray([
        {
          data: 33639248,
          size: 4,
        },
        {
          data: 45,
          size: 2,
        },
        {
          data: 45,
          size: 2,
        },
        {
          data: 2056,
          size: 2,
        },
        {
          data: 0,
          size: 2,
        },
        {
          data: ZipUtils.getTimeStruct(date),
          size: 2,
        },
        {
          data: ZipUtils.getDateStruct(date),
          size: 2,
        },
        {
          data: crc.get(),
          size: 4,
        },
        {
          data: this.zip64 ? 4294967295 : sizeBig,
          size: 4,
        },
        {
          data: this.zip64 ? 4294967295 : sizeBig,
          size: 4,
        },
        {
          data: encodedName.length,
          size: 2,
        },
        {
          data: this.zip64 ? 32 : 0,
          size: 2,
        },
        {
          data: 0,
          size: 2,
        },
        {
          data: 0,
          size: 2,
        },
        {
          data: 0,
          size: 2,
        },
        {
          data: 0,
          size: 4,
        },
        {
          data: this.zip64 ? 4294967295 : headerOffsetBig,
          size: 4,
        },
        {
          data: encodedName,
        },
        {
          data: this.zip64 ? this.getZip64ExtraField(sizeBig, headerOffsetBig) : [],
        },
      ]);
      this.enqueue(centralDirectoryHeader);
      this.byteCounterBig += BigInt(centralDirectoryHeader.length);
      centralDirectorySize += BigInt(centralDirectoryHeader.length);
    });

    if (this.zip64) {
      const zip64EndOffset = this.byteCounterBig;
      const zip64EndRecord = ZipUtils.createByteArray([
        {
          data: 101075792,
          size: 4,
        },
        {
          data: 44,
          size: 8,
        },
        {
          data: 45,
          size: 2,
        },
        {
          data: 45,
          size: 2,
        },
        {
          data: 0,
          size: 4,
        },
        {
          data: 0,
          size: 4,
        },
        {
          data: this.fileRecord.length,
          size: 8,
        },
        {
          data: this.fileRecord.length,
          size: 8,
        },
        {
          data: centralDirectorySize,
          size: 8,
        },
        {
          data: centralDirectoryOffset,
          size: 8,
        },
      ]);
      this.enqueue(zip64EndRecord);
      this.byteCounterBig += BigInt(zip64EndRecord.length);

      const zip64EndLocator = ZipUtils.createByteArray([
        {
          data: 117853008,
          size: 4,
        },
        {
          data: 0,
          size: 4,
        },
        {
          data: zip64EndOffset,
          size: 8,
        },
        {
          data: 1,
          size: 4,
        },
      ]);
      this.enqueue(zip64EndLocator);
      this.byteCounterBig += BigInt(zip64EndLocator.length);
    }

    const endRecord = ZipUtils.createByteArray([
      {
        data: 101010256,
        size: 4,
      },
      {
        data: 0,
        size: 2,
      },
      {
        data: 0,
        size: 2,
      },
      {
        data: this.zip64 ? 65535 : this.fileRecord.length,
        size: 2,
      },
      {
        data: this.zip64 ? 65535 : this.fileRecord.length,
        size: 2,
      },
      {
        data: this.zip64 ? 4294967295 : centralDirectorySize,
        size: 4,
      },
      {
        data: this.zip64 ? 4294967295 : centralDirectoryOffset,
        size: 4,
      },
      {
        data: 0,
        size: 2,
      },
    ]);
    this.enqueue(endRecord);
    this.close();
    this.byteCounterBig += BigInt(endRecord.length);
    this.finished = true;
    console.info(
      'Done writing zip file. ' + `Wrote ${this.fileRecord.length} files and a total of ${this.byteCounterBig} bytes.`,
    );
  }
}
