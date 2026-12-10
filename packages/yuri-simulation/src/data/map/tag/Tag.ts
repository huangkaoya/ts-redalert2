import type { TagRepeatType } from './TagRepeatType';

export class Tag {
  id!: string;
  repeatType!: TagRepeatType;
  name!: string;
  triggerId!: string;
}
