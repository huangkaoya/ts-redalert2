import type { IniSection } from '../../IniSection';
import type { Tag } from '../tag/Tag';
import type { Trigger } from './Trigger';
import type { TriggerAction, TriggerActionParams } from './TriggerAction';
import { TriggerActionType } from './TriggerActionType';
import type { TriggerEvent, TriggerEventParams } from './TriggerEvent';
import { TriggerEventType } from './TriggerEventType';

export interface TriggerReaderResult {
  triggers: Trigger[];
  unknownEventTypes: Set<number>;
  unknownActionTypes: Set<number>;
}

interface TriggerEventsResult {
  events: Map<string, TriggerEvent[]>;
  unknownEventTypes: Set<number>;
}

interface TriggerActionsResult {
  actions: Map<string, TriggerAction[]>;
  unknownActionTypes: Set<number>;
}

export class TriggerReader {
  read(
    triggersSection: IniSection,
    eventsSection: IniSection,
    actionsSection: IniSection,
    tags: Iterable<Tag>,
  ): TriggerReaderResult {
    const triggers = this.readTriggers(triggersSection);
    const { events, unknownEventTypes } = this.readEvents(eventsSection);
    const { actions, unknownActionTypes } = this.readActions(actionsSection);
    const tagList = [...tags];
    const rootTriggers = new Set(triggers);

    for (const trigger of triggers.values()) {
      const triggerEvents = events.get(trigger.id);
      if (triggerEvents) trigger.events.push(...triggerEvents);

      const triggerActions = actions.get(trigger.id);
      if (triggerActions) trigger.actions.push(...triggerActions);

      if (trigger.attachedTriggerId) {
        const attachedTrigger = triggers.find((candidate) => candidate.id === trigger.attachedTriggerId);
        if (attachedTrigger) {
          trigger.attachedTrigger = attachedTrigger;
          rootTriggers.delete(attachedTrigger);
        }
      }
    }

    for (const rootTrigger of rootTriggers) {
      const tag = tagList.find((candidate) => candidate.triggerId === rootTrigger.id);
      if (tag) {
        let trigger: Trigger | undefined = rootTrigger;
        while (trigger) {
          trigger.tag = tag;
          trigger = trigger.attachedTrigger;
        }
      }
    }

    return {
      triggers,
      unknownEventTypes,
      unknownActionTypes,
    };
  }

  readTriggers(section: IniSection): Trigger[] {
    const triggers: Trigger[] = [];
    for (const [id, value] of section.entries) {
      const triggerValue = value as string;
      const fields = triggerValue.split(',');
      if (fields.length < 8) {
        console.warn(`Invalid trigger ${id}=${triggerValue}. Skipping.`);
        continue;
      }

      triggers.push({
        id,
        houseName: fields[0],
        attachedTriggerId: fields[1] !== '<none>' ? fields[1] : undefined,
        attachedTrigger: undefined,
        name: fields[2],
        disabled: Boolean(Number(fields[3])),
        difficulties: {
          easy: Boolean(Number(fields[4])),
          medium: Boolean(Number(fields[5])),
          hard: Boolean(Number(fields[6])),
        },
        events: [],
        actions: [],
        tag: undefined,
      });
    }
    return triggers;
  }

  readEvents(section: IniSection): TriggerEventsResult {
    const events = new Map<string, TriggerEvent[]>();
    const unknownEventTypes = new Set<number>();

    for (const [triggerId, value] of section.entries) {
      const eventValue = value as string;
      const fields = eventValue.split(',');
      const eventCount = Number(fields.shift());
      if (eventCount === 0) {
        events.set(triggerId, []);
        continue;
      }
      if (fields.length < 3) {
        console.warn(`Invalid event ${triggerId}=${eventValue}. Skipping.`);
        continue;
      }

      const triggerEvents: TriggerEvent[] = [];
      for (let eventIndex = 0; eventIndex < eventCount; eventIndex++) {
        const type = Number(fields.shift()) as TriggerEventType;
        const paramKind = Number(fields.shift());
        const rawParams = fields.splice(0, paramKind === 2 ? 2 : 1);

        if (TriggerEventType[type] !== undefined) {
          const params: TriggerEventParams = [paramKind, ...rawParams.map((param) => param || '0')];
          triggerEvents.push({
            triggerId,
            eventIndex,
            type,
            params,
          });
        } else {
          unknownEventTypes.add(type);
          console.warn(`Unknown event type ${type} for trigger id ${triggerId}. Skipping.`);
        }
      }
      events.set(triggerId, triggerEvents);
    }

    return {
      events,
      unknownEventTypes,
    };
  }

  readActions(section: IniSection): TriggerActionsResult {
    const actions = new Map<string, TriggerAction[]>();
    const unknownActionTypes = new Set<number>();

    for (const [triggerId, value] of section.entries) {
      const actionValue = value as string;
      const fields = actionValue.split(',');
      const actionCount = Number(fields.shift());
      if (actionCount === 0) {
        actions.set(triggerId, []);
        continue;
      }
      if (fields.length < 8) {
        console.warn(`Invalid action ${triggerId}=${actionValue}. Skipping.`);
        continue;
      }

      if (fields.length < 8 * actionCount) {
        console.warn(`Invalid action ${triggerId}=${actionValue}. Skipping.`);
        continue;
      }

      const triggerActions: TriggerAction[] = [];
      for (let index = 0; index < actionCount; index++) {
        const type = Number(fields.shift()) as TriggerActionType;
        const rawParams = fields.splice(0, 7);

        if (TriggerActionType[type] !== undefined) {
          const params: TriggerActionParams = [
            Number(rawParams[0] || '0'),
            rawParams[1] || '0',
            rawParams[2] || '0',
            rawParams[3] || '0',
            rawParams[4] || '0',
            rawParams[5] || '0',
            rawParams[6] ? this.readActionLocationOrNumber(rawParams[6]) : 0,
          ];
          triggerActions.push({
            triggerId,
            index,
            type,
            params,
          });
        } else {
          unknownActionTypes.add(type);
          console.warn(`Unknown action type ${type} for trigger id "${triggerId}". Skipping.`);
        }
      }
      actions.set(triggerId, triggerActions);
    }

    return {
      actions,
      unknownActionTypes,
    };
  }

  readAZActionParam(value: string): number {
    const zCharCode = 'Z'.charCodeAt(0);
    const aCharCode = 'A'.charCodeAt(0);
    const alphabetLength = zCharCode - aCharCode + 1;
    return value.length > 1
      ? value.charCodeAt(1) - aCharCode + (value.charCodeAt(0) - aCharCode + 1) * alphabetLength
      : value.charCodeAt(0) - aCharCode;
  }

  /** FinalAlert stores waypoint references as A..Z/AA.., but several RA2
   * actions reuse the same field for an ordinary signed integer. */
  readActionLocationOrNumber(value: string): number {
    const trimmed = value.trim();
    return /^[A-Z]+$/i.test(trimmed) ? this.readAZActionParam(trimmed.toUpperCase()) : Number(trimmed);
  }
}
