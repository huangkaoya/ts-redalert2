import * as React from 'react';
import { Replay } from '../../../network/gamestate/Replay';
import { Dialog } from '../../component/Dialog';

export interface KeepReplayBoxProps {
  defaultName: string;
  strings: StringLookup;
  viewport: ScreenRect;
  onSubmit(name: string): void;
  onDismiss?(): void;
}

let __export_KeepReplayBox: (props: KeepReplayBoxProps) => React.ReactElement;
__export_KeepReplayBox = ({ defaultName: e, strings: t, viewport: i, onSubmit: r, onDismiss: s }) => {
  let a = React.useRef<HTMLInputElement>(null),
    [n, o] = React.useState(!1);
  React.useEffect(() => {
    setTimeout(() => {
      (a.current?.focus(), a.current?.setSelectionRange(0, a.current.value.length));
    }, 50);
  }, []);
  var l = (e?: React.FormEvent) => {
    e && e.preventDefault();
    var t = a.current!.value;
    t && (o(!0), r(t));
  };
  return React.createElement(
    Dialog,
    {
      className: 'keep-replay-box',
      hidden: n,
      viewport: i,
      zIndex: 100,
      buttons: [
        {
          label: t.get('GUI:Ok'),
          onClick: l,
        },
        {
          label: t.get('GUI:Cancel'),
          onClick: () => {
            (o(!0), s?.());
          },
        },
      ],
    },
    React.createElement(
      'form',
      {
        onSubmit: l,
      },
      React.createElement(
        'div',
        {
          className: 'field',
        },
        React.createElement('label', null, t.get('GUI:ReplayNamePrompt')),
        React.createElement('input', {
          type: 'text',
          name: 'replayname',
          autoComplete: 'off',
          ref: a,
          defaultValue: e,
          maxLength: Replay.maxNameLength,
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
export { __export_KeepReplayBox as KeepReplayBox };
