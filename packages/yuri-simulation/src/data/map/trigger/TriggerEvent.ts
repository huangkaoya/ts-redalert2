import type { TriggerEventType } from './TriggerEventType';

export type TriggerEventParams = [number, ...string[]];

export interface TriggerEvent {
  triggerId: string;
  eventIndex: number;
  type: TriggerEventType;
  params: TriggerEventParams;
}
