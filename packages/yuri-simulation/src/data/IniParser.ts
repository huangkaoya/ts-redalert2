import type { IniJsonObject } from './IniSection';

export class IniParser {
  parse(text: string) {
    const result: IniJsonObject = {};
    let currentSection = result;
    const linePattern = /^\[([^\]]*)\]\s*$|^([^=]+)(=(.*))?$/i;
    const lines = text.split(/[\r\n]+/g);

    lines.forEach((line) => {
      if (!line || line.match(/^\s*[;#]/)) return;

      const match = line.replace(/]\s*(\/\/|;|#).*$/, ']').match(linePattern);
      if (!match) return;

      if (match[1] !== undefined) {
        const sectionName = this.unsafe(match[1]);
        currentSection = (result[sectionName] = result[sectionName] || {}) as IniJsonObject;
        return;
      }

      let key = this.unsafe(match[2]);
      const value = match[3] ? this.unsafe(match[4] || '') : '';

      if (key.length > 2 && key.slice(-2) === '[]') {
        key = key.substring(0, key.length - 2);
        if (currentSection[key]) {
          if (!Array.isArray(currentSection[key])) currentSection[key] = [currentSection[key] as string];
        } else {
          currentSection[key] = [];
        }
      }

      const existingValue = currentSection[key];
      if (Array.isArray(existingValue)) {
        existingValue.push(value);
      } else {
        currentSection[key] = value;
      }
    });

    Object.keys(result)
      .filter((key) => {
        if (!result[key] || typeof result[key] !== 'object' || Array.isArray(result[key])) return false;
        const path = this.dotSplit(key);
        let parent = result;
        const leaf = path.pop()!;
        const unescapedLeaf = leaf.replace(/\\\./g, '.');

        path.forEach((pathPart) => {
          if (!parent[pathPart] || typeof parent[pathPart] !== 'object') parent[pathPart] = {};
          parent = parent[pathPart] as IniJsonObject;
        });

        return (parent !== result || unescapedLeaf !== leaf) && ((parent[unescapedLeaf] = result[key]), true);
      })
      .forEach((key) => {
        delete result[key];
      });

    return result;
  }

  dotSplit(value: string) {
    return value
      .replace(/\x01/g, '\x02LITERAL\\1LITERAL\x02')
      .replace(/\\\./g, '\x01')
      .split(/\./)
      .map((part) => part.replace(/\x01/g, '\\.').replace(/\x02LITERAL\\1LITERAL\x02/g, '\x01'));
  }

  isQuoted(value: string) {
    return (
      (value.charAt(0) === '"' && value.slice(-1) === '"') ||
      (value.charAt(0) === "'" && value.slice(-1) === "'")
    );
  }

  unsafe(value: string) {
    value = (value || '').trim();
    if (this.isQuoted(value)) return value.substr(1, value.length - 2);

    let escaped = false;
    let result = '';
    for (let i = 0, length = value.length; i < length; i++) {
      const char = value.charAt(i);
      if (escaped) {
        if ('\\;#'.indexOf(char) !== -1) result += char;
        else result += '\\' + char;
        escaped = false;
      } else {
        // Westwood INI values may contain an ordinary '#'. Established Mods
        // use it in names such as "Nimitz attack #1"; treating it as an
        // inline comment truncates the remaining comma-delimited AITrigger
        // fields. A leading '#' line is still ignored by parse(), while ';'
        // remains the native inline-comment delimiter. Keep accepting \# as
        // a legacy escape through the escaped branch above.
        if (char === ';') break;
        if (char === '\\') escaped = true;
        else result += char;
      }
    }

    if (escaped) result += '\\';
    result = result.trim();
    return result;
  }
}
