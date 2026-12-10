import type { Tag } from '../tag/Tag';
import type { TriggerAction } from './TriggerAction';
import type { TriggerEvent } from './TriggerEvent';

export interface TriggerDifficultyFlags {
  easy: boolean;
  medium: boolean;
  hard: boolean;
}

export interface Trigger {
  id: string;
  houseName: string;
  attachedTriggerId?: string;
  attachedTrigger?: Trigger;
  name: string;
  disabled: boolean;
  difficulties: TriggerDifficultyFlags;
  events: TriggerEvent[];
  actions: TriggerAction[];
  tag?: Tag;
}
