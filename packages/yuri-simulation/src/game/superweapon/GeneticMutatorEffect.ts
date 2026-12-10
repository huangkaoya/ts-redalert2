import { Coords } from '../Coords';
import { Warhead, type WarheadGame, type WarheadTarget } from '../Warhead';
import { ZoneType } from '../gameobject/unit/ZoneType';
import { SpecialWarheadType } from '../SpecialWarheadType';
import { SuperWeaponEffect } from './SuperWeaponEffect';
import type { MapTilePosition3d } from '../map/TileTypes';

const MUTATE_EXPLOSION_DAMAGE = 10_000;
// SuperClass::Launch uses the same ordered 3×3 cell table as the Iron Curtain.
const cellOffsets = [[0, 0], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1]];

type GeneticMutatorTile = WarheadTarget['tile'];
type GeneticMutatorGame = WarheadGame & {
  rules: {
    general: { mutateExplosion: boolean };
    mutateWarhead: string;
    mutateExplosionWarhead: string;
    getWarhead(name: string): ConstructorParameters<typeof Warhead>[0];
  };
};

export class GeneticMutatorEffect extends SuperWeaponEffect<unknown, unknown, MapTilePosition3d, GeneticMutatorGame> {
  onStart(game: GeneticMutatorGame): void {
    const explosion = game.rules.general.mutateExplosion;
    const name = explosion ? game.rules.mutateExplosionWarhead : game.rules.mutateWarhead;
    if (!name) return;
    const warhead = new Warhead(game.rules.getWarhead(name));
    const attacker = { player: this.owner, weapon: warhead.createDummyWeaponInfo() };
    if (explosion) {
      const tile = this.tile as GeneticMutatorTile;
      const elevation = game.map.tileOccupation.getBridgeOnTile(tile)?.tileElevation ?? 0;
      const world = Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z + elevation);
      warhead.detonate(game, MUTATE_EXPLOSION_DAMAGE, tile, elevation, world, ZoneType.Ground,
        undefined, { areaDamage: true }, attacker, SpecialWarheadType.None, undefined, undefined, true);
      return;
    }

    for (const [dx, dy] of cellOffsets) {
      const tile = game.map.tiles.getByMapCoords(this.tile.rx + dx, this.tile.ry + dy);
      if (!tile) continue;
      const onBridge = !!game.map.tileOccupation.getBridgeOnTile(tile);
      for (const object of game.map.getObjectsOnTile(tile)) {
        if (!object.isInfantry() || !object.isSpawned || object.isDestroyed || object.tile !== tile ||
            !!object.onBridge !== onBridge || !object.rules.strength) continue;
        // The non-explosion branch calls ReceiveDamage with IgnoreDefenses.
        warhead.inflictDamage(object.rules.strength, object, attacker, game, true);
      }
    }
  }
}
