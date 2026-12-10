import type { MapTilePosition3d } from '../../map/TileTypes';

export type WarheadTile = MapTilePosition3d;
export type WarheadBridge = { tileElevation: number };
export type WeaponDefinition = { warhead: string; damage: number };
export type WarheadRuntime = {
  gameOpts: { destroyableBridges: boolean };
  map: {
    getTileAtWaypoint(waypoint: string | number): WarheadTile | undefined;
    tileOccupation: { getBridgeOnTile(tile: WarheadTile): WarheadBridge | undefined };
    getTileZone(tile: WarheadTile): unknown;
  };
  rules: { getWarhead(name: string): object; getWeaponByInternalId(id: number): WeaponDefinition };
  createTarget(bridge: WarheadBridge | undefined, tile: WarheadTile): unknown;
};
