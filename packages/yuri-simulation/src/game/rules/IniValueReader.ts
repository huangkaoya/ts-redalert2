import type { IniSection } from '../../data/IniSection';

/** INI sources accepted by rules constructors ({@link IniSection} is structurally compatible). */
export type IniReaderSource = IniValueReader | IniSection;

export interface StringEntriesReader {
  /** Matches {@link IniSection.entries}: values may be scalar strings or pre-split arrays. */
  entries: ReadonlyMap<string, string | string[]>;
}

export interface IniValueReader extends StringEntriesReader {
  name: string;
  has(key: string): boolean;
  getString(key: string, defaultValue?: string): string;
  getNumber(key: string, defaultValue?: number): number;
  getFixed(key: string, defaultValue?: number): number;
  getArray(key: string, separator?: string | RegExp, defaultValue?: string[]): string[];
  getFixedArray(key: string, separator?: string | RegExp, defaultValue?: number[]): number[];
  getBool(key: string, defaultValue?: boolean): boolean;
  getNumberArray(key: string, separator?: string | RegExp, defaultValue?: number[]): number[];
  getEnum<T extends Record<string, unknown>>(
    key: string,
    enumObject: T,
    defaultValue: T[keyof T] | undefined,
    ignoreCase?: boolean,
  ): T[keyof T] | undefined;
  getEnumNumeric(key: string, enumObject: Record<string, unknown>, defaultValue: number): number;
  getEnumArray<T extends Record<string, unknown>>(
    key: string,
    enumObject: T,
    separator?: string | RegExp,
    defaultValue?: Array<T[keyof T]>,
    ignoreCase?: boolean,
  ): Array<T[keyof T]>;
}
