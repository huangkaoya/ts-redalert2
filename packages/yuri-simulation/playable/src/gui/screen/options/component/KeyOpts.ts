import * as __dep0 from 'react';
import * as __dep1 from './configurableCmds';
import * as __dep2 from '../../../component/List';
import * as __dep3 from './PressKeyInput';
import * as __dep4 from './getHumanReadableKey';
import * as __dep5 from '../../game/worldInteraction/keyboard/KeyboardHandler';
import type { ConfigurableCommandText } from './configurableCmds';
import type { KeyboardShortcut } from './getHumanReadableKey';
import type { KeyboardBindingStore } from '../../game/worldInteraction/keyboard/KeyboardBindingTypes';
import type { KeyCommandTypeValue } from '../../game/worldInteraction/keyboard/KeyCommandType';

let __export_KeyOpts;
interface KeyOptsProps {
  strings: StringLookup;
  keyBinds: KeyboardBindingStore;
  onResetAll?(): Promise<void>;
  onHotKeyChange?(command: KeyCommandTypeValue, shortcut: KeyboardShortcut | undefined): void;
}

let T: typeof __dep0 & { default: typeof __dep0 };
let v: typeof __dep1;
let b: typeof __dep2;
let S: typeof __dep3;
let w: typeof __dep4;
let E: typeof __dep5;
(function (e: typeof __dep0 & { default: typeof __dep0 }) {
  T = e;
})(__dep0 as typeof __dep0 & { default: typeof __dep0 });
(function (e: typeof __dep1) {
  v = e;
})(__dep1);
(function (e: typeof __dep2) {
  b = e;
})(__dep2);
(function (e: typeof __dep3) {
  S = e;
})(__dep3);
(function (e: typeof __dep4) {
  w = e;
})(__dep4);
(function (e: typeof __dep5) {
  E = e;
})(__dep5);
__export_KeyOpts = ({ strings: t, keyBinds: i, onResetAll: e, onHotKeyChange: r }: KeyOptsProps): __dep0.ReactElement => {
  let [s, a] = T.useState<KeyCommandTypeValue | undefined>(),
    [n, o] = T.useState<KeyCommandTypeValue | undefined>(),
    [l, c] = T.useState<KeyboardShortcut | undefined>(),
    [h, u] = T.useState(0),
    [d, g] = T.useState<string | undefined>();
  const p = (e: ConfigurableCommandText): string => ('function' == typeof e ? e(t) : t.get(e));
  let m = s && v.configurableCmds.has(s) ? v.configurableCmds.get(s)?.desc : void 0;
  var f = m ? ('function' == typeof m ? m(t) : t.get(m)) : void 0,
    y = s ? i.getHotKey(s) : void 0;
  return T.default.createElement(
    'div',
    {
      className: 'opts key-opts',
    },
    T.default.createElement(
      'div',
      {
        className: 'key-opts-list',
      },
      T.default.createElement(
        'div',
        {
          className: 'key-opts-left',
        },
        T.default.createElement(
          b.List,
          {
            title: t.get('GUI:Commands'),
            className: 'key-list',
          },
          [...v.configurableCmds].map(([e, { label: t }]) =>
            T.default.createElement(
              b.ListItem,
              {
                key: e,
                selected: s === e,
                onClick: () =>
                  ((e) => {
                    (a(e), o(void 0), u(h + 1), g(void 0));
                  })(e),
              },
              p(t),
            ),
          ),
        ),
      ),
      T.default.createElement(
        'div',
        {
          className: 'key-opts-right',
        },
        T.default.createElement(
          'fieldset',
          {
            className: 'key-opts-desc-container',
          },
          T.default.createElement('legend', null, t.get('GUI:Description')),
          T.default.createElement(
            'div',
            {
              className: 'key-opts-desc',
            },
            f,
          ),
        ),
      ),
    ),
    T.default.createElement(
      'div',
      {
        className: 'key-opts-assigns',
      },
      T.default.createElement(
        'div',
        {
          className: 'key-opts-cur-assign',
        },
        T.default.createElement(
          'div',
          {
            className: 'key-opts-left',
            'data-r-tooltip': t.get('STT:KeyboardLabelAssigned'),
          },
          T.default.createElement(
            'div',
            {
              className: 'key-opts-cur-assign-label',
            },
            t.get('GUI:CurrentShortcut'),
          ),
          T.default.createElement(
            'div',
            {
              className: 'key-opts-cur-assign-value',
            },
            y && w.getHumanReadableKey(y),
          ),
        ),
        T.default.createElement(
          'div',
          {
            className: 'key-opts-right',
          },
          d,
        ),
      ),
      T.default.createElement(
        'div',
        {
          className: 'key-opts-ch-assign',
        },
        T.default.createElement(
          'div',
          {
            className: 'key-opts-left',
          },
          T.default.createElement(
            'div',
            {
              className: 'key-opts-ch-assign-label',
            },
            t.get('GUI:PressShortcut'),
          ),
          T.default.createElement(S.PressKeyInput, {
            key: h,
            onChange: (e: KeyboardShortcut | undefined) => {
              (o(e ? i.getCommandType(e) : void 0), c(e), g(void 0));
            },
            tooltip: t.get('STT:KeyboardEditEntry'),
          }),
          T.default.createElement(
            'div',
            {
              className: 'key-opts-ch-assign-current',
            },
            T.default.createElement('div', null, t.get('GUI:CurAssignedTo')),
            T.default.createElement(
              'div',
              null,
              n && v.configurableCmds.has(n) ? p(v.configurableCmds.get(n)!.label) : '',
            ),
          ),
        ),
        T.default.createElement(
          'div',
          {
            className: 'key-opts-right',
          },
          T.default.createElement(
            'button',
            {
              className: 'dialog-button',
              disabled: !s,
              onClick: () => {
                if (s) {
                  if (l && (l.shiftKey || l.ctrlKey || l.altKey || l.metaKey)) {
                    if (E.KeyboardHandler.anyModifierCommands.includes(s)) return void g(t.get('Error:CannotMap'));
                    var e = i.getCommandType({
                      keyCode: l.keyCode,
                      altKey: !1,
                      ctrlKey: !1,
                      shiftKey: !1,
                      metaKey: !1,
                    });
                    if (void 0 !== e && E.KeyboardHandler.anyModifierCommands.includes(e))
                      return void g(t.get('Error:CannotRemap'));
                  }
                  (r?.(s, l), o(void 0), c(void 0), u(h + 1), g(void 0));
                }
              },
              'data-r-tooltip': t.get('STT:KeyboardButtonAssign'),
            },
            t.get('GUI:Assign'),
          ),
          T.default.createElement(
            'button',
            {
              className: 'dialog-button',
              onClick: async () => {
                (a(void 0), o(void 0), c(void 0), g(void 0), await e?.(), u(h + 1));
              },
              'data-r-tooltip': t.get('STT:KeyboardButtonResetAll'),
            },
            t.get('GUI:ResetAll'),
          ),
        ),
      ),
      T.default.createElement(
        'fieldset',
        {
          className: 'key-opts-ch-assign-warn',
        },
        T.default.createElement('legend', null, t.get('TS:Warning').toLocaleUpperCase()),
        t.get('TS:HotKeyFSWarning'),
      ),
    ),
  );
};
export { __export_KeyOpts as KeyOpts };
