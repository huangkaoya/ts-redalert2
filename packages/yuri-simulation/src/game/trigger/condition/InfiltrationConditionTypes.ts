import { EventType } from '../../event/EventType';
import type { DisguiseOwner, ObjectDisguise } from '../../gameobject/trait/DisguiseTypes';

export type InfiltrationOwner = DisguiseOwner;
export type InfiltrationTarget = object;
export type InfiltrationDisguise = ObjectDisguise<{ index: number }, InfiltrationOwner>;
export type InfiltrationSource = {
  owner: InfiltrationOwner;
  disguiseTrait?: { getDisguise(): InfiltrationDisguise | undefined };
};
export type BuildingInfiltrationEvent = {
  type: EventType.BuildingInfiltration;
  source: InfiltrationSource;
  target: InfiltrationTarget;
};
export type InfiltrationRuntimeEvent = { type: EventType } | BuildingInfiltrationEvent;
