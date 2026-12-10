import { EventType } from '../../event/EventType';
import { ZoneType } from '../../gameobject/unit/ZoneType';
import type { EnterObjectEventPayload } from '../../event/EnterObjectEvent';

import type { TriggerCountryIdPlayerRef } from '../TriggerCondition';

export type EntryOwner = TriggerCountryIdPlayerRef;
export type EntrySource = { owner: EntryOwner };
export type EnterTileEvent<Target> = { type: EventType.EnterTile; source: EntrySource & { zone: ZoneType }; target: Target };
export type EnterObjectEvent<Target> = EnterObjectEventPayload<Target, EntrySource>;
export type EntryRuntimeEvent<Target> = { type: EventType } | EnterTileEvent<Target> | EnterObjectEvent<Target>;
