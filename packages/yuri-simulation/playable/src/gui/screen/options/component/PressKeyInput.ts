import * as __dep0 from '../../../FullScreen';
import * as __dep1 from 'react';
import * as __dep2 from './getHumanReadableKey';

let __export_PressKeyInput;
import type { KeyboardShortcut } from './getHumanReadableKey';

const ReactRuntime = __dep1 as typeof __dep1 & { default: typeof __dep1 };

interface PressKeyInputProps {
  tooltip: string;
  onChange(shortcut: KeyboardShortcut | undefined): void;
}

const hasModifier = (event: Pick<KeyboardEvent, 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>): boolean =>
  event.shiftKey || event.ctrlKey || event.altKey || event.metaKey;
const isModifierKey = (event: Pick<KeyboardEvent, 'key'>): boolean => ['Alt', 'Control', 'Shift', 'Meta'].includes(event.key);
const blockedKeys = ['Escape', 'Backspace', 'Enter', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '];

__export_PressKeyInput = ({ tooltip: e, onChange: t }: PressKeyInputProps): __dep1.ReactElement => {
  const [i, r] = __dep1.useState<KeyboardShortcut | undefined>();
  const s = (shortcut: KeyboardShortcut | undefined): void => {
    r(shortcut);
    if (!shortcut || shortcut.keyCode !== undefined) t(shortcut);
  };
  const a = i ? __dep2.getHumanReadableKey(i) : '';
  return ReactRuntime.default.createElement('input', {
      type: 'text',
      value: a,
      'data-r-tooltip': e,
      onChange: () => {},
      onKeyDown: (event: __dep1.KeyboardEvent<HTMLInputElement>) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat || event.keyCode > 255) return;
        if (blockedKeys.includes(event.key) || __dep0.FullScreen.isFullScreenHotKey(event)) {
          s(undefined);
          return;
        }
        s({
          shiftKey: event.shiftKey,
          ctrlKey: event.ctrlKey,
          altKey: event.altKey,
          metaKey: event.metaKey,
          keyCode: isModifierKey(event) ? undefined : event.keyCode,
        });
      },
      onKeyUp: (event: __dep1.KeyboardEvent<HTMLInputElement>) => {
        event.preventDefault();
        event.stopPropagation();
        if (
          !event.repeat &&
          event.keyCode <= 255 &&
          i?.keyCode === undefined &&
          isModifierKey(event)
        ) {
          s(
            hasModifier(event)
              ? {
                  shiftKey: event.shiftKey,
                  ctrlKey: event.ctrlKey,
                  altKey: event.altKey,
                  metaKey: event.metaKey,
                  keyCode: undefined,
                }
              : undefined,
          );
        }
      },
      onBlur: () => {
        i && void 0 === i?.keyCode && s(void 0);
      },
    });
};
export { __export_PressKeyInput as PressKeyInput };
