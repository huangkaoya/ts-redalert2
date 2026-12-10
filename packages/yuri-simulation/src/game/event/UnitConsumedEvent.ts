import { EventType } from './EventType';

/** An engineer removed by a building interaction, with the engineer as the Tag subject. */
export class UnitConsumedEvent<Unit> {
  readonly type = EventType.UnitConsumed;

  constructor(readonly target: Unit) {}
}
