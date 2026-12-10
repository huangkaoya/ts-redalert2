import { TileDirection, type TileCollectionTile } from './TileCollection';
import { SpeedType } from '../type/SpeedType';
import { Graph, type GraphLike, type GraphNode } from '../../util/Graph';
import { CompactGraph, CompactGraphIndex } from '../../util/CompactGraph';
import { isCompactPathfindingEnabled } from '../../util/CompactPathfindingRuntime';
import { PathFinder, type PathFinderNode, type PathFinderSearchState } from './pathFinder/PathFinder';
import { RadialTileFinder } from './tileFinder/RadialTileFinder';
import { rectContainsPoint } from '../../util/geometry';
import { getLandType, LandType } from '../type/LandType';
import { hasWarFactoryApron } from './WarFactoryApron';
import { OccupationBits } from '../rules/TerrainRules';
import { runtimePerformanceMonitor } from '../../util/RuntimePerformanceMonitor';
import type { EventLike } from '../../util/event';
import type { TheaterType } from '../../engine/TheaterType';
import { canCrushConcreteWalls } from '../gameobject/unit/Crushing';
import { ZoneType } from '../gameobject/unit/ZoneType';
import type { MovementZone } from '../type/MovementZone';
import { isNativeZonePassable } from './NativeMovementZones';
import { finishNativeDirections, pathCellInDirection, pathDirection } from './NativePathFinishing';
import { findNativePathCells } from './NativePathCellSearch';
import { NativeThreatPath, type NativePathCell, type NativePathGeometry, type NativePathThreat } from './NativeThreatPath';

type TerrainTile = TileCollectionTile;

interface TerrainTiles {
  forEach(callback: (tile: TerrainTile, index: number) => void): void;
  getByMapCoords(rx: number, ry: number): TerrainTile | undefined;
  getNeighbourTile(tile: TerrainTile, direction: TileDirection): TerrainTile | undefined;
}

interface TerrainMapBounds {
  isWithinBounds(tile: TerrainTile): boolean;
  onLocalResize: EventLike<void>;
}

interface TerrainObjectRules {
  crate: boolean;
  crushable: boolean;
  gate: boolean;
  invisibleInGame: boolean;
  leaveRubble: boolean;
  naval?: boolean;
  bib?: boolean;
  numberImpassableRows: number;
  speedType: SpeedType;
  movementZone?: number;
  wall?: boolean;
  weaponsFactory: boolean;
  getOccupationBits(theaterType: TheaterType): number;
  getOccupiedSubCells(theaterType: TheaterType): number[];
}

interface TerrainObjectArt {
  foundation: { width: number; height: number };
}

interface TerrainPathNode {
  tile: TerrainTile;
  onBridge: TerrainObject | undefined;
  forceLandSpeed?: number;
  islandId?: number;
}

