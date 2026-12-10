import { TriggerEventType } from '../../data/map/trigger/TriggerEventType';
import { EventType } from '../event/EventType';

const EMPTY_EVENT_TYPES: readonly EventType[] = [];
const EMPTY_EVENTS: readonly TriggerRuntimeEvent[] = [];

export type TriggerRuntimeEvent = {
  type: EventType;
  lossTag?: string | number | null;
};

export function getObjectLossSubject(event: TriggerRuntimeEvent): object | undefined {
  if (event.type === EventType.BuildingInfiltration && 'source' in event &&
      event.source && typeof event.source === 'object') return event.source;
  if ((event.type === EventType.ObjectOwnerChange || event.type === EventType.ObjectDestroy ||
       event.type === EventType.UnitConsumed || event.type === EventType.BuildingSaleCompleting) && 'target' in event &&
      event.target && typeof event.target === 'object') return event.target;
  return undefined;
}

export type TriggerEventIndex = {
  readonly all: readonly TriggerRuntimeEvent[];
  readonly size: number;
  has(type: EventType): boolean;
  hasAny(types: readonly EventType[]): boolean;
  of(type: EventType): readonly TriggerRuntimeEvent[];
  collect(types: readonly EventType[]): readonly TriggerRuntimeEvent[];
};

export type TriggerEventDrivenCondition = {
  eventDriven: boolean;
  neededEventTypes: readonly EventType[];
  canSkipWithoutRelevantEvents(): boolean;
};

export const TRIGGER_EVENT_RUNTIME_TYPES = {
  [TriggerEventType.EnteredBy]: [EventType.EnterTile, EventType.EnterObject],
  [TriggerEventType.SpiedBy]: [EventType.BuildingInfiltration],
  [TriggerEventType.AttackedByAny]: [EventType.ObjectAttacked],
  [TriggerEventType.DestroyedByAny]: [EventType.ObjectDestroy],
  [TriggerEventType.MissionTimerExpired]: [EventType.TimerExpire],
  [TriggerEventType.DestroyedBuildings]: [EventType.ObjectDestroy],
  [TriggerEventType.DestroyedUnits]: [EventType.ObjectDestroy],
  [TriggerEventType.BuildBuilding]: [EventType.ObjectSpawn],
  [TriggerEventType.BuildUnit]: [EventType.ObjectSpawn],
  [TriggerEventType.BuildInfantry]: [EventType.ObjectSpawn],
  [TriggerEventType.BuildAircraft]: [EventType.ObjectSpawn],
  [TriggerEventType.CrossesHorizontalLine]: [EventType.EnterTile],
  [TriggerEventType.CrossesVerticalLine]: [EventType.EnterTile],
  [TriggerEventType.DestroyedOrCaptured]: [EventType.ObjectDestroy, EventType.ObjectOwnerChange, EventType.BuildingSaleCompleting],
  [TriggerEventType.DestroyedByAnything]: [
    EventType.ObjectDestroy, EventType.ObjectOwnerChange, EventType.BuildingInfiltration, EventType.UnitConsumed,
    EventType.BuildingSaleCompleting,
  ],
  [TriggerEventType.DestroyedBridge]: [EventType.ObjectDestroy],
  [TriggerEventType.ComesNearWaypoint]: [EventType.EnterTile],
  [TriggerEventType.FirstDamagedCombat]: [EventType.InflictDamage],
  [TriggerEventType.HalfHealthCombat]: [EventType.InflictDamage],
  [TriggerEventType.QuarterHealthCombat]: [EventType.InflictDamage],
  [TriggerEventType.FirstDamagedAny]: [EventType.HealthChange],
  [TriggerEventType.HalfHealthAny]: [EventType.HealthChange],
  [TriggerEventType.QuarterHealthAny]: [EventType.HealthChange],
  [TriggerEventType.AttackedByHouse]: [EventType.ObjectAttacked, EventType.HealthChange, EventType.InflictDamage],
  [TriggerEventType.PickupCrate]: [EventType.CratePickup],
  [TriggerEventType.PickupCrateAny]: [EventType.CratePickup],
  [TriggerEventType.SpyEnteringAsHouse]: [EventType.BuildingInfiltration],
  [TriggerEventType.SpyEnteringAsInfantry]: [EventType.BuildingInfiltration],
} as const satisfies { readonly [K in TriggerEventType]?: readonly EventType[] };

export type EventDrivenTriggerEvent = keyof typeof TRIGGER_EVENT_RUNTIME_TYPES;

export function runtimeEventTypesForTriggerEvent(type: number): readonly EventType[] {
  return TRIGGER_EVENT_RUNTIME_TYPES[type as EventDrivenTriggerEvent] ?? EMPTY_EVENT_TYPES;
}

export function isEventDrivenTriggerEvent(type: number): type is EventDrivenTriggerEvent {
  return type in TRIGGER_EVENT_RUNTIME_TYPES;
}

export function isTriggerRuntimeEvent(value: unknown): value is TriggerRuntimeEvent {
  if (typeof value !== 'object' || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === 'number' && typeof EventType[type] === 'string';
}

export function createTriggerEventIndex(events: readonly TriggerRuntimeEvent[]): TriggerEventIndex {
  const byType = new Map<EventType, TriggerRuntimeEvent[]>();
  for (const event of events) {
    const bucket = byType.get(event.type);
    if (bucket) bucket.push(event);
    else byType.set(event.type, [event]);
  }
  return {
    all: events,
    size: events.length,
    has(type) {
      return byType.has(type);
    },
    hasAny(types) {
      return types.some((type) => byType.has(type));
    },
    of(type) {
      return byType.get(type) ?? EMPTY_EVENTS;
    },
    collect(types) {
      if (types.length === 0) return EMPTY_EVENTS;
      if (types.length === 1) return byType.get(types[0]) ?? EMPTY_EVENTS;
      const wanted = new Set(types);
      return events.filter((event) => wanted.has(event.type));
    },
  };
}

export function shouldSkipEventDrivenTrigger(
  conditions: readonly TriggerEventDrivenCondition[],
  index: TriggerEventIndex,
): boolean {
  let sawEventDriven = false;
  for (const condition of conditions) {
    if (!condition.eventDriven) continue;
    sawEventDriven = true;
    if (
      !condition.canSkipWithoutRelevantEvents() ||
      condition.neededEventTypes.length === 0 ||
      index.hasAny(condition.neededEventTypes)
    ) {
      return false;
    }
  }
  return sawEventDriven;
}

export function eventsForCondition(
  condition: TriggerEventDrivenCondition,
  index: TriggerEventIndex,
): readonly TriggerRuntimeEvent[] {
  return condition.eventDriven ? index.collect(condition.neededEventTypes) : index.all;
}
