import type { GameAction } from '../../game/action/GameAction';
import type { EventLike } from '../../util/event';

/** Shared dependency contracts for local, replay, and network turn managers. */
export interface GameActionFactory {
  create(actionType: number): GameAction;
}

export interface GameActionQueue {
  dequeueAll(): GameAction[];
}

export interface GameSpeedValue {
  value: number;
  onChange: Pick<EventLike<number>, 'subscribe' | 'unsubscribe'>;
}

export interface GameActionLogger {
  debug(message: string): void;
}
