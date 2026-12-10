import type { PlayerActionPayload } from './PlayerActionPayload';

export interface SerializableAction {
  actionType: number;
  serialize(): Uint8Array;
}

export class ActionSerializer {
  getActionPayload(e: SerializableAction): PlayerActionPayload {
    return {
      id: e.actionType,
      params: e.serialize(),
    };
  }
}
