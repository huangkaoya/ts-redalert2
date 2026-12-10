import { ReplayEvent } from './ReplayEvent';
import { ReplayEventType } from './ReplayEventType';

export interface TauntReplayPayload {
  playerId: number;
  tauntNo: number;
}

export class TauntReplayEvent extends ReplayEvent<TauntReplayPayload> {
  constructor(tickNo: number) {
    super(ReplayEventType.Taunt, tickNo);
  }

  serialize(): string {
    return this.payload.playerId + ':' + this.payload.tauntNo;
  }

  unserialize(data: string): void {
    const [playerId, tauntNo] = data.split(':');
    this.payload = {
      playerId: Number(playerId),
      tauntNo: Number(tauntNo),
    };
  }
}
