/** The minimal building contract shared by build-up and pack task callbacks. */
export interface BuildStatusTarget<Game = unknown> {
  setBuildStatus(status: number, game: Game): void;
}

export interface BuildStatusValues {
  BuildUp: number;
  Ready: number;
  BuildDown: number;
}
