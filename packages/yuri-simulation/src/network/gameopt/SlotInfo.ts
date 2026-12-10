import type { AiDifficulty } from '../../game/gameopts/GameOpts';

export enum SlotType {
  Closed = 0,
  Open = 1,
  OpenObserver = 2,
  Player = 3,
  Ai = 4,
}

export interface ClosedSlotInfo {
  type: SlotType.Closed;
}

export interface OpenSlotInfo {
  type: SlotType.Open;
}

export interface OpenObserverSlotInfo {
  type: SlotType.OpenObserver;
}

export interface PlayerSlotInfo {
  type: SlotType.Player;
  name: string;
  ping?: number;
}

export interface AiSlotInfo {
  type: SlotType.Ai;
  difficulty: number;
}

/**
 * Canonical mutable view used while lobby editors transition a slot between
 * open, player, observer, and AI states before serializing it as `SlotInfo`.
 */
export interface MutableSlotInfo {
  type: SlotType;
  difficulty?: AiDifficulty;
  name?: string;
}

export type SlotInfo = ClosedSlotInfo | OpenSlotInfo | OpenObserverSlotInfo | PlayerSlotInfo | AiSlotInfo;
