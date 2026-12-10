import type { ReplayEventType } from './ReplayEventType';

export class ReplayEvent<TPayload = unknown> {
  payload!: TPayload;

  constructor(
    public type: ReplayEventType,
    public tickNo: number,
  ) {}

  serialize(): string {
    throw new Error('Replay event serialization is not implemented');
  }

  unserialize(_data: string): void {
    throw new Error('Replay event deserialization is not implemented');
  }
}
