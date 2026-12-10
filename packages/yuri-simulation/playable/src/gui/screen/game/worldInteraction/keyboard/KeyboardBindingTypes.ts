import type { KeyboardShortcut } from '../../../options/component/getHumanReadableKey';
import type { KeyCommandTypeValue } from './KeyCommandType';

export interface KeyboardBindingStore {
  getCommandType(shortcut: KeyboardShortcut): KeyCommandTypeValue | undefined;
  getHotKey(command: KeyCommandTypeValue): KeyboardShortcut | undefined;
  changeHotKey(command: KeyCommandTypeValue, shortcut: KeyboardShortcut | undefined): void;
  resetAndReload(): Promise<void>;
  save(): Promise<void>;
}
