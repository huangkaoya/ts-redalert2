import { EventType } from './EventType';

export type WeaponFirePosition = Readonly<Pick<ThreeVector3Like, 'x' | 'y' | 'z'>>;
export type WeaponFireTarget = { position: WeaponFirePosition; object?: object };

let __export_WeaponFireEvent: typeof r;
class r<Weapon = unknown, GameObject = unknown> {
  weapon: Weapon;
  gameObject: GameObject;
  type: EventType.WeaponFire;

  constructor(
    weapon: Weapon,
    gameObject: GameObject,
    readonly muzzlePosition?: WeaponFirePosition,
    readonly beamTarget?: WeaponFireTarget,
    readonly occupantAnim?: string,
  ) {
    ((this.weapon = weapon), (this.gameObject = gameObject), (this.type = EventType.WeaponFire));
  }
}
__export_WeaponFireEvent = r;
export type WeaponFireEventPayload<Weapon, GameObject> = r<Weapon, GameObject>;
export { __export_WeaponFireEvent as WeaponFireEvent };
