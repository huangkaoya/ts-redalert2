import * as sprintfModule from 'sprintf-js';
import { CsfFile } from './CsfFile';

export type StringTable = Record<string, string>;

const sprintf: (format: string, ...args: unknown[]) => string = sprintfModule.sprintf;

export class Strings {
  data: StringTable = {};

  constructor(source?: CsfFile | StringTable) {
    if (source instanceof CsfFile) this.fromCsf(source);
    else if (typeof source === 'object') this.fromJson(source);
  }

  fromCsf(csfFile: CsfFile): void {
    this.fromJson(csfFile.data);
  }

  fromJson(data: StringTable): void {
    for (const key of Object.keys(data)) this.setValue(key, this.sanitizeValue(data[key]));
  }

  sanitizeValue(value: string): string {
    return value.replace(/%hs/g, '%s');
  }

  setValue(key: string, value: string): void {
    this.data[key.toLowerCase()] = value;
  }

  has(key: string): boolean {
    return !!this.data[key.toLowerCase()];
  }

  get(key: string, ...args: unknown[]): string {
    if (typeof key !== 'string' || !key) {
      console.warn(`String with name "${key}" not found"`);
      return '';
    }
    let value: unknown = this.data[key.toLowerCase()];
    if (value) {
      if (typeof value !== 'string') {
        console.warn(`Invalid string value for name "${key}"`);
        return key;
      }
      return args.length ? sprintf(value, ...args) : value;
    }
    if (key.match(/^NOSTR:/i)) return key.replace(/^NOSTR:/i, '');
    console.warn(`String with name "${key}" not found"`);
    return key;
  }
}
