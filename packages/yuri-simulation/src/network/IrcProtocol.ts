export class IrcProtocol {
  static MAX_CHANNELNAME_LEN = 30;

  static escapeChannelName(channelName: string): string {
    return channelName
      .split('')
      .map((char) => {
        switch (char) {
          case ' ':
            return '_';
          case '%':
            return '%%';
          case '_':
            return '%_';
          case '\b':
            return '%b';
          case '\n':
            return '%n';
          case '\r':
            return '%r';
          case ':':
            return '%=';
          case ',':
            return '%-';
          default:
            return char;
        }
      })
      .join('');
  }

  static unescapeChannelName(channelName: string): string {
    const chars = channelName.split('');
    let result = '';
    let index = 0;

    while (index < chars.length) {
      const char = chars[index++];
      let decoded: string;
      if (char === '%') {
        const escaped = chars[index++];
        decoded =
          escaped === 'b'
            ? '\b'
            : escaped === 'n'
              ? '\n'
              : escaped === 'r'
                ? '\r'
                : escaped === '='
                  ? ':'
                  : escaped === '-'
                    ? ','
                    : (escaped ?? '');
      } else {
        decoded = char === '_' ? ' ' : char;
      }
      result += decoded;
    }

    return result;
  }
}
