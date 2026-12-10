import React, { useEffect, useRef } from 'react';
import { List, ListItem } from './List';

export interface PlayerContextMenuItem {
  label: React.ReactNode;
  onClick(): void;
}

export interface PlayerContextMenuProps {
  items: PlayerContextMenuItem[];
  onClose(): void;
}

let __export_PlayerContextMenu: (props: PlayerContextMenuProps) => React.ReactElement;
__export_PlayerContextMenu = ({ items: e, onClose: t }) => {
  const i = useRef<HTMLDivElement | null>(null);
  return (
    useEffect(() => {
      const e = (e: MouseEvent) => {
        i.current && !i.current.contains(e.target as Node | null) && t();
      };
      return (document.addEventListener('mousedown', e), () => document.removeEventListener('mousedown', e));
    }, [t]),
    React.createElement(
      List,
      {
        className: 'player-context-menu',
        innerRef: i,
      },
      e.map((t, e) =>
        React.createElement(
          ListItem,
          {
            key: e,
            className: 'player-context-menu-item',
            onClick: (e) => {
              (e.stopPropagation(), t.onClick());
            },
          },
          t.label,
        ),
      ),
    )
  );
};
export { __export_PlayerContextMenu as PlayerContextMenu };
