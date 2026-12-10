import * as React from 'react';
import { WolConnection } from '../../../../../network/WolConnection';
import { CONTENT_SAFETY_CHAT_NOTICE, isContentSafetyMode } from '../../../../../util/contentSafety';
import { Dialog } from '../../../../component/Dialog';

export interface CreateGameBoxProps {
  strings: StringLookup;
  viewport: ScreenRect;
  onSubmit(roomDescription: string, password: string, observe: boolean): void;
  onDismiss?(): void;
}

let __export_CreateGameBox: (props: CreateGameBoxProps) => React.ReactElement;
__export_CreateGameBox = ({ strings: e, viewport: t, onSubmit: i, onDismiss: r }) => {
  let [s, a] = React.useState(!1),
    [n, o] = React.useState(''),
    l = React.useRef<HTMLInputElement>(null),
    c = React.useRef<HTMLButtonElement>(null),
    [h, u] = React.useState(!1),
    d = React.useRef<HTMLInputElement>(null);
  const safetyMode = isContentSafetyMode();
  return React.createElement(
    Dialog,
    {
      className: 'login-box create-game-box',
      hidden: s,
      viewport: t,
      buttons: [
        {
          label: e.get('GUI:Ok'),
          onClick: () => c.current?.click(),
        },
        {
          label: e.get('GUI:Cancel'),
          onClick: () => {
            (a(!0), r?.());
          },
        },
      ],
      zIndex: 100,
    },
    React.createElement(
      'form',
      {
        onSubmit: (e: React.FormEvent) => {
          (e.preventDefault(), a(!0), i(safetyMode ? '' : n, h ? l.current!.value : '', d.current!.checked));
        },
        autoComplete: 'off',
      },
      safetyMode
        ? React.createElement(
            'div',
            {
              className: 'field content-safety-notice',
              style: { color: 'yellow', fontSize: '12px', marginBottom: '8px' },
            },
            CONTENT_SAFETY_CHAT_NOTICE,
          )
        : React.createElement(
            'div',
            {
              className: 'field',
            },
            React.createElement('label', null, e.get('GUI:RoomDesc')),
            React.createElement('input', {
              name: 'roomname',
              type: 'text',
              value: n,
              maxLength: WolConnection.MAX_ROOM_DESC_LEN,
              onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                o(e.target.value);
              },
            }),
          ),
      React.createElement(
        'div',
        {
          className: 'field',
        },
        React.createElement('label', null, e.get('GUI:Password')),
        React.createElement('input', {
          name: 'enablepass',
          type: 'checkbox',
          checked: h,
          onChange: () => {
            u(!h);
          },
        }),
        React.createElement('input', {
          name: 'lobbypass',
          type: 'password',
          autoComplete: 'off',
          'data-lpignore': 'true',
          ref: l,
          disabled: !h,
          required: h,
        }),
      ),
      React.createElement(
        'div',
        {
          className: 'field',
        },
        React.createElement('label', null, e.get('GUI:Observe')),
        React.createElement('input', {
          type: 'checkbox',
          name: 'test',
          ref: d,
        }),
      ),
      React.createElement('button', {
        type: 'submit',
        ref: c,
        style: {
          visibility: 'hidden',
        },
      }),
    ),
  );
};
export { __export_CreateGameBox as CreateGameBox };
