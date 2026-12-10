import { Base64 } from './Base64';

export function pad(value: string | number, mask = '0000'): string {
  const text = '' + value;
  return mask.substring(0, mask.length - text.length) + text;
}

export function equalsIgnoreCase(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase();
}

export function binaryStringToUint8Array(value: string): Uint8Array {
  const length = value.length;
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index++) bytes[index] = value.charCodeAt(index);
  return bytes;
}

export function base64StringToUint8Array(value: string): Uint8Array {
  return binaryStringToUint8Array(Base64.decode(value));
}

export function uint8ArrayToBinaryString(bytes: Uint8Array): string {
  return bytes.reduce((text, byte) => text + String.fromCharCode(byte), '');
}

export function uint8ArrayToBase64String(bytes: Uint8Array): string {
  return Base64.encode(uint8ArrayToBinaryString(bytes));
}

export function utf16ToBinaryString(value: string): string {
  const length = value.length;
  let binaryString = '';
  for (let index = 0; index < length; index++) {
    const charCode = value.charCodeAt(index);
    binaryString += String.fromCharCode(charCode >> 8);
    binaryString += String.fromCharCode(255 & charCode);
  }
  return binaryString;
}

export function binaryStringToUtf16(value: string): string {
  const length = value.length;
  let utf16String = '';
  for (let index = 0; index < length; index += 2) {
    const charCode = (value.charCodeAt(index) << 8) + value.charCodeAt(index + 1);
    utf16String += String.fromCharCode(charCode);
  }
  return utf16String;
}

export function bufferToHexString(buffer: ArrayBuffer): string {
  const hexParts: string[] = [];
  const view = new DataView(buffer);
  for (let offset = 0; offset < view.byteLength; offset += 4) {
    const value = view.getUint32(offset);
    const mask = '00000000';
    hexParts.push((mask + value.toString(16)).slice(-mask.length));
  }
  return hexParts.join('');
}
