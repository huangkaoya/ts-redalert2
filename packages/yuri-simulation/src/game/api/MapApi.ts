import { TiberiumType } from '../../engine/type/TiberiumType';
import { TiberiumTrait } from '../gameobject/trait/TiberiumTrait';
import { Vector2 } from '../math/Vector2';
import { type TileOccupationTile } from '../map/TileOccupation';
import { SpeedType } from '../type/SpeedType';
import type { TileFoundation } from '../map/tileFinder/TileFinderTypes';
import { runtimePerformanceMonitor } from '../../util/RuntimePerformanceMonitor';

export interface MapApiTile extends TileOccupationTile {}

export interface MapApiPathNode<Tile extends MapApiTile = MapApiTile> {
  onBridge: boolean;
  tile: Tile;
}

export interface MapApiPathOptions<Tile extends MapApiTile = MapApiTile> {
  bestEffort?: boolean;
  excludeNodes?: (node: MapApiPathNode<Tile>) => boolean;
  maxExpandedNodes?: number;
}

export interface MapApiReachability<Tile extends MapApiTile = MapApiTile> {
  getRegionId(node: MapApiPathNode<Tile>): number | undefined;
  isReachable(first: MapApiPathNode<Tile>, second: MapApiPathNode<Tile>): boolean;
}

export interface MapApiResourceData<Tile extends MapApiTile = MapApiTile> {
  gems: number;
  ore: number;
  spawnsOre: boolean;
  tile: Tile;
}

export interface MapApiObject<Tile extends MapApiTile = MapApiTile> {
  id: number;
  rules: {
    spawnsTiberium?: boolean;
  };
  tile: Tile;
  traits: {
    get(trait: unknown): {
      getBailCount(): number;
      getTiberiumType(): TiberiumType;
    };
  };
  isOverlay(): boolean;
  isTerrain(): boolean;
  isTiberium(): boolean;
}

export interface MapApiBridge {
  isHighBridge(): boolean;
}

export interface MapApiTerrain<Tile extends MapApiTile = MapApiTile> {
  computePath(
    speedType: SpeedType,
    infantry: boolean,
    fromTile: Tile,
    fromBridge: boolean,
    toTile: Tile,
    toBridge: boolean,
    options: {
      bestEffort?: boolean;
      excludeTiles?: (node: { onBridge: unknown; tile: Tile }) => boolean;
      maxExpandedNodes?: number;
    },
  ): Array<{ onBridge: unknown; tile: Tile }>;
  getIslandIdMap(speedType: SpeedType, infantry: boolean): {
    get(tile: Tile, onBridge: boolean): number | undefined;
  };
  getPassabilityGeneration(): number;
  getPassableSpeed(tile: Tile, speedType: SpeedType, infantry: boolean, onBridge: boolean): number;
}

export interface MapApiMap<Tile extends MapApiTile = MapApiTile, Object extends MapApiObject<Tile> = MapApiObject<Tile>> {
  getObjectsOnTile(tile: Tile): Object[];
  getTheaterType(): unknown;
  mapBounds: {
    isWithinBounds(tile: Tile): boolean;
  };
  startingLocations: Array<{ x: number; y: number }>;
  terrain: MapApiTerrain<Tile>;
  tileOccupation: {
    getBridgeOnTile(tile: Tile): MapApiBridge | undefined;
  };
  tiles: {
    getByMapCoords(x: number, y: number): Tile | undefined;
    getInRectangle(position: Tile | { x: number; y: number; width: number; height: number }, foundation?: TileFoundation): Tile[];
    getMapSize(): { height: number; width: number };
  };
}

export interface MapApiGame<Tile extends MapApiTile = MapApiTile, Object extends MapApiObject<Tile> = MapApiObject<Tile>> {
  getPlayerByName(name: string): unknown | undefined;
  getWorld(): {
    getAllObjects(): Object[];
  };
  map: MapApiMap<Tile, Object>;
  mapShroudTrait: {
    getPlayerShroud(player: unknown): {
      isShrouded(tile: Tile, elevation: number): boolean;
    } | undefined;
  };
}

export class MapApi<Tile extends MapApiTile = MapApiTile, Object extends MapApiObject<Tile> = MapApiObject<Tile>> {
  private readonly map: MapApiMap<Tile, Object>;

  constructor(private readonly game: MapApiGame<Tile, Object>) {
    this.map = game.map;
  }

  getRealMapSize(): { height: number; width: number } {
    return this.map.tiles.getMapSize();
  }

  getStartingLocations(): Vector2[] {
    return this.map.startingLocations.map((location) => new Vector2(location.x, location.y));
  }

  getTheaterType(): unknown {
    return this.map.getTheaterType();
  }

