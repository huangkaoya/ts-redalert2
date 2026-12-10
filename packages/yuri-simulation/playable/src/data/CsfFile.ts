import type { VirtualFile } from './vfs/VirtualFile';

const strwBytes = new Uint8Array(Array.from('STRW', (char) => char.charCodeAt(0)).reverse());
const STRW_MAGIC = new Uint32Array(strwBytes.buffer)[0];

function invertBytes(bytes: Uint8Array): Uint8Array {
  return bytes.map((byte) => ~byte >>> 0);
}

function decodeUtf16LeBytes(bytes: Uint8Array): string {
  let value = '';
  for (let index = 0; index < bytes.length; index += 2) value += String.fromCharCode((bytes[index + 1] << 8) | bytes[index]);
  return value;
}

export enum CsfLanguage {
  EnglishUS = 0,
  EnglishUK = 1,
  German = 2,
  French = 3,
  Spanish = 4,
  Italian = 5,
  Japanese = 6,
  Jabberwockie = 7,
  Korean = 8,
  Unknown = 9,
  ChineseCN = 100,
  ChineseTW = 101,
}

export const csfLocaleMap = new Map<CsfLanguage, string>()
  .set(CsfLanguage.EnglishUS, 'en-US')
  .set(CsfLanguage.EnglishUK, 'en-GB')
  .set(CsfLanguage.German, 'de-DE')
  .set(CsfLanguage.French, 'fr-FR')
  .set(CsfLanguage.Spanish, 'es-ES')
  .set(CsfLanguage.Italian, 'it-IT')
  .set(CsfLanguage.Japanese, 'ja-JP')
  .set(CsfLanguage.Korean, 'ko-KR')
  .set(CsfLanguage.ChineseCN, 'zh-CN')
  .set(CsfLanguage.ChineseTW, 'zh-TW');

export class CsfFile {
  language = CsfLanguage.Unknown;
  data: Record<string, string> = {};

  constructor(file?: VirtualFile) {
    if (file) this.fromVirtualFile(file);
  }

  fromVirtualFile(file: VirtualFile): void {
    const stream = file.stream;
    stream.readInt32();
    stream.readInt32();
    const labelCount = stream.readInt32();
    stream.readInt32();
    stream.readInt32();
    this.language = stream.readInt32();
    for (let index = 0; index < labelCount; index++) {
      stream.readInt32();
      let valueCount = stream.readInt32();
      const label = stream.readString(stream.readInt32());
      if (0 !== (1 & valueCount)) {
        const hasExtraValue = stream.readInt32() === STRW_MAGIC;
        valueCount = stream.readInt32();
        const valueBytes = invertBytes(stream.readUint8Array(2 * valueCount));
        const value = decodeUtf16LeBytes(valueBytes);
        if (hasExtraValue) stream.readString(stream.readInt32());
        this.data[label] = value;
      } else {
        this.data[label] = '';
      }
    }
    if (this.language === CsfLanguage.Unknown) this.autoDetectLocale();
  }

  autoDetectLocale(): void {
    switch (this.data['THEME:Intro']) {
      case '開場':
        this.language = CsfLanguage.ChineseTW;
        break;
      case '开场':
        this.language = CsfLanguage.ChineseCN;
    }
  }

  getIsoLocale(): string | undefined {
    return csfLocaleMap.get(this.language);
  }
}
