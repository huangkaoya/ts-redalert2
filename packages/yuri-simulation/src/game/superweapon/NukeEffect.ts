import { ObjectType } from '../../engine/type/ObjectType';
import { Coords } from '../Coords';
import { Vector2 } from '../math/Vector2';
import {
  Weapon,
  type WeaponGame,
  type WeaponGameObject,
  type WeaponGameRules,
  type WeaponTarget,
} from '../Weapon';
import { WeaponType } from '../WeaponType';
import { SuperWeaponEffect } from './SuperWeaponEffect';
import type { MapTilePosition } from '../map/TileTypes';

interface NukeWeaponRules {
  name: string;
}

interface NukeBuilding {
  rules: { nukeSilo: boolean };
}

interface NukeProjectile {
  rules: { detonationAltitude: number };
  position: {
    tile: unknown;
    tileElevation: number;
    moveToLeptons(position: ThreeVector2Like): void;
  };
}

export interface NukeOwner {
  getOwnedObjectsByType(type: ObjectType.Building): NukeBuilding[];
}

interface NukeGame {
  rules: { getWeapon(type: string): NukeWeaponRules };
  map: { isWithinHardBounds(position: ThreeVector2Like): boolean };
  createTarget(object: undefined, tile: MapTilePosition): unknown;
  createLooseProjectile(name: string, owner: NukeOwner, target: unknown): NukeProjectile;
  spawnObject(projectile: NukeProjectile, tile: unknown): void;
}

let __export_NukeEffect: typeof r;
class r extends SuperWeaponEffect<unknown, NukeOwner, MapTilePosition, NukeGame> {
  weaponType: string;

  constructor(e: unknown, t: NukeOwner, i: MapTilePosition, r: string) {
    (super(e, t, i), (this.weaponType = r));
  }
  onStart(t: NukeGame): void {
    var i = t.rules.getWeapon(this.weaponType),
      r = t.createTarget(void 0, this.tile),
      s = this.owner.getOwnedObjectsByType(ObjectType.Building).find((e) => e.rules.nukeSilo);
    if (s) {
      let e = Weapon.factory(
        i.name,
        WeaponType.Primary,
        s as unknown as WeaponGameObject,
        t.rules as unknown as WeaponGameRules,
      );
      e.fire(r as unknown as WeaponTarget, t as unknown as WeaponGame);
    } else this.fireLooseNuke(i, r, t);
  }
  fireLooseNuke(t: NukeWeaponRules, i: unknown, r: NukeGame): void {
    var s = new Vector2(this.tile.rx + 0.5, this.tile.ry + 0.5).multiplyScalar(Coords.LEPTONS_PER_TILE);
    if (r.map.isWithinHardBounds(s)) {
      let e = r.createLooseProjectile(t.name, this.owner, i);
      (e.position.moveToLeptons(s),
        (e.position.tileElevation = Coords.worldToTileHeight(e.rules.detonationAltitude)),
        r.spawnObject(e, e.position.tile));
    }
  }
  onTick(_e: NukeGame): boolean {
    return !0;
  }
}
__export_NukeEffect = r;
export { __export_NukeEffect as NukeEffect };
