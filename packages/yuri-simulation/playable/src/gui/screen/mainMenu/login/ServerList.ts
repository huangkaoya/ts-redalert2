import React from 'react';
import type { ServerRegion } from '../../../../network/ServerRegions';
import { List, ListItem } from '../../../component/List';

export interface ServerListProps {
  regionId: string | undefined;
  regions: ServerRegion[];
  pings: ReadonlyMap<ServerRegion, number | undefined>;
  strings: StringLookup;
  onChange(regionId: string): void;
  onDoubleClick?(regionId: string): void;
}

let __export_ServerList: (props: ServerListProps) => React.ReactElement;
__export_ServerList = ({ regionId: r, regions: e, pings: s, strings: a, onChange: n, onDoubleClick: o }) =>
  React.createElement(
    List,
    {
      className: 'server-list',
    },
    e.map((e) => {
      var t = s.get(e);
      let i = !e.available || (s.has(e) && void 0 === t);
      return React.createElement(
        ListItem,
        {
          key: e.id,
          selected: e.id === r && !i,
          disabled: i,
          onClick: () => !i && n(e.id),
          onDoubleClick: () => !i && o?.(e.id),
        },
        React.createElement(
          'span',
          {
            className: 'label',
          },
          e.label,
        ),
        React.createElement(
          'span',
          {
            className: 'ping',
          },
          i
            ? React.createElement(
                'span',
                {
                  className: 'offline-text',
                },
                a.get('TS:ServerOffline'),
              )
            : void 0 !== t &&
                React.createElement(
                  'span',
                  {
                    className: 'online-text',
                  },
                  a.get('TS:ServerOnline'),
                ),
        ),
      );
    }),
  );
export { __export_ServerList as ServerList };
