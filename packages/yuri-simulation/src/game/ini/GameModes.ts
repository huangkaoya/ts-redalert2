import { MpDialogSettings } from '../rules/MpDialogSettings';
import type { IniValueReader } from '../rules/IniValueReader';
import { GameModeType } from './GameModeType';

export interface GameModeEntry {
  id: number;
  type: GameModeType;
  label: string;
  description: string;
  rulesOverride: string;
  mapFilter: string;
  randomMapsAllowed: string;
  aiAllowed: boolean;
  mpDialogSettings: InstanceType<typeof MpDialogSettings>;
}

interface GameModesIni {
  getOrderedSections(): GameModeSection[];
}

interface GameModeSection {
  name: string;
  entries: {
    keys(): Iterable<string>;
  };
  getArray(key: string): string[];
}

interface ModeIni {
  getOrCreateSection(name: string): Pick<IniValueReader, 'getNumber' | 'getBool'>;
}

type ModeIniLoader = (rulesOverride: string) => ModeIni;

export class GameModes {
  private readonly modeIniLoader: ModeIniLoader;
  private readonly entries = new Map<number, GameModeEntry>();

  constructor(ini: GameModesIni, modeIniLoader: ModeIniLoader) {
    this.modeIniLoader = modeIniLoader;
    this.loadIni(ini);
  }

  loadIni(ini: GameModesIni): void {
    ini.getOrderedSections().forEach((section) => {
      const modeType = GameModeType[section.name as keyof typeof GameModeType];
      const type = typeof modeType === 'string' || modeType === undefined ? GameModeType.Battle : modeType;
      [...section.entries.keys()].forEach((key) => {
        const values = section.getArray(key);
        if (values.length < 5) throw new Error(`Invalid format for mp mode entry "${key}".`);
        const id = Number(key);
        const rulesOverride = values[2].toLowerCase();
        const entry = {
          id,
          type,
          label: values[0],
          description: values[1],
          rulesOverride,
          mapFilter: values[3],
          randomMapsAllowed: values[4],
          aiAllowed: id < 3 || type === GameModeType.Race,
          mpDialogSettings: new MpDialogSettings().readIni(
            this.modeIniLoader(rulesOverride).getOrCreateSection('MultiplayerDialogSettings'),
          ),
        };
        this.entries.set(id, entry);
      });
    });
  }

  getById(id: number): GameModeEntry {
    const entry = this.entries.get(id);
    if (!entry) throw new Error('No game mode found with id ' + id);
    return entry;
  }

  hasId(id: number): boolean {
    return this.entries.has(id);
  }

  getAll(): GameModeEntry[] {
    return [...this.entries.values()];
  }
}
