import * as React from 'react';
import type { ModMeta } from './ModMeta';
import { ModStatus } from './ModStatus';

export interface ModDetailsPaneProps {
  modDetails: ModMeta;
  modLoaded: boolean;
  modStatus: ModStatus;
  strings: StringLookup;
}

const h = new Map<ModStatus, string>([
  [ModStatus.Installed, 'GUI:ModStatusInstalled'],
  [ModStatus.UpdateAvailable, 'GUI:ModStatusUpdateAvail'],
  [ModStatus.NotInstalled, 'GUI:ModStatusNotInstalled'],
]);

let __export_ModDetailsPane: (props: ModDetailsPaneProps) => React.ReactElement;
__export_ModDetailsPane = ({
  modDetails: { supported: e, name: t, description: i, authors: r, version: s, website: a },
  modLoaded: n,
  modStatus: o,
  strings: l,
}) =>
  React.createElement(
    'div',
    {
      className: 'mod-details',
    },
    React.createElement(
      'table',
      null,
      React.createElement(
        'tbody',
        null,
        React.createElement(
          'tr',
          null,
          React.createElement('td', null, l.get('GUI:ModName'), ':'),
          React.createElement('td', null, t),
        ),
        React.createElement(
          'tr',
          null,
          React.createElement('td', null, l.get('GUI:ModStatus'), ':'),
          React.createElement(
            'td',
            null,
            l.get(h.get(o) ?? 'GUI:Unknown'),
            n ? ', ' + l.get('GUI:ModLoaded') : '',
            e ? '' : ', ' + l.get('GUI:ModUnsupported'),
          ),
        ),
        s &&
          React.createElement(
            'tr',
            null,
            React.createElement('td', null, l.get('GUI:ModVersion'), ':'),
            React.createElement('td', null, s),
          ),
        i &&
          React.createElement(
            'tr',
            null,
            React.createElement('td', null, l.get('GUI:ModDescription'), ':'),
            React.createElement(
              'td',
              {
                className: 'mod-desc',
              },
              i,
            ),
          ),
        r &&
          React.createElement(
            'tr',
            null,
            React.createElement('td', null, l.get('GUI:ModAuthor'), ':'),
            React.createElement('td', null, r.join(', ')),
          ),
        a &&
          React.createElement(
            'tr',
            null,
            React.createElement('td', null, l.get('GUI:ModWebsite'), ':'),
            React.createElement(
              'td',
              null,
              React.createElement(
                'a',
                {
                  href: a,
                  rel: 'nofollow noopener',
                  target: '_blank',
                },
                a,
              ),
            ),
          ),
      ),
    ),
  );
export { __export_ModDetailsPane as ModDetailsPane };