interface TerrainObject {
  art: TerrainObjectArt;
  crusher?: boolean;
  isDestroyed: boolean;
  moveTrait: { reservedPathNodes: TerrainPathNode[] };
  onBridge: boolean;
  position: { desiredSubCell: number };
  rules: TerrainObjectRules;
  tile: TerrainTile;
  tileElevation: number;
  zone?: ZoneType;
  isAircraft(): boolean;
  isBridge(): boolean;
  isBridgePlaceholder(): boolean;
  isBuilding(): boolean;
  isHighBridge(): boolean;
  isInfantry(): boolean;
  isOverlay(): boolean;
  isSmudge(): boolean;
  isTerrain(): boolean;
  isTiberium(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
}

interface TerrainTileOccupationChange {
  tiles: TerrainTile[];
  object: TerrainObject;
}

interface TerrainTileOccupation {
  onChange: EventLike<TerrainTileOccupationChange>;
  calculateTilesForGameObject(tile: TerrainTile, object: TerrainObject): TerrainTile[];
  getBridgeOnTile(tile: TerrainTile): TerrainObject | undefined;
  getGroundObjectsOnTile(tile: TerrainTile): TerrainObject[];
  getObjectsOnTile(tile: TerrainTile): TerrainObject[];
}

interface TerrainLandRules {
  getSpeedModifier(speedType: SpeedType): number;
}

interface TerrainRules {
  getLandRules(landType: LandType): TerrainLandRules;
}

interface TerrainPathOptions {
  allowOutsidePlayableArea?: boolean;
  maxExpandedNodes?: number;
  bestEffort?: boolean;
  excludeTiles?: (node: TerrainPathNode) => boolean;
  ignoredBlockers?: TerrainObject[];
  crushWalls?: boolean;
  threatCost?: NativePathThreat;
  nativePath?: { geometry: NativePathGeometry; movementZone: MovementZone; mover?: object };
}

interface TerrainObstacle {
  obj: TerrainObject;
  static: boolean;
}

type PassabilityGraph = GraphLike<string, TerrainPathNode>;
type PassabilityGraphNode = GraphNode<string, TerrainPathNode>;
type TerrainSearchNode = PathFinderNode<string, TerrainPathNode>;
type TerrainSearchState = PathFinderSearchState<string, TerrainPathNode> & { dirX?: number; dirY?: number };

export interface TerrainPathfindingOptions {
  readonly compactPathfinding?: boolean;
}

export interface TerrainPathfindingStorageStats {
  readonly mode: 'legacy' | 'compact';
  readonly graphCount: number;
  readonly nodeCount: number;
  readonly registrySlots: number;
  /** Compact typed-array capacities only; excludes wrappers and the shared ID registry. */
  readonly compactTypedArrayBytes: number;
  readonly activeDirectedEdges: number | null;
}

function distance(left: PathFinderNode<string, TerrainPathNode>, right: PathFinderNode<string, TerrainPathNode>): number {
  const rxDistance = Math.abs(left.data.tile.rx - right.data.tile.rx);
  const ryDistance = Math.abs(left.data.tile.ry - right.data.tile.ry);
  return rxDistance + ryDistance + (Math.SQRT2 - 2) * Math.min(rxDistance, ryDistance);
}

function heuristic(node: PathFinderNode<string, TerrainPathNode>, target: PathFinderNode<string, TerrainPathNode>, state?: TerrainSearchState): number {
  let rxDistance = Math.abs(node.data.tile.rx - target.data.tile.rx);
  let ryDistance = Math.abs(node.data.tile.ry - target.data.tile.ry);
  let result = rxDistance + ryDistance + (Math.SQRT2 - 2) * Math.min(rxDistance, ryDistance);
  if (state?.parent) {
    const parentNode = state.parent.node;
    const dirX = parentNode.data.tile.rx - node.data.tile.rx;
    const dirY = parentNode.data.tile.ry - node.data.tile.ry;
    const parentState = state.parent as TerrainSearchState;
    ((state.dirX = dirX), (state.dirY = dirY), (dirX === parentState.dirX && dirY === parentState.dirY) || (result += 0.2));
  }
  return result;
}

let __export_Terrain: typeof i;
class i {
  readonly #compactGraphIndex: CompactGraphIndex<string> | undefined;
  private nativeHierarchy?: {
    geometry: NativePathGeometry;
    revision: number | undefined;
    generation: number;
    allowOutsidePlayableArea: boolean;
    hierarchy: NativeThreatPath;
  };
  declare tiles: TerrainTiles;
  declare theaterType: TheaterType;
  declare mapBounds: TerrainMapBounds;
  declare tileOccupation: TerrainTileOccupation;
  declare rules: TerrainRules;
  declare passabilityGraphs: Map<string, PassabilityGraph>;
  declare invalidatedTiles: Map<string, Set<TerrainTile>>;
  declare passabilityGeneration: number;
  declare tiberiumMayChangePassability: Set<LandType>;
  declare handleTileOccupationUpdate: (event: TerrainTileOccupationChange) => void;
  declare handleMapBoundsResize: () => void;

  constructor(tiles: TerrainTiles, theaterType: TheaterType, mapBounds: TerrainMapBounds, tileOccupation: TerrainTileOccupation, rules: TerrainRules, options: TerrainPathfindingOptions = {}) {
    if (options.compactPathfinding ?? isCompactPathfindingEnabled()) {
      const ids: string[] = [];
      tiles.forEach((tile) => { ids.push(tile.id, tile.id + '_bridge'); });
      this.#compactGraphIndex = new CompactGraphIndex(ids);
    }
    ((this.tiles = tiles),
      (this.theaterType = theaterType),
      (this.mapBounds = mapBounds),
      (this.tileOccupation = tileOccupation),
      (this.rules = rules),
      (this.passabilityGraphs = new Map()),
      (this.invalidatedTiles = new Map()),
      (this.passabilityGeneration = 0),
      (this.tiberiumMayChangePassability = new Set()),
      (this.handleTileOccupationUpdate = ({ tiles: changedTiles, object }) => {
        const invalidatedTiles = changedTiles.filter((tile) => {
          if (object.isOverlay()) {
            if (object.isBridge()) return true;
            if (object.isTiberium()) {
              const landType = getLandType(tile.terrainType);
              if (this.tiberiumMayChangePassability.has(landType)) return true;
            }
          }
          const speedType = SpeedType.Foot;
          const isInfantry = !object.isTerrain();
          return this.isBlockerObject(object, tile, false, speedType, isInfantry) || (object.isBuilding() && object.rules.leaveRubble);
        });
        invalidatedTiles.length && this.invalidateTiles(invalidatedTiles);
      }),
      (this.handleMapBoundsResize = () => {
        this.passabilityGraphs.clear();
        this.invalidatedTiles.clear();
        this.passabilityGeneration++;
      }),
      tileOccupation.onChange.subscribe(this.handleTileOccupationUpdate),
      mapBounds.onLocalResize.subscribe(this.handleMapBoundsResize),
      this.tiberiumMayChangePassability.clear());
    const tiberiumRules = this.rules.getLandRules(LandType.Tiberium);
    for (const speedType of Object.values(SpeedType).filter((value): value is SpeedType => typeof value !== 'string')) {
      const tiberiumPassable = Boolean(Math.sign(tiberiumRules.getSpeedModifier(speedType)));
      for (const landType of Object.values(LandType).filter((value): value is LandType => typeof value !== 'string'))
        Boolean(Math.sign(this.rules.getLandRules(landType).getSpeedModifier(speedType))) !== tiberiumPassable &&
          this.tiberiumMayChangePassability.add(landType);
    }
  }

