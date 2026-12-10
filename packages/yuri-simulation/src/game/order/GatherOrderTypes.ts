import type { OreTile, GatherOreGame, GatherOreMiner } from '../gameobject/task/harvester/GatherOreTaskTypes';

/**
 * Canonical GatherOrder contracts.
 * Reuses GatherOre tile/miner/game surfaces — do not invent parallel gather ducks.
 */
export type GatherOrderTile = OreTile;

export interface GatherOrderGame extends GatherOreGame {
  mapShroudTrait: {
    getCommandShroud(owner: GatherOrderSource['owner']): {
      isShrouded(tile: GatherOrderTile, elevation: unknown): boolean;
    } | undefined;
  };
}

export interface GatherOrderSource extends Pick<GatherOreMiner, 'owner' | 'harvesterTrait' | 'isVehicle'> {
  moveTrait: GatherOreMiner['moveTrait'] & {
    isDisabled(): boolean;
  };
}

export interface GatherOrderTarget {
  tile: GatherOrderTile;
  obj?: { tileElevation: unknown };
  isOre: boolean;
}
