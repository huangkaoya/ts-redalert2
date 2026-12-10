import React from 'react';

const URL_PATTERN = /(\[(?:[^\]]+)\]\((?:https?:\/\/[^\s]+|mailto:[^\s]+)\))|(https?:\/\/[^\s]+|mailto:[^\s]+)/g;
const MARKDOWN_URL_PATTERN = /^\[([^\]]+)\]\((https?:\/\/[^\s]+|mailto:[^\s]+)\)$/;

let __export_ReactFormat: typeof i;
class i {
  static formatMultiline(text: string, formatLine: (line: string) => React.ReactNode): React.ReactNode[] {
    return text.split(/\n/g).map((line, index) =>
      index
        ? React.createElement(
            React.Fragment,
            { key: index },
            React.createElement('br', null),
            formatLine(line),
          )
        : formatLine(line),
    );
  }

  static formatUrls(text: string): React.ReactElement {
    return React.createElement(
      React.Fragment,
      null,
      text
        .split(URL_PATTERN)
        .filter(Boolean)
        .map((part, index) => {
          if (!URL_PATTERN.test(part)) return part;
          let label: string;
          let href: string;
          const match = part.match(MARKDOWN_URL_PATTERN);
          match ? ([, label, href] = match) : (label = href = part);
          return React.createElement(
            'a',
            {
              key: index,
              href,
              rel: 'noopener noreferrer',
              target: '_blank',
            },
            label,
          );
        }),
    );
  }
}
__export_ReactFormat = i;
export { __export_ReactFormat as ReactFormat };
