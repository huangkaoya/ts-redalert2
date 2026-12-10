import { Coords } from '../Coords';
import { InvulnerabilityKind } from '../gameobject/trait/InvulnerableTrait';
import type { MapTilePosition3d } from '../map/TileTypes';
import type { PowerRuntime } from '../player/trait/PowerTrait';
import { SuperWeaponEffect } from './SuperWeaponEffect';

interface ForceShieldOwner<Owner> {
  powerTrait?: { setBlackoutFor?(duration: number, game: PowerRuntime<Owner>): void };
}

interface ForceShieldObject<Owner> {
  owner?: Owner;
  isDestroyed: boolean;
  isSpawned: boolean;
  position: { worldPosition: Pick<ThreeVector3Like, 'x' | 'y' | 'z'> };
  c4ChargeTrait?: { clearCharge(): void };
  invulnerableTrait?: { setActiveFor(duration: number, currentTick: number, kind: InvulnerabilityKind): void };
  isBuilding(): boolean;
}

export interface ForceShieldGame<Owner> extends PowerRuntime<Owner> {
  currentTick: number;
  rules: {
    general: {
      forceShieldDuration: number;
      forceShieldRadius: number;
      forceShieldBlackoutDuration: number;
    };
  };
  getWorld(): { getAllObjects(): ForceShieldObject<Owner>[] };
  alliances: { areAllied(first: Owner, second: Owner): boolean };
}

export class ForceShieldEffect<Owner extends ForceShieldOwner<Owner>, Tile extends MapTilePosition3d = MapTilePosition3d>
  extends SuperWeaponEffect<unknown, Owner, Tile, ForceShieldGame<Owner>> {
  onStart(game: ForceShieldGame<Owner>): void {
    const { forceShieldDuration, forceShieldRadius, forceShieldBlackoutDuration } = game.rules.general;
    this.owner.powerTrait?.setBlackoutFor?.(forceShieldBlackoutDuration, game);

    const radius = forceShieldRadius * Coords.LEPTONS_PER_TILE;
    const center = Coords.tile3dToWorld(this.tile.rx + 0.5, this.tile.ry + 0.5, this.tile.z);
    // SuperClass::Launch (0x006CD190) skips the origin cell sentinel.
    if ((!this.tile.rx && !this.tile.ry && !this.tile.z) || radius <= 0) return;

    const objects = game.getWorld().getAllObjects();
    for (let index = objects.length - 1; index >= 0; index--) {
      const building = objects[index];
      if (!building.isBuilding() || !building.isSpawned || building.isDestroyed || !building.owner) continue;
      if (building.owner !== this.owner && !game.alliances.areAllied(building.owner, this.owner)) continue;
      const position = building.position.worldPosition;
      // Native CoordStruct stores each elevation level as 104 vertical leptons.
      const height = Coords.worldToTileHeight(position.y - center.y) * 104;
      const distance = Math.sqrt((position.x - center.x) ** 2 + (position.z - center.z) ** 2 + height ** 2);
      if (distance >= radius) continue;
      building.c4ChargeTrait?.clearCharge();
      building.invulnerableTrait?.setActiveFor(forceShieldDuration, game.currentTick, InvulnerabilityKind.ForceShield);
    }
  }
}
