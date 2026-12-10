import type { SuperWeaponType } from '../type/SuperWeaponType';
import { EventType } from './EventType';

export class SuperWeaponBusyEvent<Player> {
  readonly type = EventType.SuperWeaponBusy;

  constructor(readonly target: SuperWeaponType, readonly player: Player) {}
}