  getGraphKey(speedType: SpeedType, isInfantry: boolean, crushWalls = false, allowOutsidePlayableArea = false): string {
    return speedType + '_' + Number(isInfantry) + (crushWalls ? '_crushWalls' : '') + (allowOutsidePlayableArea ? '_allocated' : '');
  }
  getPassabilityGeneration(): number { return this.passabilityGeneration; }

  getPathfindingStorageStats(): TerrainPathfindingStorageStats {
    let nodeCount = 0;
    let compactTypedArrayBytes = 0;
    let activeDirectedEdges = 0;
    for (const graph of this.passabilityGraphs.values()) {
      nodeCount += graph.getNodeCount();
      if (graph instanceof CompactGraph) {
        const stats = graph.getStorageStats();
        compactTypedArrayBytes += stats.nodeOrderBytes + stats.edgePoolBytes;
        activeDirectedEdges += stats.activeDirectedEdges;
      }
    }
    return {
      mode: this.#compactGraphIndex ? 'compact' : 'legacy',
      graphCount: this.passabilityGraphs.size,
      nodeCount,
      registrySlots: this.#compactGraphIndex?.size ?? 0,
      compactTypedArrayBytes,
      activeDirectedEdges: this.#compactGraphIndex ? activeDirectedEdges : null,
    };
  }

  invalidateTiles(tiles: TerrainTile[]): void {
    runtimePerformanceMonitor.increment('passabilityInvalidatedTiles', tiles.length);
    if (!tiles.length) return;
    this.passabilityGeneration++;
    [...this.passabilityGraphs.keys()].forEach((key) => {
      const invalidatedTiles = this.invalidatedTiles.get(key);
      invalidatedTiles ? tiles.forEach((tile) => invalidatedTiles.add(tile)) : this.invalidatedTiles.set(key, new Set(tiles));
    });
  }

