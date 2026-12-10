import { EventType } from './EventType';

export class GattlingReportEvent<GameObject = unknown> {
  readonly type = EventType.GattlingReport;

  constructor(
    readonly gameObject: GameObject,
    readonly reports: readonly string[],
    readonly spinningUp: boolean,
  ) {}
}
