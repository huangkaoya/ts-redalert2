import { KeyCommandType } from '../../worldInteraction/keyboard/KeyCommandType';
import { CommandBarButtonType } from './commandBar/CommandBarButtonType';
import { portraitCommands } from './PortraitShortcuts';

export type LandscapeShortcutProfile = 'combatant' | 'observer' | 'replay';
export type LandscapeCommandBarButton = Exclude<CommandBarButtonType, CommandBarButtonType.Separator>;
const extraCommands = [
  KeyCommandType.CenterBase, KeyCommandType.ScatterObject, KeyCommandType.NextObject,
  KeyCommandType.CenterOnRadarEvent, KeyCommandType.TogglePersistentTags,
  KeyCommandType.CombatantSelect, KeyCommandType.TeamCreate_1, KeyCommandType.TeamCreate_2,
] as const;
export type LandscapeKeyCommand = typeof extraCommands[number];
type LandscapeCommandBarName = Exclude<keyof typeof CommandBarButtonType, 'Separator'>;
export type LandscapeShortcutId = `button:${LandscapeCommandBarName}` | `command:${LandscapeKeyCommand}`;
export type LandscapeShortcutAction =
  | { kind: 'command-bar'; button: LandscapeCommandBarButton }
  | { kind: 'key-command'; command: LandscapeKeyCommand };
export interface LandscapeShortcutDefinition {
  id: LandscapeShortcutId;
  label: string;
  caption: string;
  action: LandscapeShortcutAction;
}

const commandNames: Record<LandscapeCommandBarButton, LandscapeCommandBarName> = {
  [CommandBarButtonType.BugReport]: 'BugReport',
  [CommandBarButtonType.Beacon]: 'Beacon',
  [CommandBarButtonType.Cheer]: 'Cheer',
  [CommandBarButtonType.Deploy]: 'Deploy',
  [CommandBarButtonType.Guard]: 'Guard',
  [CommandBarButtonType.PlanningMode]: 'PlanningMode',
  [CommandBarButtonType.Stop]: 'Stop',
  [CommandBarButtonType.Team01]: 'Team01',
  [CommandBarButtonType.Team02]: 'Team02',
  [CommandBarButtonType.Team03]: 'Team03',
  [CommandBarButtonType.TypeSelect]: 'TypeSelect',
  [CommandBarButtonType.ReplayRewind]: 'ReplayRewind',
  [CommandBarButtonType.ReplayPlay]: 'ReplayPlay',
  [CommandBarButtonType.ReplayPause]: 'ReplayPause',
  [CommandBarButtonType.ReplaySpeed]: 'ReplaySpeed',
};
const commandLabels: Record<LandscapeCommandBarButton, string> = {
  [CommandBarButtonType.BugReport]: '反馈',
  [CommandBarButtonType.Beacon]: '信标',
  [CommandBarButtonType.Cheer]: '欢呼',
  [CommandBarButtonType.Deploy]: '部署',
  [CommandBarButtonType.Guard]: '警戒',
  [CommandBarButtonType.PlanningMode]: '路径规划',
  [CommandBarButtonType.Stop]: '停止',
  [CommandBarButtonType.Team01]: '编队 1',
  [CommandBarButtonType.Team02]: '编队 2',
  [CommandBarButtonType.Team03]: '编队 3',
  [CommandBarButtonType.TypeSelect]: '同类',
  [CommandBarButtonType.ReplayRewind]: '回放重播',
  [CommandBarButtonType.ReplayPlay]: '回放播放',
  [CommandBarButtonType.ReplayPause]: '回放暂停',
  [CommandBarButtonType.ReplaySpeed]: '回放速度',
};
const replayButtons = new Set<LandscapeCommandBarButton>([
  CommandBarButtonType.ReplayRewind, CommandBarButtonType.ReplayPlay,
  CommandBarButtonType.ReplayPause, CommandBarButtonType.ReplaySpeed,
]);

export function getLandscapeCommandButtons(buttons: readonly CommandBarButtonType[]): LandscapeCommandBarButton[] {
  return [...new Set(buttons.filter((button): button is LandscapeCommandBarButton => button !== CommandBarButtonType.Separator))];
}

export function landscapeShortcutId(action: LandscapeShortcutAction): LandscapeShortcutId {
  return action.kind === 'command-bar' ? `button:${commandNames[action.button]}` : `command:${action.command}`;
}

