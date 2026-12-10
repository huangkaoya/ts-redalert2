import { ActionQueue } from './ActionQueue';
import type { GameActionPlayer } from './GameAction';

interface LocalSkirmishQueuedAction<Action> {
  readonly actor: GameActionPlayer;
  readonly action: Action;
}

/** Captures the issuing House when the UI queues an action. */
export class LocalSkirmishActionQueue<Action> {
  private readonly entries = new ActionQueue<LocalSkirmishQueuedAction<Action>>();

  constructor(private actor: GameActionPlayer) {}

  setActor(actor: GameActionPlayer): void {
    this.actor = actor;
  }

  /** Binds a command source whose player remains fixed when the view changes. */
  forActor(actor: GameActionPlayer) {
    return {
      push: (...actions: Action[]) => this.pushForActor(actor, ...actions),
      getLast: () => this.getLast(actor),
      dequeueLast: () => this.dequeueLast(actor),
    };
  }

  push(...actions: Action[]): void {
    this.pushForActor(this.actor, ...actions);
  }

  private pushForActor(actor: GameActionPlayer, ...actions: Action[]): void {
    this.entries.push(...actions.map(action => ({ actor, action })));
  }

  getLast(actor = this.actor): Action | undefined {
    const entry = this.entries.getLast();
    return entry?.actor === actor ? entry.action : undefined;
  }

  dequeueLast(actor = this.actor): Action | undefined {
    if (this.entries.getLast()?.actor === actor) return this.entries.dequeueLast()?.action;
  }

  dequeueAll(): Action[] {
    return this.dequeueAttributedActions().map(({ action }) => action);
  }

  dequeueAttributedActions(): LocalSkirmishQueuedAction<Action>[] {
    return this.entries.dequeueAll();
  }

  clear(): void {
    this.entries.clear();
  }
}