  computePath(speedType: SpeedType, isInfantry: boolean, fromTile: TerrainTile, fromBridge: boolean, toTile: TerrainTile, toBridge: boolean, { maxExpandedNodes = Number.POSITIVE_INFINITY, bestEffort = true, excludeTiles, ignoredBlockers = [], crushWalls = false, threatCost, nativePath, allowOutsidePlayableArea = false }: TerrainPathOptions = {}): TerrainPathNode[] {
    const pathfindingStartedAt = runtimePerformanceMonitor.begin('pathfinding');
    runtimePerformanceMonitor.increment('pathCalls');
    try {
      if (allowOutsidePlayableArea && (!this.isWithinPathBounds(fromTile, true) || !this.isWithinPathBounds(toTile, true))) return [];
      const graph = this.computePassabilityGraph(speedType, isInfantry, crushWalls, allowOutsidePlayableArea);
      const ignoredTiles = ignoredBlockers.map((object) => this.tileOccupation.calculateTilesForGameObject(object.tile, object)).reduce((tiles, objectTiles) => tiles.concat(objectTiles), [] as TerrainTile[]);
      ignoredTiles.length && this.updatePassability(ignoredTiles, speedType, isInfantry, graph, ignoredBlockers, undefined, crushWalls, allowOutsidePlayableArea);
      const fromNodeId = this.getNodeId(fromTile, fromBridge);
      const hadFromNode = graph.hasNode(fromNodeId);
      hadFromNode || this.updatePassability([fromTile], speedType, isInfantry, graph, ignoredBlockers, 1, crushWalls, allowOutsidePlayableArea);
      const toNodeId = this.getNodeId(toTile, toBridge);
      const hadToNode = graph.hasNode(toNodeId);
      let canReach: (tile: TerrainTile, onBridge: boolean) => boolean;
      const sourceWasPassable = hadFromNode && !ignoredTiles.length;
      if (sourceWasPassable) {
        const islands = this.getIslandIdMap(speedType, isInfantry, crushWalls, allowOutsidePlayableArea);
        const islandId = islands.get(fromTile, fromBridge);
        canReach = (tile, onBridge) => islands.get(tile, onBridge) === islandId;
      } else canReach = (tile, onBridge) => 0 < this.getPassableSpeed(tile, speedType, isInfantry, onBridge, ignoredBlockers, false, undefined, crushWalls, allowOutsidePlayableArea);
      if (!hadToNode || !canReach(toTile, toBridge)) {
        const alternative = bestEffort
          ? new RadialTileFinder(
            this.tiles, this.mapBounds, toTile, { width: 1, height: 1 }, 1, sourceWasPassable ? 15 : 5,
            (tile) => canReach(tile, false) && Math.abs(tile.z - toTile.z) < 2 && !excludeTiles?.({ tile, onBridge: undefined }),
            !allowOutsidePlayableArea,
          ).getNextTile()
          : undefined;
        if (alternative) ((toTile = alternative), (toBridge = false));
        else {
          if (sourceWasPassable) return (ignoredTiles.length && this.updatePassability(ignoredTiles, speedType, isInfantry, graph, [], undefined, crushWalls, allowOutsidePlayableArea), []);
          (graph.addNode(toNodeId, { tile: toTile, onBridge: undefined }), (maxExpandedNodes = Math.min(maxExpandedNodes, 500)));
        }
      }
      const searchOptions = { bestEffort, maxExpandedNodes, excludeTiles, threatCost, nativePath, allowOutsidePlayableArea };
      let path = this.searchPath(graph, fromNodeId, this.getNodeId(toTile, toBridge), searchOptions)
        .map((node) => ({ tile: node.data.tile, onBridge: node.data.onBridge }));
      if (path.length < 2 || (excludeTiles && path.length && ((!bestEffort && path[0].tile !== toTile) || path[path.length - 1].tile !== fromTile))) path = [];
      if (!hadFromNode) {
        graph.removeNode(fromNodeId);
        this.updatePassability([fromTile], speedType, isInfantry, graph, [], undefined, crushWalls, allowOutsidePlayableArea);
      }
      if (!hadToNode) graph.removeNode(toNodeId);
      if (ignoredTiles.length) this.updatePassability(ignoredTiles, speedType, isInfantry, graph, [], undefined, crushWalls, allowOutsidePlayableArea);
      runtimePerformanceMonitor.increment('pathResultNodes', path.length);
      return path;
    } finally {
      runtimePerformanceMonitor.end('pathfinding', pathfindingStartedAt);
    }
  }

