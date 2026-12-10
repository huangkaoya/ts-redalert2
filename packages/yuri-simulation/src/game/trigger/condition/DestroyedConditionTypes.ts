import { EventType } from '../../event/EventType';
import { ObjectType } from '../../../engine/type/ObjectType';
import type { TriggerCountryWithIdPlayerRef } from '../TriggerCondition';
import type { TriggerRuntimeEvent as IndexedTriggerEvent } from '../triggerRuntimeEvents';

export type DestroyedOwner = TriggerCountryWithIdPlayerRef & {
  credits: number;
  buildings: { size: number };
  getOwnedObjects(includeLimbo: boolean): DestroyedOwnedObject[];
  getOwnedObjectsByType(type: ObjectType, includeLimbo: boolean): DestroyedOwnedObject[];
};

export type DestroyedOwnedObject = {
  isDestroyed: boolean;
  rules: {
    dontScore?: boolean;
    insignificant?: boolean;
    naval: boolean;
    constructionYard?: boolean;
    undeploysInto?: string;
  };
  getFoundation?(): { width: number; height: number };
};

export type DestroyedTarget = {
  isDestroyed: boolean;
  owner: DestroyedOwner;
  rules: DestroyedOwnedObject['rules'];
  isTechno(): boolean;
  isBuilding(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
};

export type ObjectDestroyRuntimeEvent = { type: EventType.ObjectDestroy; target: DestroyedTarget };
export type ObjectOwnerChangeRuntimeEvent = {
  type: EventType.ObjectOwnerChange;
  target: DestroyedTarget;
  prevOwner: DestroyedOwner;
  scripted?: boolean;
};
export type TargetRuntimeEvent = IndexedTriggerEvent & {
  target: DestroyedTarget;
  source?: DestroyedTarget;
  prevOwner?: DestroyedOwner;
  scripted?: boolean;
};
export type HealthChangeRuntimeEvent = {
  type: EventType.HealthChange | EventType.InflictDamage;
  target: DestroyedTarget;
  currentHealth: number;
  prevHealth: number;
};
export type TriggerRuntimeEvent =
  | IndexedTriggerEvent
  | ObjectDestroyRuntimeEvent
  | ObjectOwnerChangeRuntimeEvent;

/**
 * House-wide predicates are polled from the House's current ownership state in
 * the original engine.  This fallback only exists for small condition tests
 * that exercise a condition without first attaching it to a Game runtime.
 */
export function getPreviousOwnerFromRuntimeEvent(event: TriggerRuntimeEvent): DestroyedOwner | undefined {
  if (event.type === EventType.ObjectOwnerChange) return (event as ObjectOwnerChangeRuntimeEvent).prevOwner;
  if (event.type === EventType.ObjectDestroy) return (event as ObjectDestroyRuntimeEvent).target.owner;
  return undefined;
}

/** Mirrors the HouseClass scenario counters: decorative / no-score technos do
 * not keep DestroyedAll predicates open and do not increment numeric totals. */
export function isScenarioTrackedObject(object: { rules?: DestroyedOwnedObject['rules'] }): boolean {
  return object.rules?.insignificant !== true && object.rules?.dontScore !== true;
}
