import * as React from 'react';

export type ReportBugProps = { strings: StringLookup; discordUrl: string };

let __export_ReportBug: (props: ReportBugProps) => React.ReactElement;
__export_ReportBug = ({ strings, discordUrl }) =>
  React.createElement(
    'div',
    null,
    strings.get('TS:ReportBugDesc'),
    React.createElement('br', null),
    React.createElement('br', null),
    React.createElement(
      'a',
      {
        target: '_blank',
        rel: 'noopener noreferrer',
        href: discordUrl,
      },
      strings.get('TS:ReportBugLink'),
    ),
  );
export { __export_ReportBug as ReportBug };
