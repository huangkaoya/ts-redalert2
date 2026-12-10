export interface PlayerExitActionPlayer {
  name: string;
  defeated: boolean;
  resigned: boolean;
  dropped: boolean;
  isCombatant(): boolean;
}

export interface PlayerExitActionGame {
  events: { dispatch(event: unknown): void };
  redistributeAllPlayerAssets(player: PlayerExitActionPlayer): boolean;
  removeAllPlayerAssets(player: PlayerExitActionPlayer): void;
}