export function createLandscapeShortcutCatalog(
  profile: LandscapeShortcutProfile,
  availableButtons: readonly LandscapeCommandBarButton[],
): LandscapeShortcutDefinition[] {
  const definitions = availableButtons.map((button): LandscapeShortcutDefinition => {
    if (!(button in commandLabels) ||
      (profile === 'observer' && button !== CommandBarButtonType.BugReport) ||
      (profile === 'replay' && !replayButtons.has(button) && button !== CommandBarButtonType.BugReport) ||
      (profile === 'combatant' && replayButtons.has(button))) {
      throw new Error(`Command bar button ${button} is unavailable for ${profile}`);
    }
    const action: LandscapeShortcutAction = { kind: 'command-bar', button };
    return { id: landscapeShortcutId(action), label: commandLabels[button], caption: commandLabels[button], action };
  });
  if (profile === 'combatant') for (const command of extraCommands) {
    const source = portraitCommands.find((entry) => entry.command === command);
    if (!source) throw new Error(`Missing shortcut definition: ${command}`);
    const action: LandscapeShortcutAction = { kind: 'key-command', command };
    definitions.push({ id: landscapeShortcutId(action), label: source.label, caption: source.caption, action });
  }
  if (new Set(definitions.map(({ id }) => id)).size !== definitions.length) throw new Error('Duplicate landscape shortcut definitions');
  return definitions;
}

export const LANDSCAPE_SHORTCUTS_STORAGE_KEY = 'ra2web.landscapeShortcuts.v1';
/** INI availability can differ between single-player, multiplayer and replay. */
export function landscapeShortcutsStorageKey(
  profile: LandscapeShortcutProfile,
  catalog: readonly LandscapeShortcutDefinition[],
): string {
  const scope = catalog.map(({ id }) => id).sort().join(',');
  return `${LANDSCAPE_SHORTCUTS_STORAGE_KEY}.${profile}.${scope}`;
}

function validateShortcutIds(value: unknown, catalog: readonly LandscapeShortcutDefinition[]): LandscapeShortcutId[] {
  const allowed = catalog.map(({ id }) => id);
  if (!Array.isArray(value) || !value.every((id): id is LandscapeShortcutId => allowed.some((known) => known === id)) ||
    new Set(value).size !== value.length) throw new Error('Invalid landscape shortcut preferences');
  return value;
}

export function defaultLandscapeShortcuts(
  buttons: readonly LandscapeCommandBarButton[],
  catalog: readonly LandscapeShortcutDefinition[],
): LandscapeShortcutId[] {
  return validateShortcutIds(buttons.map((button) => landscapeShortcutId({ kind: 'command-bar', button })), catalog);
}

export function readLandscapeShortcuts(
  storage: Pick<Storage, 'getItem'>,
  profile: LandscapeShortcutProfile,
  catalog: readonly LandscapeShortcutDefinition[],
  defaults: readonly LandscapeCommandBarButton[],
): LandscapeShortcutId[] {
  const saved = storage.getItem(landscapeShortcutsStorageKey(profile, catalog));
  return saved === null ? defaultLandscapeShortcuts(defaults, catalog) : validateShortcutIds(JSON.parse(saved), catalog);
}

export function writeLandscapeShortcuts(
  storage: Pick<Storage, 'setItem'>,
  profile: LandscapeShortcutProfile,
  ids: readonly LandscapeShortcutId[],
  catalog: readonly LandscapeShortcutDefinition[],
): void {
  storage.setItem(landscapeShortcutsStorageKey(profile, catalog), JSON.stringify(validateShortcutIds(ids, catalog)));
}

export const defaultLandscapeJoystickShortcuts = [
  'home', 'type', 'combat', 'event', 'scatter', 'deploy', 'next', 'stop',
  'attack_move', 'force_attack', 'cancel', 'view',
] as const;
export type LandscapeJoystickShortcutKey = typeof defaultLandscapeJoystickShortcuts[number];
export const LANDSCAPE_JOYSTICK_SHORTCUTS_STORAGE_KEY = 'ra2web.landscapeJoystickShortcuts.v1';
export const landscapeJoystickShortcutLabels: Readonly<Record<LandscapeJoystickShortcutKey, string>> = {
  home: '基地', type: '同类', combat: '全军', event: '最新事件', scatter: '散开',
  deploy: '部署', next: '下一单位', stop: '停止', attack_move: '移动攻击',
  force_attack: '强制攻击', cancel: '取消', view: '名称价格',
};
function validateJoystickKeys(value: unknown): LandscapeJoystickShortcutKey[] {
  if (!Array.isArray(value) || value.length > 12 ||
    !value.every((key): key is LandscapeJoystickShortcutKey =>
      typeof key === 'string' && defaultLandscapeJoystickShortcuts.some((known) => key === known)) ||
    new Set(value).size !== value.length) throw new Error('Invalid landscape joystick shortcut preferences');
  return value;
}
export function readLandscapeJoystickShortcuts(storage: Pick<Storage, 'getItem'>): LandscapeJoystickShortcutKey[] {
  const saved = storage.getItem(LANDSCAPE_JOYSTICK_SHORTCUTS_STORAGE_KEY);
  return saved === null ? [...defaultLandscapeJoystickShortcuts] : validateJoystickKeys(JSON.parse(saved));
}
export function writeLandscapeJoystickShortcuts(
  storage: Pick<Storage, 'setItem'>,
  keys: readonly LandscapeJoystickShortcutKey[],
): void {
  storage.setItem(LANDSCAPE_JOYSTICK_SHORTCUTS_STORAGE_KEY, JSON.stringify(validateJoystickKeys(keys)));
}
