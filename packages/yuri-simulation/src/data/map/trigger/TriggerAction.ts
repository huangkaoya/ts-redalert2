import type { TriggerActionType } from './TriggerActionType';

export type TriggerActionParams = [number, string, string, string, string, string, number];

export interface TriggerAction {
  triggerId: string;
  index: number;
  type: TriggerActionType;
  params: TriggerActionParams;
}