  getTile(x: number, y: number): Tile | undefined {
    const tile = this.map.tiles.getByMapCoords(x, y);
    if (tile && this.map.mapBounds.isWithinBounds(tile)) return tile;
    return undefined;
  }

  getTilesInRect(position: Tile | { x: number; y: number; width: number; height: number }, foundation?: TileFoundation): Tile[] {
    const tiles = foundation ? this.map.tiles.getInRectangle(position, foundation) : this.map.tiles.getInRectangle(position);
    return tiles.filter((tile) => this.map.mapBounds.isWithinBounds(tile));
  }

  getObjectsOnTile(tile: Tile): number[] {
    return this.map.getObjectsOnTile(tile).map((object) => object.id);
  }

  hasBridgeOnTile(tile: Tile): boolean {
    return !!tile.onBridgeLandType;
  }

  hasHighBridgeOnTile(tile: Tile): boolean {
    return !!this.map.tileOccupation.getBridgeOnTile(tile)?.isHighBridge();
  }

  isPassableTile(tile: Tile, speedType: SpeedType, onBridge: boolean, infantry?: boolean): boolean {
    return this.map.terrain.getPassableSpeed(tile, speedType, infantry ?? speedType === SpeedType.Foot, onBridge) > 0;
  }

  findPath(speedType: SpeedType, infantry: boolean, from: MapApiPathNode<Tile>, to: MapApiPathNode<Tile>, options?: MapApiPathOptions<Tile>): MapApiPathNode<Tile>[] {
    const path = this.game.map.terrain.computePath(speedType, infantry, from.tile, from.onBridge, to.tile, to.onBridge, {
      bestEffort: options?.bestEffort,
      excludeTiles: options?.excludeNodes
        ? (node) =>
            options.excludeNodes!({
              tile: node.tile,
              onBridge: !!node.onBridge,
            })
        : undefined,
      maxExpandedNodes: options?.maxExpandedNodes,
    });
    return path.map((node) => ({ tile: node.tile, onBridge: !!node.onBridge }));
  }

  getReachabilityMap(speedType: SpeedType, infantry: boolean): MapApiReachability<Tile> {
    const terrain = this.game.map.terrain;
    let islandMap = terrain.getIslandIdMap(speedType, infantry);
    let generation = terrain.getPassabilityGeneration();
    const refresh = (): void => {
      const latestGeneration = terrain.getPassabilityGeneration();
      if (latestGeneration !== generation) {
        islandMap = terrain.getIslandIdMap(speedType, infantry);
        generation = terrain.getPassabilityGeneration();
      }
    };
    const getRegionId = (node: MapApiPathNode<Tile>): number | undefined => {
      refresh();
      return islandMap.get(node.tile, node.onBridge);
    };
    return {
      isReachable: (first, second) => {
        const firstRegion = getRegionId(first);
        const secondRegion = getRegionId(second);
        return firstRegion !== undefined && firstRegion === secondRegion;
      },
      getRegionId,
    };
  }

  isVisibleTile(tile: Tile, playerName: string, elevation = 0): boolean {
    runtimePerformanceMonitor.increment('visibleTileQueries');
    const player = this.game.getPlayerByName(playerName);
    if (!player) throw new Error(`Player "${playerName}" doesn't exist`);
    return !this.game.mapShroudTrait.getPlayerShroud(player)?.isShrouded(tile, elevation);
  }

  getTileResourceData(tile: Tile): MapApiResourceData<Tile> | undefined {
    const resource = this.map.getObjectsOnTile(tile).find((object) => (object.isOverlay() && object.isTiberium()) || (object.isTerrain() && object.rules.spawnsTiberium));
    return resource ? this.getResourceData(resource) : undefined;
  }

  getAllTilesResourceData(): MapApiResourceData<Tile>[] {
    const resources: MapApiResourceData<Tile>[] = [];
    for (const object of this.game.getWorld().getAllObjects()) {
      const resource = this.getResourceData(object);
      if (resource) resources.push(resource);
    }
    return resources;
  }

  private getResourceData(object: Object): MapApiResourceData<Tile> | undefined {
    if (object.isOverlay() && object.isTiberium()) {
      const trait = object.traits.get(TiberiumTrait);
      const type = trait.getTiberiumType();
      const bailCount = trait.getBailCount();
      return {
        tile: object.tile,
        ore: type !== TiberiumType.Gems ? bailCount : 0,
        gems: type === TiberiumType.Gems ? bailCount : 0,
        spawnsOre: false,
      };
    }
    if (object.isTerrain() && object.rules.spawnsTiberium)
      return {
        tile: object.tile,
        ore: 0,
        gems: 0,
        spawnsOre: true,
      };
    return undefined;
  }
}
