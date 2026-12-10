import type { BridgeManager } from '../map/BridgeTypes';
import type { TileCollection } from '../map/TileCollection';
import type { TileOccupation } from '../map/TileOccupation';

/**
 * Unique map-subsystem facades held by {@link ObjectFactory}.
 * Wired from GameMap (`tiles` / `tileOccupation` / `bridges`) — not bare `object`.
 */
export type ObjectFactoryTiles = InstanceType<typeof TileCollection>;
export type ObjectFactoryTileOccupation = TileOccupation;
export type ObjectFactoryBridges = BridgeManager;
