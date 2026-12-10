import * as React from 'react';
import { Dialog } from './Dialog';

export interface PromptDialogProps {
  viewport: ScreenRect;
  promptText: string;
  submitLabel: string;
  cancelLabel: string;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  onSubmit(value: string): void;
  onDismiss?(): void;
}

let __export_PromptDialog: (props: PromptDialogProps) => React.ReactElement;
__export_PromptDialog = ({
  viewport: e,
  promptText: t,
  submitLabel: i,
  cancelLabel: r,
  inputProps: s,
  onSubmit: a,
  onDismiss: n,
}) => {
  let o = React.useRef<HTMLInputElement>(null),
    [l, c] = React.useState(!1);
  React.useEffect(() => {
    setTimeout(() => {
      o.current?.focus();
    }, 50);
  }, []);
  var h = (e?: React.FormEvent) => {
    (e && e.preventDefault(), c(!0), a(o.current!.value));
  };
  return React.createElement(
    Dialog,
    {
      className: 'prompt-box',
      hidden: l,
      viewport: e,
      zIndex: 100,
      buttons: [
        {
          label: i,
          onClick: h,
        },
        {
          label: r,
          onClick: () => {
            (c(!0), n?.());
          },
        },
      ],
    },
    React.createElement(
      'form',
      {
        onSubmit: h,
        autoComplete: 'off',
      },
      React.createElement(
        'div',
        {
          className: 'field',
        },
        React.createElement(
          'label',
          null,
          t.split(/\r?\n/).map((e, t) =>
            React.createElement(
              React.Fragment,
              {
                key: t,
              },
              t ? React.createElement('br', null) : null,
              e,
            ),
          ),
        ),
        React.createElement('input', {
          name: 'promptvalue',
          type: 'text',
          autoComplete: 'off',
          'data-lpignore': 'true',
          ref: o,
          ...s,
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
export { __export_PromptDialog as PromptDialog };
