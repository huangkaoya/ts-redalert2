import * as React from 'react';
import { formatDisplayNickname } from '../../util/nicknameCodec';
import { Dialog } from './Dialog';

export interface PartyInviteDialogProps {
  inviterName: string;
  strings: StringLookup;
  showPreventionCheckbox?: boolean;
  viewport: ScreenRect;
  onAccept(): void;
  onDecline(preventFutureInvites: boolean): void;
}

let __export_PartyInviteDialog: (props: PartyInviteDialogProps) => React.ReactElement;
__export_PartyInviteDialog = ({
  inviterName: e,
  strings: t,
  showPreventionCheckbox: i = !1,
  viewport: r,
  onAccept: s,
  onDecline: a,
}) => {
  const [n, o] = React.useState(!1),
    [l, c] = React.useState(!1);
  return React.createElement(
    Dialog,
    {
      hidden: n,
      viewport: r,
      zIndex: 100,
      buttons: [
        {
          label: t.get('GUI:PartyInviteAccept'),
          disabled: i && l,
          onClick: () => {
            (o(!0), s());
          },
        },
        {
          label: t.get('GUI:PartyInviteDecline'),
          onClick: () => {
            (o(!0), a(l));
          },
        },
      ],
    },
    React.createElement(
      'div',
      null,
      React.createElement(
        'div',
        {
          style: {
            marginBottom: i ? '12px' : '0',
          },
        },
        t.get('GUI:PartyInviteReceived', formatDisplayNickname(e)),
      ),
      i &&
        React.createElement(
          'label',
          {
            style: {
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              marginBottom: '8px',
            },
          },
          React.createElement('input', {
            type: 'checkbox',
            checked: l,
            onChange: (e: React.ChangeEvent<HTMLInputElement>) => c(e.target.checked),
            style: {
              marginRight: '8px',
              cursor: 'pointer',
            },
          }),
          React.createElement(
            'span',
            {
              style: {
                fontSize: '12px',
                color: 'yellow',
              },
            },
            t.get('GUI:PartyInvitePrevent', 60),
          ),
        ),
    ),
  );
};
export { __export_PartyInviteDialog as PartyInviteDialog };
