import { DataStream } from '../../../../../data/DataStream';
import { IniFile } from '../../../../../data/IniFile';
import { RealFileSystemDir } from '../../../../../data/vfs/RealFileSystemDir';
import { VirtualFile } from '../../../../../data/vfs/VirtualFile';
import { KeyCommandType, type KeyCommandTypeValue } from './KeyCommandType';
import type { KeyboardBindingStore } from './KeyboardBindingTypes';
import type { KeyboardShortcut } from '../../../options/component/getHumanReadableKey';

let __export_KeyBinds: typeof o;

const numpadArrowKeyCodes = new Map<number, number>([
  [98, 40],
  [100, 37],
  [102, 39],
  [104, 38],
]);

class o implements KeyboardBindingStore {
  static iniSection = 'Hotkey';

  private readonly hotKeys = new Map<number, KeyCommandTypeValue>();

  constructor(
    private readonly configDir: RealFileSystemDir | undefined,
    private readonly persistFileName: string,
    private readonly defaultIni: IniFile,
  ) {}

  async load(): Promise<void> {
    this.hotKeys.clear();
    let useDefaults = true;
    let ini: IniFile | undefined;
    try {
      if (this.configDir && (await this.configDir.containsEntry(this.persistFileName))) {
        ini = new IniFile(await this.configDir.openFile(this.persistFileName));
        this.loadHotKeys(ini);
        useDefaults = false;
      }
    } catch (error) {
      console.log(`Failed to load hotkeys from local file "${this.persistFileName}"`, error);
    }
    if (useDefaults) {
      ini = this.defaultIni;
      for (const [command, keyCode] of new Map<KeyCommandTypeValue, number>([
        [KeyCommandType.PreviousObject, 'M'.charCodeAt(0)],
        [KeyCommandType.VeterancyNav, 'Y'.charCodeAt(0)],
        [KeyCommandType.HealthNav, 'U'.charCodeAt(0)],
        [KeyCommandType.FreeMoney, 582],
        [KeyCommandType.BuildCheat, 593],
        [KeyCommandType.ToggleFps, 512 + 'R'.charCodeAt(0)],
        [KeyCommandType.ToggleShroud, 1024 + 'S'.charCodeAt(0)],
      ])) {
        this.addHotKey(command, keyCode);
      }
      this.loadHotKeys(ini);
      this.changeHotKey(KeyCommandType.TogglePersistentTags, 'C'.charCodeAt(0));
    }
    this.addHotKey(KeyCommandType.Scoreboard, 9);
  }

  private async saveIni(ini: IniFile): Promise<void> {
    await this.configDir?.writeFile(
      new VirtualFile(new DataStream().writeString(ini.toString()), this.persistFileName),
    );
  }

  async resetAndReload(): Promise<void> {
    if (this.configDir && (await this.configDir.containsEntry(this.persistFileName))) {
      await this.configDir.deleteFile(this.persistFileName);
    }
    await this.load();
  }

  loadHotKeys(ini: IniFile): this {
    const section = ini.getSection(o.iniSection);
    if (!section) throw new Error(`Missing [${o.iniSection}] ini section`);
    const commandNames = Object.values(KeyCommandType) as KeyCommandTypeValue[];
    for (const commandName of section.entries.keys()) {
      if (commandNames.includes(commandName as KeyCommandTypeValue)) {
        this.changeHotKey(commandName as KeyCommandTypeValue, section.getNumber(commandName));
      } else {
        console.warn('Unknown keyboard command ' + commandName);
      }
    }
    return this;
  }

  async save(): Promise<void> {
    const ini = new IniFile();
    const section = ini.getOrCreateSection(o.iniSection);
    for (const [keyCode, command] of this.hotKeys) section.set(command, '' + keyCode);
    await this.saveIni(ini);
  }

  private addHotKey(command: KeyCommandTypeValue, key: number | KeyboardShortcut): void {
    this.hotKeys.set(typeof key === 'number' ? key : this.getHotKeyCode(key), command);
  }

  changeHotKey(command: KeyCommandTypeValue, shortcut: KeyboardShortcut | number | undefined): void {
    for (const keyCode of [...this.hotKeys.entries()].filter(([, value]) => value === command).map(([key]) => key)) {
      this.hotKeys.delete(keyCode);
    }
    if (shortcut) this.addHotKey(command, shortcut);
  }

  getCommandType(shortcut: KeyboardShortcut): KeyCommandTypeValue | undefined {
    if (!(255 < (shortcut.keyCode as number))) return this.hotKeys.get(this.getHotKeyCode(shortcut));
  }

  private getHotKeyCode(shortcut: KeyboardShortcut): number {
    let code =
      (Number(shortcut.metaKey) << 12) +
      (Number(shortcut.altKey) << 10) +
      (Number(shortcut.ctrlKey) << 9) +
      (Number(shortcut.shiftKey) << 8) +
      (shortcut.keyCode as number);
    const arrowKeyCode = numpadArrowKeyCodes.get(shortcut.keyCode as number);
    if (arrowKeyCode) code += 2048 - (shortcut.keyCode as number) + arrowKeyCode;
    return code;
  }

  getHotKey(command: KeyCommandTypeValue): KeyboardShortcut | undefined {
    let keyCode = [...this.hotKeys.entries()].find(([, value]) => value === command)?.[0];
    if (keyCode === undefined) return;
    let normalizedKeyCode = 255 & keyCode;
    if (2048 & keyCode) {
      const numpadKeyCode = [...numpadArrowKeyCodes].find(([, value]) => value === normalizedKeyCode)?.[0];
      if (numpadKeyCode) normalizedKeyCode = numpadKeyCode;
      else console.error(`Expected an numpad arrow key code but got ${normalizedKeyCode} (${keyCode}) instead`);
    }
    return {
      keyCode: normalizedKeyCode,
      shiftKey: Boolean(256 & keyCode),
      ctrlKey: Boolean(512 & keyCode),
      altKey: Boolean(1024 & keyCode),
      metaKey: Boolean(4096 & keyCode),
    };
  }
}

__export_KeyBinds = o;
export { __export_KeyBinds as KeyBinds };
