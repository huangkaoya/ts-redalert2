import { Action } from './Action';
import { ActionType } from './ActionType';
import type { GameActionPlayer } from './GameAction';

export class SetTestFullMapAction extends Action {
  player?: GameActionPlayer;
  enabled = false;

  constructor(private readonly game: {
    setSkirmishTestFullMap(player: GameActionPlayer, enabled: boolean): boolean;
  }) {
    super(ActionType.SetTestFullMap);
  }

  serialize(): Uint8Array {
    return Uint8Array.of(Number(this.enabled));
  }

  unserialize(data: Uint8Array): void {
    if (data.length !== 1 || (data[0] !== 0 && data[0] !== 1)) throw new Error('Invalid test full-map action');
    this.enabled = data[0] === 1;
  }

  process(): void {
    if (this.player) this.game.setSkirmishTestFullMap(this.player, this.enabled);
  }
}
