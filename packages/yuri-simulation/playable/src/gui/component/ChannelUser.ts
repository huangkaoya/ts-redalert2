import classNames from 'classnames';
import React, { useState } from 'react';
import type { WolUser } from '../../network/WolConnection';
import type { PlayerProfile } from '../../network/ladder/PlayerProfile';
import { formatDisplayNickname } from '../../util/nicknameCodec';
import { RankIndicator, RANK_LABELS } from '../screen/mainMenu/lobby/component/RankIndicator';
import { ChannelOpIndicator } from './ChannelOpIndicator';
import { PlayerContextMenu, type PlayerContextMenuItem } from './PlayerContextMenu';

export interface ChannelUserMenuItem {
  label: React.ReactNode;
  onClick(user: WolUser): void;
}

export interface ChannelUserProps {
  user: WolUser;
  playerProfile: PlayerProfile | undefined;
  strings: StringLookup;
  menuItems: ChannelUserMenuItem[];
  localUsername: string | undefined;
}

let __export_ChannelUser: (props: ChannelUserProps) => React.ReactElement;
__export_ChannelUser = ({ user: t, playerProfile: e, strings: i, menuItems: r, localUsername: s }) => {
  const [a, n] = useState(!1),
    o = t.name === s,
    displayName = formatDisplayNickname(t.name);
  let l = displayName;
  (t.operator && (l += ' : ' + i.get('TXT_OPER')),
    (l += void 0 !== e?.rank ? ' : ' + i.get(RANK_LABELS.get(e.rankType)!) : ' : ' + i.get('TXT_UNRANKED')));
  const c: PlayerContextMenuItem[] = r.map((e) => ({
    label: e.label,
    onClick: () => {
      (e.onClick(t), n(!1));
    },
  }));
  return React.createElement(
    'div',
    {
      className: classNames('player', {
        operator: t.operator,
        disabled: t.inGame,
        'menu-open': a,
      }),
      'data-r-tooltip': l,
      onClick: (e) => {
        (e.preventDefault(), e.stopPropagation(), o || n(!0));
      },
      onContextMenu: (e) => {
        (e.preventDefault(), e.stopPropagation(), o || n(!0));
      },
    } as React.HTMLAttributes<HTMLDivElement>,
    React.createElement(ChannelOpIndicator, {
      operator: t.operator as boolean,
    }),
    React.createElement(RankIndicator, {
      playerProfile: e,
      strings: i,
    }),
    React.createElement(
      'span',
      {
        className: 'player-name-wrapper',
      },
      React.createElement(
        'span',
        {
          className: 'player-name',
        },
        displayName,
      ),
      !o &&
        0 < c.length &&
        React.createElement(
          React.Fragment,
          null,
          React.createElement(
            'span',
            {
              className: 'player-menu-icon',
            },
            '▼',
          ),
          a &&
            React.createElement(PlayerContextMenu, {
              items: c,
              onClose: () => n(!1),
            }),
        ),
    ),
  );
};
export { __export_ChannelUser as ChannelUser };
