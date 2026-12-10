import { SuperWeaponEffect } from './SuperWeaponEffect';
import type { MapTilePosition } from '../map/TileTypes';

export interface PsychicRevealGame<Owner, Tile extends MapTilePosition> {
  mapShroudTrait: {
    getPlayerShroud(player: Owner):
      | {
          revealAround(tile: Tile, radius: number): void;
        }
      | undefined;
  };
  rules: {
    combatDamage?: {
      psychicRevealRadius?: number;
    };
    general: {
      psychicRevealRadius: number | undefined;
      revealTriggerRadius: number;
    };
  };
}

/**
 * YR Psychic Reveal: temporary/local shroud reveal around the target tile.
 */
export class PsychicRevealEffect<
  Owner = unknown,
  Tile extends MapTilePosition = MapTilePosition,
> extends SuperWeaponEffect<unknown, Owner, Tile, PsychicRevealGame<Owner, Tile>> {
  onStart(game: PsychicRevealGame<Owner, Tile>): void {
    const shroud = game.mapShroudTrait.getPlayerShroud(this.owner);
    if (!shroud) return;
    const radius =
      game.rules.combatDamage?.psychicRevealRadius ??
      game.rules.general.psychicRevealRadius ??
      game.rules.general.revealTriggerRadius;
    shroud.revealAround(this.tile, radius);
  }

  onTick(_game: PsychicRevealGame<Owner, Tile>): boolean {
    return true;
  }
}
