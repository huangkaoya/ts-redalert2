export type IniEntryValue = string | string[];
export type IniJsonValue = string | string[] | IniJsonObject;
export type IniJsonObject = {
  [key: string]: IniJsonValue;
};

export class IniSection {
  entries = new Map<string, IniEntryValue>();
  sections = new Map<string, IniSection>();
  name: string;

  constructor(name: string) {
    this.name = name;
  }

  fromJson(json: IniJsonObject) {
    for (const key in json) {
      if (!json.hasOwnProperty(key)) continue;
      const value = json[key];
      if (Array.isArray(value) || typeof value !== 'object') this.set(key, value);
      else this.sections.set(key, new IniSection(key).fromJson(value));
    }
    return this;
  }

  clone() {
    const clone = new IniSection(this.name);
    this.entries.forEach((value, key) => {
      clone.set(key, value);
    });
    this.sections.forEach((section, key) => {
      clone.sections.set(key, section.clone());
    });
    return clone;
  }

  set(key: string, value: IniEntryValue) {
    this.entries.set(key, value);
  }

  get(key: string) {
    return this.entries.get(key);
  }

  has(key: string) {
    return this.entries.has(key);
  }

  getString(key: string, defaultValue = '') {
    const value = this.get(key);
    return value && typeof value === 'string' ? value : defaultValue;
  }

  getNumber(key: string, defaultValue = 0) {
    const value = this.get(key);
    if (!value || typeof value !== 'string') return defaultValue;

    const parsed = this.parseNumber(value);
    return parsed === undefined
      ? (console.warn(`Invalid value for key ${key}. "${value}" is not a valid number or percentage string.`), defaultValue)
      : parsed;
  }

  parseNumber(value: string) {
    let parsed: number;
    if (value.match(/%$/)) parsed = Number(value.replace('%', '')) / 100;
    else parsed = Number(value);
    if (!isNaN(parsed)) return parsed;
  }

  getFixed(key: string, defaultValue = 0) {
    return this.toFixedPointPrecision(this.getNumber(key, defaultValue));
  }

  toFixedPointPrecision(value: number) {
    return ((65536 * value) | 0) / 65536;
  }

  getBool(key: string, defaultValue = false) {
    let value = this.getString(key).trim();
    value = value && value.toLowerCase();
    return (
      !(!value || ['yes', '1', 'true', 'on'].indexOf(value) === -1) ||
      ((!value || ['no', '0', 'false', 'off'].indexOf(value) === -1) && defaultValue)
    );
  }

  getKeyArray(key: string, defaultValue: string[] = []) {
    const value = this.get(key);
    return value && Array.isArray(value) ? value : defaultValue;
  }

  getArray(key: string, separator: string | RegExp = /,\s*/, defaultValue: string[] = []) {
    let value = this.getString(key).trim();
    value = value.replace(/,$/, '').replace(/,+/g, ',');
    return value ? value.split(separator) : defaultValue;
  }

  getNumberArray(key: string, separator: string | RegExp = /,\s*/, defaultValue: number[] = []) {
    const value = this.getString(key).trim();
    if (!value) return defaultValue;

    const parsedValues: number[] = [];
    for (const entry of value.split(separator)) {
      if (!entry) return defaultValue;
      const parsed = this.parseNumber(entry);
      if (parsed === undefined) {
        console.warn(`Invalid value for key ${key}. "${entry}" is not a valid number or percentage string.`);
        return defaultValue;
      }
      parsedValues.push(parsed);
    }

    return parsedValues;
  }

  getFixedArray(key: string, separator: string | RegExp = /,\s*/, defaultValue: number[] = []) {
    return this.getNumberArray(key, separator, defaultValue).map((value) => this.toFixedPointPrecision(value));
  }

