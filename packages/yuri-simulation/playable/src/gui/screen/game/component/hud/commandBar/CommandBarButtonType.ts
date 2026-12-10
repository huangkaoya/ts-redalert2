export enum CommandBarButtonType {
  Separator,
  BugReport,
  Beacon,
  Cheer,
  Deploy,
  Guard,
  PlanningMode,
  Stop,
  Team01,
  Team02,
  Team03,
  TypeSelect,
  ReplayRewind,
  ReplayPlay,
  ReplayPause,
  ReplaySpeed,
}

export interface CommandButtonConfig {
  type: CommandBarButtonType;
  icon: string;
  tooltip(strings: StringLookup): string;
}
