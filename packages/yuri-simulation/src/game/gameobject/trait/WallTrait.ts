import { LandType } from '../../type/LandType';
import { CardinalTileFinder } from '../../map/tileFinder/CardinalTileFinder';
import type { DirectionalTileCollection } from '../../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds } from '../../map/tileFinder/TileFinderTypes';
import { wallTypes } from '../../map/wallTypes';
import type { MapTilePosition3d } from '../../map/TileTypes';
import { NotifyDamage } from './interface/NotifyDamage';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyUnspawn } from './interface/NotifyUnspawn';

type WallDirection = [number, number];
export interface WallTile extends MapTilePosition3d { landType: LandType; }
export interface WallObject { tile: WallTile; name: string; value: number; rules: { name: string }; wallTrait: { linkedDamageHandled: boolean; wallType: number }; healthTrait: { health: number; inflictDamage(damage: number, attacker: unknown, game: WallGame): void }; isBuilding(): boolean; isOverlay(): boolean; }
export interface WallMap { tiles: DirectionalTileCollection<WallTile> & { getAllNeighbourTiles(tile: WallTile): WallTile[] }; mapBounds: TileFinderBounds<WallTile>; getObjectsOnTile(tile: WallTile): WallObject[]; }
export interface WallGame { map: WallMap; destroyObject(object: WallObject, attacker: unknown): void; }
export interface AdjacentWallData { direction: WallDirection; tile: WallTile; wall: WallObject; }

let __export_WallTrait: typeof l;
class l {
  linkedDamageHandled: boolean; wallType: number;
  constructor() { ((this.linkedDamageHandled = !1), (this.wallType = 0)); }
  [NotifySpawn.onSpawn](object: WallObject, game: WallGame): void { object.isBuilding() ? this.connectWall(object, game.map) : (this.wallType = object.value); }
  [NotifyUnspawn.onUnspawn](object: WallObject, game: WallGame): void { this.updateAdjacentWalls(object, game.map); }
  [NotifyDamage.onDamage](object: WallObject, game: WallGame, damage: number, attacker: unknown): void { if (!this.linkedDamageHandled) { var linkedDamage = Math.floor(damage / 2); if (linkedDamage) for (var tile of game.map.tiles.getAllNeighbourTiles(object.tile)) if (tile.landType === LandType.Wall) { let wall = game.map.getObjectsOnTile(tile).find((candidate) => (candidate.isBuilding() || candidate.isOverlay()) && candidate.wallTrait); ((wall!.wallTrait.linkedDamageHandled = !0), wall!.healthTrait.inflictDamage(linkedDamage, attacker, game), (wall!.wallTrait.linkedDamageHandled = !1), wall!.healthTrait.health || game.destroyObject(wall!, attacker)); } } }
  updateAdjacentWalls(object: WallObject, map: WallMap): void { let finder = new CardinalTileFinder(map.tiles, map.mapBounds, object.tile, 1, 1); for (finder.diagonal = !1; (tile = finder.getNextTile()); ) { var tile, wall = map.getObjectsOnTile(tile).find((candidate) => (candidate.isBuilding() || candidate.isOverlay()) && candidate.name === object.rules.name); wall && this.connectWall(wall, map); } }
  connectWall(object: WallObject, map: WallMap): void { let adjacent = this.getAdjacentWallData(object.tile, object.name, map); (this.updateWallType(object, adjacent.map((entry) => entry.direction)), adjacent.forEach((entry) => { let next = this.getAdjacentWallData(entry.tile, entry.wall.name, map); this.updateWallType(entry.wall, next.map((item) => item.direction)); })); }
  updateWallType(object: WallObject, directions: WallDirection[]): void { let mask = [0, 0, 0, 0]; for (var direction of directions) (0 === direction[0] && -1 === direction[1] && (mask[0] = 1), 1 === direction[0] && 0 === direction[1] && (mask[1] = 1), 0 === direction[0] && 1 === direction[1] && (mask[2] = 1), -1 === direction[0] && 0 === direction[1] && (mask[3] = 1)); var wallType = this.findWallType(mask); ((object.wallTrait.wallType = wallType), object.isOverlay() && (object.value = wallType)); }
  findWallType(mask: number[]): number { for (let index = 0; index < wallTypes.length; ++index) { var candidate = wallTypes[index]; if (candidate[0] === mask[0] && candidate[1] === mask[1] && candidate[2] === mask[2] && candidate[3] === mask[3]) return index; } return (console.warn('Invalid wall directions', mask), 0); }
  getAdjacentWallData(tile: WallTile, name: string, map: WallMap): AdjacentWallData[] { var direction, wall: WallObject | undefined; let result: AdjacentWallData[] = []; for (direction of [[0,1],[0,-1],[1,0],[-1,0]] as WallDirection[]) { var coordinates = { x: tile.rx + direction[0], y: tile.ry + direction[1] }, adjacentTile = map.tiles.getByMapCoords(coordinates.x, coordinates.y); adjacentTile && (wall = map.getObjectsOnTile(adjacentTile).find((candidate) => (candidate.isBuilding() || candidate.isOverlay()) && candidate.name === name)) && result.push({ direction, tile: adjacentTile, wall }); } return result; }
}
__export_WallTrait = l;
export { __export_WallTrait as WallTrait };