  private searchPath(
    graph: PassabilityGraph, fromId: string, toId: string,
    { bestEffort, maxExpandedNodes, excludeTiles, threatCost, nativePath, allowOutsidePlayableArea = false }: TerrainPathOptions,
  ): TerrainSearchNode[] {
    if (!threatCost || !nativePath || fromId === toId) {
      return PathFinder(graph, { bestEffort, maxExpandedNodes, excludedNodes: excludeTiles, distance, heuristic }).find(fromId, toId);
    }
    const startNode = graph.getNode(fromId);
    const goalNode = graph.getNode(toId);
    if (!startNode || !goalNode) return [];
    const source = startNode.data;
    const target = goalNode.data;
    const { geometry, movementZone, mover } = nativePath;
    const from = source.tile;
    const to = target.tile;
    const sourceDeck = !!source.onBridge?.isHighBridge();
    const targetDeck = !!target.onBridge?.isHighBridge();
    const sourceRegion = geometry.getZoneId?.(from, movementZone, sourceDeck);
    const targetRegion = geometry.getZoneId?.(to, movementZone, targetDeck);
    if (sourceRegion !== undefined && targetRegion !== undefined && sourceRegion !== targetRegion &&
      this.mapBounds.isWithinBounds(from) && this.mapBounds.isWithinBounds(to)) return [];
    const revision = geometry.getRevision?.();
    const inside = (cell: NativePathCell) => {
      const tile = this.tiles.getByMapCoords(cell.rx, cell.ry);
      return !!tile && this.isWithinPathBounds(tile, allowOutsidePlayableArea);
    };
    if (!this.nativeHierarchy || this.nativeHierarchy.geometry !== geometry || this.nativeHierarchy.revision !== revision ||
      this.nativeHierarchy.generation !== this.passabilityGeneration ||
      this.nativeHierarchy.allowOutsidePlayableArea !== allowOutsidePlayableArea) {
      const tiles: TerrainTile[] = [];
      this.tiles.forEach(tile => tiles.push(tile));
      const hierarchy = new NativeThreatPath(tiles, geometry, inside);
      this.nativeHierarchy = { geometry, revision, generation: this.passabilityGeneration, allowOutsidePlayableArea, hierarchy };
    }
    const { hierarchy } = this.nativeHierarchy;
    const fromProjection = sourceDeck ? hierarchy.projectBridgePathCell(from) : from;
    const toProjection = targetDeck ? hierarchy.projectBridgePathCell(to) : to;
    const canEnterZone = (type: number) => isNativeZonePassable(movementZone, type);
    const excluded: [Set<string>, Set<string>, Set<string>] = [new Set(), new Set(), new Set()];
    let routes = hierarchy.precheck(fromProjection, toProjection, canEnterZone, threatCost, excluded, movementZone);
    let path: TerrainSearchNode[] = [];
    const neighborTiles = (cell: NativePathCell): TerrainTile[] => {
      const tile = this.tiles.getByMapCoords(cell.rx, cell.ry);
      if (!tile) return [];
      const nodes: PassabilityGraphNode[] = [];
      for (const deck of [false, true]) {
        graph.getNode(this.getNodeId(tile, deck))?.neighbors.forEach(node => {
          if (!excludeTiles?.(node.data)) nodes.push(node);
        });
      }
      return nodes.map(node => node.data.tile);
    };
    const goalReached = () => path[0]?.id === toId && path[path.length - 1]?.id === fromId;
    const blockerNeighbors = new Map<TerrainTile, boolean>();
    const hasBlockerNeighbor = (tile: TerrainTile) => {
      const cached = blockerNeighbors.get(tile);
      if (cached !== undefined) return cached;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const at = this.tiles.getByMapCoords(tile.rx + dx, tile.ry + dy);
          if (!at) continue;
          if (this.tileOccupation.getObjectsOnTile(at).some(object => object !== mover && !object.isDestroyed &&
            (object.isBuilding?.() || ((dx !== 0 || dy !== 0) && object.tile === at &&
              (object.isTerrain?.() || (object.isOverlay?.() && object.rules.wall) ||
                (object.isUnit?.() && object.zone !== ZoneType.Air)))))) {
            blockerNeighbors.set(tile, true);
            return true;
          }
        }
      }
      blockerNeighbors.set(tile, false);
      return false;
    };
    const find = (corridor?: ReadonlySet<number>, onDiscover?: (node: TerrainPathNode) => void) => {
      return findNativePathCells(startNode, goalNode, maxExpandedNodes ?? Infinity, node =>
        !excludeTiles?.(node) && (!corridor || !!node.onBridge?.isHighBridge() ||
          corridor.has(hierarchy.zoneAt(0, node.tile)) || hasBlockerNeighbor(node.tile)), onDiscover);
    };
    // 0x0042CB22 falls back to the plain cell search if the initial hierarchy
    // does not pass. A failed marked search repairs up to four crossings.
    if (!routes) path = find();
    for (let attempt = 0; routes && attempt < 5; attempt++) {
      const route = routes[0];
      const corridor = new Set(route);
      let progress = from;
      let progressIndex = 0;
      path = find(corridor, node => {
        if (route[progressIndex + 1] === hierarchy.zoneAt(0, node.tile)) {
          progressIndex++;
          progress = node.tile;
        }
      });
      if (goalReached() || !path.length || attempt === 4) break;
      if (!hierarchy.updateEdges(progress, routes, excluded, neighborTiles, inside)) {
        path = find();
        break;
      }
      routes = hierarchy.precheck(fromProjection, toProjection, canEnterZone, threatCost, excluded, movementZone);
    }
    return goalReached() ? this.finishThreatPath(graph, path, threatCost, excludeTiles, mover) : bestEffort ? path : [];
  }

  private finishThreatPath(
    graph: PassabilityGraph, reversed: TerrainSearchNode[], threat: NativePathThreat,
    excluded: TerrainPathOptions['excludeTiles'], mover: object | undefined,
  ): TerrainSearchNode[] {
    if (reversed.length < 3) return reversed;
    const original = reversed.slice().reverse();
    const height = (node: TerrainSearchNode) => node.data.tile.z + (node.data.onBridge?.tileElevation ?? 0);
    const directions = original.slice(1).map((node, index) => pathDirection(original[index].data.tile, node.data.tile));
    if (directions.includes(-1)) return reversed;
    const source = original[0];
    const start = source.data.tile;
    const locate = (cell: NativePathCell, z: number): PassabilityGraphNode | undefined => {
      const tile = this.tiles.getByMapCoords(cell.rx, cell.ry);
      if (!tile) return;
      const deck = graph.getNode(this.getNodeId(tile, true));
      if (deck && height(deck) === z) return deck;
      return graph.getNode(this.getNodeId(tile, false));
    };
    const edge = (node: TerrainSearchNode, to: NativePathCell): TerrainSearchNode | undefined => {
      let match: TerrainSearchNode | undefined;
      node.neighbors.forEach(candidate => {
        if (!match && candidate.data.tile.rx === to.rx && candidate.data.tile.ry === to.ry && !excluded?.(candidate.data)) match = candidate;
      });
      return match;
    };
    const finished = finishNativeDirections(start, directions, original.slice(0, -1).map(height), {
      canEnter: (from, to, z) => {
        const node = locate(from, z);
        const target = node && edge(node, to);
        return !!target && !this.tileOccupation.getObjectsOnTile(target.data.tile).some(object =>
          object !== mover && object.isUnit?.() && !object.isDestroyed && object.tile === target.data.tile &&
          object.zone !== ZoneType.Air && !!object.onBridge === !!target.data.onBridge);
      },
      getHeight: (cell, incoming) => {
        const located = locate(cell, incoming);
        return located ? height(located) : incoming;
      },
    }, threat);
    const path = [source];
    let node = source;
    for (const direction of finished) {
      const next = edge(node, pathCellInDirection(node.data.tile, direction));
      if (!next) return reversed;
      path.push(next);
      node = next;
    }
    return node === reversed[0] ? path.reverse() : reversed;
  }

  computeAllPassabilityGraphs(): void {
    Object.keys(SpeedType).forEach((key) => {
      const speedType = Number(key);
      Number.isNaN(speedType) || speedType === SpeedType.Winged || (this.computePassabilityGraph(speedType, false), this.computePassabilityGraph(speedType, true));
    });
  }

  computePassabilityGraph(speedType: SpeedType, isInfantry: boolean, crushWalls = false, allowOutsidePlayableArea = false): PassabilityGraph {
    const key = this.getGraphKey(speedType, isInfantry, crushWalls, allowOutsidePlayableArea);
    let graph = this.passabilityGraphs.get(key);
    if (graph) {
      const invalidatedTiles = this.invalidatedTiles.get(key);
      if (invalidatedTiles?.size) {
        runtimePerformanceMonitor.increment('passabilityRefreshes');
        runtimePerformanceMonitor.increment('passabilityDirtyTiles', invalidatedTiles.size);
        this.updatePassability([...invalidatedTiles], speedType, isInfantry, graph, [], undefined, crushWalls, allowOutsidePlayableArea);
        invalidatedTiles.clear();
        this.computeIslandIds(graph);
      }
    } else {
      graph = this.#compactGraphIndex
        ? new CompactGraph<string, TerrainPathNode>(this.#compactGraphIndex)
        : new Graph<string, TerrainPathNode>();
      this.passabilityGraphs.set(key, graph);
      this.tiles.forEach((tile) => {
        this.computePassability(tile, speedType, isInfantry, graph!, [], undefined, crushWalls, allowOutsidePlayableArea);
      });
      this.computeIslandIds(graph);
    }
    return graph;
  }

  updatePassability(tiles: TerrainTile[], speedType: SpeedType, isInfantry: boolean, graph: PassabilityGraph, ignoredBlockers: TerrainObject[] = [], forceLandSpeed?: number, crushWalls = false, allowOutsidePlayableArea = false): void {
    const affectedTiles = new Set<TerrainTile>();
    tiles.forEach((tile) => {
      [tile, this.tiles.getNeighbourTile(tile, TileDirection.Right), this.tiles.getNeighbourTile(tile, TileDirection.BottomRight), this.tiles.getNeighbourTile(tile, TileDirection.Bottom), this.tiles.getNeighbourTile(tile, TileDirection.BottomLeft)]
        .filter((neighbor): neighbor is TerrainTile => neighbor !== undefined)
        .forEach((neighbor) => affectedTiles.add(neighbor));
    });
    const islandIds = new Map<string, number | undefined>();
    (tiles.forEach((tile) => {
      for (const node of [graph.getNode(this.getNodeId(tile, false)), graph.getNode(this.getNodeId(tile, true))])
        node && (islandIds.set(node.id, node.data.islandId), graph.removeNode(node.id));
    }),
      affectedTiles.forEach((tile) => {
        this.computePassability(tile, speedType, isInfantry, graph, ignoredBlockers, forceLandSpeed && tiles.includes(tile) ? forceLandSpeed : undefined, crushWalls, allowOutsidePlayableArea);
      }),
      islandIds.forEach((islandId, nodeId) => {
        const node = graph.getNode(nodeId);
        node && (node.data.islandId = islandId);
      }));
  }

  computePassability(tile: TerrainTile, speedType: SpeedType, isInfantry: boolean, graph: PassabilityGraph, ignoredBlockers: TerrainObject[] = [], forceLandSpeed?: number, crushWalls = false, allowOutsidePlayableArea = false): void {
    const directions = [TileDirection.Left, TileDirection.TopLeft, TileDirection.Top, TileDirection.TopRight];
    if (forceLandSpeed || this.getPassableSpeed(tile, speedType, isInfantry, false, ignoredBlockers, false, undefined, crushWalls, allowOutsidePlayableArea)) {
      const nodeId = this.getNodeId(tile, false);
      graph.hasNode(nodeId) || graph.addNode(nodeId, { tile, onBridge: undefined, forceLandSpeed });
      for (const direction of directions) this.connectTiles(tile, undefined, direction, speedType, isInfantry, graph, ignoredBlockers, crushWalls, allowOutsidePlayableArea);
    }
    const bridge = this.tileOccupation.getBridgeOnTile(tile);
    if (bridge && (forceLandSpeed || this.getPassableSpeed(tile, speedType, isInfantry, true, ignoredBlockers, false, undefined, false, allowOutsidePlayableArea))) {
      const nodeId = this.getNodeId(tile, true);
      graph.hasNode(nodeId) || graph.addNode(nodeId, { tile, onBridge: bridge, forceLandSpeed });
      for (const direction of directions) this.connectTiles(tile, bridge, direction, speedType, isInfantry, graph, ignoredBlockers, crushWalls, allowOutsidePlayableArea);
    }
  }

  connectTiles(tile: TerrainTile, bridge: TerrainObject | undefined, direction: TileDirection, speedType: SpeedType, isInfantry: boolean, graph: PassabilityGraph, ignoredBlockers: TerrainObject[] = [], crushWalls = false, allowOutsidePlayableArea = false): void {
    let neighbor = this.tiles.getNeighbourTile(tile, direction);
    if (neighbor) {
      let neighborBridge = this.tileOccupation.getBridgeOnTile(neighbor);
      let maxElevationDifference = bridge || neighborBridge ? 0 : 1;
      if (Math.abs(tile.z + (bridge?.tileElevation ?? 0) - (neighbor.z + (neighborBridge?.tileElevation ?? 0))) > maxElevationDifference) {
        if ((!neighborBridge?.isHighBridge() && !bridge?.isHighBridge()) || Math.abs(tile.z - neighbor.z) !== 0 || !graph.hasNode(this.getNodeId(tile, false))) return;
        ((bridge = undefined), (neighborBridge = undefined));
      }
      const neighborNodeId = this.getNodeId(neighbor, !!neighborBridge);
      let neighborNode = graph.getNode(neighborNodeId);
      this.getPassableSpeed(neighbor, speedType, isInfantry, !!neighborBridge, ignoredBlockers, false, neighborNode?.data.forceLandSpeed, crushWalls, allowOutsidePlayableArea) &&
        ((neighborNode = neighborNode ?? graph.addNode(neighborNodeId, { tile: neighbor, onBridge: neighborBridge })),
          graph.getNode(this.getNodeId(tile, !!bridge))!.addLink(neighborNode));
    }
  }

  getNodeId(tile: TerrainTile, onBridge: boolean): string { return tile.id + (onBridge ? '_bridge' : ''); }

  computeIslandIds(graph: PassabilityGraph): void {
    const connectivityStartedAt = runtimePerformanceMonitor.begin('connectivity');
    runtimePerformanceMonitor.increment('connectivityRebuilds');
    runtimePerformanceMonitor.increment('connectivityNodesVisited', graph.getNodeCount());
    try {
      let islandId = 1;
      (graph.forEachNode((node) => {
        node.data.islandId = undefined;
      }),
      graph.forEachNode((node) => {
        node.data.islandId || this.floodIslandId(node, islandId++);
      }));
    } finally {
      runtimePerformanceMonitor.end('connectivity', connectivityStartedAt);
    }
  }

  floodIslandId(node: PassabilityGraphNode, islandId: number): void {
    let stackPops = 0;
    let scannedEdges = 0;
    node.data.islandId = islandId;
    const nodes = [node];
    for (; nodes.length; ) {
      const currentNode = nodes.pop()!;
      stackPops++;
      for (const neighbor of currentNode.neighbors) {
        scannedEdges++;
        if (!neighbor.data.islandId) {
          neighbor.data.islandId = islandId;
          nodes.push(neighbor);
        }
      }
    }
    runtimePerformanceMonitor.increment('connectivityStackPops', stackPops);
    runtimePerformanceMonitor.increment('connectivityEdgesScanned', scannedEdges);
  }

  getIslandIdMap(speedType: SpeedType, isInfantry: boolean, crushWalls = false, allowOutsidePlayableArea = false): { get(tile: TerrainTile, onBridge: boolean): number | undefined } {
    const graph = this.computePassabilityGraph(speedType, isInfantry, crushWalls, allowOutsidePlayableArea);
    return { get: (tile, onBridge) => graph.getNode(this.getNodeId(tile, onBridge))?.data.islandId };
  }

  private isWithinPathBounds(tile: TerrainTile, allowOutsidePlayableArea: boolean): boolean {
    return allowOutsidePlayableArea
      ? this.tiles.getByMapCoords(tile.rx, tile.ry) === tile
      : this.mapBounds.isWithinBounds(tile);
  }

  getPassableSpeed(tile: TerrainTile, speedType: SpeedType, isInfantry: boolean, onBridge: boolean, ignoredBlockers: TerrainObject[] = [], ignoreObjects = false, forceLandSpeed?: number, crushWalls = false, allowOutsidePlayableArea = false): number {
    if (!this.isWithinPathBounds(tile, allowOutsidePlayableArea)) return 0;
    return this.getAllocatedTilePassableSpeed(tile, speedType, isInfantry, onBridge, ignoredBlockers, ignoreObjects, forceLandSpeed, crushWalls);
  }

  getAllocatedTilePassableSpeed(tile: TerrainTile, speedType: SpeedType, isInfantry: boolean, onBridge: boolean, ignoredBlockers: TerrainObject[] = [], ignoreObjects = false, forceLandSpeed?: number, crushWalls = false): number {
    let landType = onBridge ? tile.onBridgeLandType : tile.landType;
    if (landType === undefined) return 0;
    landType === LandType.Wall && (speedType === SpeedType.Track || crushWalls) && (landType = getLandType(tile.terrainType));
    const landRules = this.rules.getLandRules(landType);
    const speed = forceLandSpeed || landRules.getSpeedModifier(speedType);
    if (!speed) return 0;
    if (!ignoreObjects)
      for (const object of this.tileOccupation.getObjectsOnTile(tile))
        if (this.isBlockerObject(object, tile, onBridge, speedType, isInfantry, crushWalls) && !ignoredBlockers.includes(object)) return 0;
    return speed;
  }

  isBlockerObject(object: TerrainObject, tile: TerrainTile, onBridge: boolean, speedType: SpeedType, isInfantry: boolean, crushWalls = false): boolean {
    if (crushWalls && !onBridge && object.isOverlay() && object.rules.wall) return false;
    if (object.rules.crushable && [SpeedType.Track, SpeedType.Hover].includes(speedType)) return false;
    if (object.isTerrain()) return !isInfantry || object.rules.getOccupationBits(this.theaterType) === OccupationBits.All;
    if (object.isBuilding()) {
      if (object.rules.invisibleInGame) return false;
      if (object.isDestroyed && object.rules.leaveRubble) return false;
      if (object.rules.gate) return false;
      const foundation = object.art.foundation;
      const landWeaponsFactory = object.rules.weaponsFactory && !object.rules.naval;
      const impassableRows = isInfantry
        ? foundation.width
        : landWeaponsFactory
          ? foundation.width - Number(hasWarFactoryApron(object.rules))
          : object.rules.numberImpassableRows || foundation.width;
      return rectContainsPoint({ x: object.tile.rx, y: object.tile.ry, width: impassableRows - 1, height: foundation.height - 1 }, { x: tile.rx, y: tile.ry });
    }
    return !(object.isAircraft() || object.isInfantry() || object.isVehicle() || object.isSmudge() || (object.isOverlay() && ((onBridge && object.isBridge()) || (!onBridge && object.isHighBridge()) || object.isTiberium() || object.rules.crate || object.isBridgePlaceholder())));
  }

  findObstacles(pathNode: TerrainPathNode, object: TerrainObject): TerrainObstacle[] {
    const speedType = object.rules.speedType;
    const isInfantry = object.isInfantry();
    const crushWalls = canCrushConcreteWalls(object) && !pathNode.onBridge;
    const obstacles: TerrainObstacle[] = [];
    let isStatic = false;
    for (const candidate of this.tileOccupation.getGroundObjectsOnTile(pathNode.tile))
      if (candidate !== object &&
        ((isStatic = this.isBlockerObject(candidate, pathNode.tile, !!pathNode.onBridge, speedType, isInfantry, crushWalls)) ||
          (candidate.isUnit() && ((candidate.tile === pathNode.tile && candidate.onBridge === !!pathNode.onBridge) || candidate.moveTrait.reservedPathNodes.find((node) => node.tile === pathNode.tile && !!node.onBridge == !!pathNode.onBridge))) ||
          ([SpeedType.Track, SpeedType.Hover].includes(speedType) && candidate.rules.crushable) ||
          (crushWalls && candidate.isOverlay() && candidate.rules.wall) ||
          (isInfantry && candidate.isTerrain()) ||
          (candidate.isBuilding() && candidate.rules.gate))) {
        const obstacle: TerrainObstacle = { obj: candidate, static: isStatic };
        candidate.isInfantry() && isInfantry
          ? candidate.position.desiredSubCell === object.position.desiredSubCell && obstacles.push(obstacle)
          : (candidate.isTerrain() && isInfantry && !candidate.rules.getOccupiedSubCells(this.theaterType).includes(object.position.desiredSubCell)) || obstacles.push(obstacle);
      }
    return obstacles;
  }

  dispose(): void {
    (this.tileOccupation.onChange.unsubscribe(this.handleTileOccupationUpdate), this.mapBounds.onLocalResize.unsubscribe(this.handleMapBoundsResize));
  }
}
__export_Terrain = i;
export { __export_Terrain as Terrain };
