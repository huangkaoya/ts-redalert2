import { CommandBarButtonType, type CommandButtonConfig } from './CommandBarButtonType';

export const commandButtonConfigs: CommandButtonConfig[] = [
  { type: CommandBarButtonType.BugReport, icon: 'reportbug.shp', tooltip: (strings) => strings.get('ts:reportbug') },
  { type: CommandBarButtonType.Team01, icon: 'button00.shp', tooltip: (strings) => strings.get('tip:team01') },
  { type: CommandBarButtonType.Team02, icon: 'button01.shp', tooltip: (strings) => strings.get('tip:team02') },
  { type: CommandBarButtonType.Team03, icon: 'button02.shp', tooltip: (strings) => strings.get('tip:team03') },
  { type: CommandBarButtonType.TypeSelect, icon: 'button03.shp', tooltip: (strings) => strings.get('tip:typeselect') },
  { type: CommandBarButtonType.Deploy, icon: 'button04.shp', tooltip: (strings) => strings.get('tip:deploy') },
  { type: CommandBarButtonType.Guard, icon: 'button06.shp', tooltip: (strings) => strings.get('tip:guard') },
  { type: CommandBarButtonType.Beacon, icon: 'button07.shp', tooltip: (strings) => strings.get('tip:beacon') },
  { type: CommandBarButtonType.Stop, icon: 'button08.shp', tooltip: (strings) => strings.get('tip:stop') },
  { type: CommandBarButtonType.PlanningMode, icon: 'button09.shp', tooltip: (strings) => strings.get('tip:planningmode') },
  { type: CommandBarButtonType.Cheer, icon: 'button10.shp', tooltip: (strings) => strings.get('tip:cheer') },
  { type: CommandBarButtonType.ReplayRewind, icon: 'rewind.shp', tooltip: (strings) => strings.get('tip:replayrewind') },
  { type: CommandBarButtonType.ReplayPlay, icon: 'play.shp', tooltip: (strings) => strings.get('tip:play') },
  { type: CommandBarButtonType.ReplayPause, icon: 'pause.shp', tooltip: (strings) => strings.get('tip:pause') },
  { type: CommandBarButtonType.ReplaySpeed, icon: 'ffwd.shp', tooltip: (strings) => strings.get('tip:replayspeed') },
];