  getEnum<T extends Record<string, unknown>>(
    key: string,
    enumObject: T,
    defaultValue: T[keyof T],
    ignoreCase = false,
  ) {
    const value = this.getString(key).trim();
    if (!value) return defaultValue;

    let parsed: T[keyof T] | undefined;
    if (ignoreCase) {
      const names = Object.getOwnPropertyNames(enumObject);
      const name = names.find((name) => name.toLowerCase() === value.toLowerCase());
      if (name) parsed = enumObject[name as keyof T];
    } else if (enumObject.hasOwnProperty(value)) parsed = enumObject[value as keyof T];

    return parsed === undefined
      ? (console.warn(`Invalid value for key "${key}". "${value}" is not an accepted enum value.`), defaultValue)
      : parsed;
  }

  getEnumNumeric(key: string, enumObject: Record<string, unknown>, defaultValue: number) {
    const value = this.getString(key).trim();
    if (!value) return defaultValue;

    let parsed: number | undefined;
    if (Number.isInteger(parseInt(value, 10)) && enumObject.hasOwnProperty(value)) parsed = parseInt(value, 10);

    return parsed === undefined
      ? (console.warn(`Invalid value for key "${key}". "${value}" is not an accepted enum value.`), defaultValue)
      : parsed;
  }

  getEnumArray<T extends Record<string, unknown>>(
    key: string,
    enumObject: T,
    separator: string | RegExp = /,\s*/,
    defaultValue: Array<T[keyof T]> = [],
    ignoreCase = false,
  ) {
    const value = this.getString(key).trim();
    if (!value) return defaultValue;

    const parsedValues: Array<T[keyof T]> = [];
    for (const entry of value.split(separator)) {
      if (!entry) return defaultValue;

      let accepted = false;
      if (ignoreCase) {
        const names = Object.getOwnPropertyNames(enumObject);
        const name = names.find((name) => name.toLowerCase() === entry.toLowerCase());
        if (name) {
          parsedValues.push(enumObject[name as keyof T]);
          accepted = true;
        }
      } else if (enumObject.hasOwnProperty(entry)) {
        parsedValues.push(enumObject[entry as keyof T]);
        accepted = true;
      }

      if (!accepted) {
        console.warn(`Invalid value "${entry}" for key "${key}".`);
        return defaultValue;
      }
    }

    return parsedValues;
  }

  getHighestNumericIndex() {
    let highestIndex = 0;
    let parsedIndex: number;
    this.entries.forEach((_value, key) => {
      parsedIndex = parseInt(key, 10);
      if (parsedIndex > highestIndex) highestIndex = parsedIndex;
    });
    return highestIndex;
  }

  isNumericIndexArray() {
    return this.getHighestNumericIndex() > 0 || this.has('0');
  }

  getConcatenatedValues() {
    let result = '';
    for (const value of this.entries.values()) {
      if (typeof value === 'string') result += value;
    }
    return result;
  }

  toString(parentName?: string): string {
    const lines: string[] = [];
    const sectionName = (parentName ? parentName + '.' : '') + this.name;
    lines.push(`[${sectionName}]`);
    for (const [key, value] of this.entries) {
      if (Array.isArray(value)) {
        for (const item of value) lines.push(key + '[]=' + item);
      } else {
        lines.push(key + '=' + value);
      }
    }
    return lines.push(''), lines.join('\r\n') + [...this.sections.values()].map((section) => section.toString(sectionName)).join('\r\n');
  }

  mergeWith(section: IniSection) {
    if (this.isNumericIndexArray()) {
      let nextIndex = this.getHighestNumericIndex() + 1;
      section.entries.forEach((value, key) => {
        if (!Number.isNaN(Number(key)) && !Array.isArray(value)) this.set((nextIndex++).toString(), value);
      });
    } else {
      section.entries.forEach((value, key) => {
        this.set(key, Array.isArray(value) ? [...value] : value);
      });
    }

    section.sections.forEach((childSection, key) => {
      const targetSection = this.getOrCreateSection(key);
      targetSection.mergeWith(childSection);
    });
  }

  getOrCreateSection(name: string) {
    let section = this.sections.get(name);
    if (!section) {
      section = new IniSection(name);
      this.sections.set(name, section);
    }
    return section;
  }

  getSection(name: string) {
    return this.sections.get(name);
  }

  getOrderedSections() {
    return [...this.sections.values()];
  }
}
