import React from 'react';

export interface ModDownloadPromptProps {
  url?: string;
  sizeMb: number;
  isUpdate: boolean;
  strings: StringLookup;
  onClick: React.MouseEventHandler<HTMLAnchorElement>;
}

let __export_ModDownloadPrompt: (props: ModDownloadPromptProps) => React.ReactElement;
__export_ModDownloadPrompt = ({ url: e, sizeMb: t, isUpdate: i, strings: r, onClick: s }) =>
  React.createElement(
    'div',
    null,
    i &&
      React.createElement(
        'p',
        {
          style: {
            marginTop: 0,
          },
        },
        r.get('GUI:ModUpdateAvail'),
      ),
    React.createElement('p', null, r.get('GUI:ManualDownloadModPrompt')),
    React.createElement(
      'a',
      {
        href: e,
        rel: 'nofollow noopener',
        target: '_blank',
        onClick: s,
      },
      e,
    ),
    React.createElement('br', null),
    React.createElement('br', null),
    React.createElement('em', null, r.get('ts:gameres_download_size', t)),
  );
export { __export_ModDownloadPrompt as ModDownloadPrompt };
