import { getKeyName } from '../../../../util/keyNames';
import { isIpad, isMac } from '../../../../util/userAgent';

export type KeyboardShortcut = Pick<KeyboardEvent, 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'> & { keyCode?: number };

let __export_getHumanReadableKey: (shortcut: KeyboardShortcut) => string;
__export_getHumanReadableKey = (shortcut) => {
  var isApplePlatform = isMac() || isIpad();
  let keyParts: string[] = [];
  return (
    shortcut.ctrlKey && keyParts.push('Ctrl'),
    shortcut.altKey && keyParts.push(isApplePlatform ? '⌥' : 'Alt'),
    shortcut.shiftKey && keyParts.push('Shift'),
    shortcut.metaKey && keyParts.push(isApplePlatform ? '⌘' : 'Win'),
    void 0 !== shortcut.keyCode ? (keyParts.push(getKeyName(shortcut.keyCode)), keyParts.join('+')) : keyParts.join('+') + '+'
  );
};
export { __export_getHumanReadableKey as getHumanReadableKey };
