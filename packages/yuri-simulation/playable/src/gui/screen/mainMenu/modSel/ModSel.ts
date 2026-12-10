import React from 'react';
import { List, ListItem } from '../../../component/List';
import { ModDetailsPane } from './ModDetailsPane';
import type { Mod } from './Mod';

export interface ModSelProps {
  strings: StringLookup;
  mods: Mod[] | undefined;
  activeMod: Mod | undefined;
  selectedMod: Mod | undefined;
  onSelectMod(mod: Mod, shouldLoad?: boolean): void;
}

let __export_ModSel: (props: ModSelProps) => React.ReactElement;
__export_ModSel = ({ strings: i, mods: e, activeMod: r, selectedMod: s, onSelectMod: a }) => {
  const n = React.useRef<HTMLDivElement | null>(null);
  return (
    React.useEffect(() => {
      n.current?.scrollIntoView();
    }, []),
    React.createElement(
      'div',
      {
        className: 'mod-sel-form',
      },
      React.createElement(
        List,
        {
          title: i.get('GUI:SelectMod'),
          className: 'mod-list',
        },
        e
          ? e.map((e) => {
              var t = e.id === s?.id;
              return React.createElement(
                ListItem,
                {
                  key: e.id,
                  selected: t,
                  innerRef: t ? n : null,
                  onClick: () => a(e),
                  onDoubleClick: () => a(e, !0),
                  style: {
                    display: 'flex',
                  },
                },
                React.createElement(
                  'div',
                  {
                    className: 'mod-name',
                  },
                  (e === r ? '✔ ' : '') +
                    e.name +
                    (e.supported ? '' : ` (${i.get('GUI:ModUnsupported').toUpperCase()})`),
                ),
              );
            })
          : React.createElement(
              ListItem,
              {
                style: {
                  textAlign: 'center',
                },
              },
              i.get('GUI:LoadingEx'),
            ),
      ),
      s &&
        React.createElement(ModDetailsPane, {
          modLoaded: r === s,
          modStatus: s.status,
          modDetails: s.meta,
          strings: i,
        }),
    )
  );
};
export { __export_ModSel as ModSel };
