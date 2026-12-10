import { EventType } from './EventType';

export interface SuperWeaponActivateEventPayload<Target = unknown, Owner = unknown, Tile = unknown, Tile2 = Tile> {
  target: Target;
  owner: Owner;
  atTile: Tile;
  atTile2: Tile2;
  noSfxWarning: boolean;
  type: EventType.SuperWeaponActivate;
}

let __export_SuperWeaponActivateEvent: typeof i;
class i<Target = unknown, Owner = unknown, Tile = unknown> {
  target: Target;
  owner: Owner;
  atTile: Tile;
  atTile2: Tile;
  noSfxWarning: boolean;
  type: EventType.SuperWeaponActivate;

  constructor(target: Target, owner: Owner, atTile: Tile, atTile2: Tile, noSfxWarning: boolean) {
    ((this.target = target),
      (this.owner = owner),
      (this.atTile = atTile),
      (this.atTile2 = atTile2),
      (this.noSfxWarning = noSfxWarning),
      (this.type = EventType.SuperWeaponActivate));
  }
}
__export_SuperWeaponActivateEvent = i;
export { __export_SuperWeaponActivateEvent as SuperWeaponActivateEvent };
