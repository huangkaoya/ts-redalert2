import { EventType } from '../event/EventType';
import { resolveScenarioHouse } from './ScenarioHouse';
import { isEventDrivenTriggerEvent, runtimeEventTypesForTriggerEvent } from './triggerRuntimeEvents';

export type TriggerEventRef = {
  triggerId: string | number;
  eventIndex: number;
  params: Array<string | number>;
  type?: number;
};
export type TriggerConditionRef = { name: string; houseName?: string };
export type TriggerCountry = { name: string };
export type TriggerCountryWithId = TriggerCountry & { id: number };
export type TriggerCountryPlayerRef = { country?: TriggerCountry; scenarioHouseName?: string; scenarioAliases?: string[] };
export type TriggerCountryWithIdPlayerRef = {
  country?: TriggerCountryWithId;
  scenarioHouseId?: number;
};
export type TriggerCountryIdPlayerRef = {
  country?: { id: number };
  scenarioHouseId?: number;
};
export type TriggerPlayerRef = TriggerCountryPlayerRef & { credits: number };
export type TriggerPlayersRuntime<Player extends TriggerPlayerRef> = { getAllPlayers(): Player[] };

let __export_TriggerCondition: typeof i;
class i<
  Event extends TriggerEventRef = TriggerEventRef,
  Trigger extends TriggerConditionRef = TriggerConditionRef,
  Player extends TriggerPlayerRef = TriggerPlayerRef,
  Target = unknown,
> {
  event: Event;
  trigger: Trigger;
  blocking: boolean;
  /** True when the condition consumes a discrete runtime event from this tick. */
  eventDriven: boolean;
  targets: Target[];
  player: Player | undefined;

  constructor(event: Event, trigger: Trigger) {
    ((this.event = event),
      (this.trigger = trigger),
      (this.blocking = !1),
      (this.eventDriven = isEventDrivenTriggerEvent(Number(event.type))),
      (this.targets = []));
  }
  get neededEventTypes(): readonly EventType[] {
    return runtimeEventTypesForTriggerEvent(Number(this.event.type));
  }
  canSkipWithoutRelevantEvents(): boolean {
    return this.eventDriven;
  }
  init(game: TriggerPlayersRuntime<Player>): void {
    this.player = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
  }
  setTargets(targets: Target[]): void {
    this.targets = targets;
  }
  reset(): void {}
  getDebugName(): string {
    return `${this.event.triggerId}[${this.event.eventIndex}] (${this.trigger.name}).`;
  }
}
__export_TriggerCondition = i;
export { __export_TriggerCondition as TriggerCondition };
