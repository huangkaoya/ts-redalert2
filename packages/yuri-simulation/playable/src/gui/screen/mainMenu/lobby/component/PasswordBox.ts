import * as React from 'react';
import { Dialog } from '../../../../component/Dialog';

export interface PasswordBoxProps {
  strings: StringLookup;
  viewport: ScreenRect;
  onSubmit(password: string): void;
  onDismiss?(): void;
}

let __export_PasswordBox: (props: PasswordBoxProps) => React.ReactElement;
__export_PasswordBox = ({ strings: e, viewport: t, onSubmit: i, onDismiss: r }) => {
  let s = React.useRef<HTMLInputElement>(null),
    [a, n] = React.useState(!1);
  React.useEffect(() => {
    setTimeout(() => {
      s.current?.focus();
    }, 50);
  }, []);
  var o = (e?: React.FormEvent) => {
    (e && e.preventDefault(), n(!0), i(s.current!.value));
  };
  return React.createElement(
    Dialog,
    {
      className: 'login-box password-box',
      hidden: a,
      viewport: t,
      zIndex: 100,
      buttons: [
        {
          label: e.get('GUI:Ok'),
          onClick: o,
        },
        {
          label: e.get('GUI:Cancel'),
          onClick: () => {
            (n(!0), r?.());
          },
        },
      ],
    },
    React.createElement(
      'form',
      {
        onSubmit: o,
        autoComplete: 'off',
      },
      React.createElement(
        'div',
        {
          className: 'field',
        },
        React.createElement('label', null, e.get('GUI:Password')),
        React.createElement('input', {
          name: 'lobbypass',
          type: 'password',
          autoComplete: 'off',
          'data-lpignore': 'true',
          ref: s,
        }),
      ),
      React.createElement('button', {
        type: 'submit',
        style: {
          visibility: 'hidden',
        },
      }),
    ),
  );
};
export { __export_PasswordBox as PasswordBox };
