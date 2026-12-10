import * as Base64Module from '../../util/Base64';
import * as stringUtil from '../../util/string';

const Base64: {
  encode(value: string): string;
  decode(value: string): string;
} = Base64Module.Base64;
const binaryStringToUtf16: (value: string) => string = stringUtil.binaryStringToUtf16;
const utf16ToBinaryString: (value: string) => string = stringUtil.utf16ToBinaryString;

export class FileNameEncoder {
  encode(fileName: string): string {
    return fileName.match(/^[a-z0-9-_]+\.[a-z]{3}$/i) ? fileName : Base64.encode(utf16ToBinaryString(fileName));
  }

  decode(fileName: string): string {
    return fileName.match(/\.[a-z]{3}$/i) ? fileName : binaryStringToUtf16(Base64.decode(fileName));
  }
}
