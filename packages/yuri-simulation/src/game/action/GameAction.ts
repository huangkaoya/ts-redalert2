import type { SerializableAction } from '../../network/gamestate/ActionSerializer';

export interface GameActionPlayer {
  name: string;
}

/** The executable action shape shared by local, lockstep, and replay turn managers. */
export interface GameAction extends SerializableAction {
  player?: GameActionPlayer;
  unserialize(data: Uint8Array): void;
  process(): void;
  print(): string | undefined;
}
