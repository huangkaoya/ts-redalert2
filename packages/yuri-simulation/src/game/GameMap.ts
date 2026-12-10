import { TileCollection, type TileCollectionTile } from './map/TileCollection';
import { TileOccupation } from './map/TileOccupation';
import { Terrain } from './map/Terrain';
import { MapBounds } from './map/MapBounds';
import { Bridges } from './map/Bridges';
import { QuadTree } from '../util/QuadTree';
import { TileOcclusion } from './map/TileOcclusion';
import { AutoLat } from './theater/AutoLat';
import { TheaterType } from '../engine/TheaterType';
import type {
  MapFile,
  ScenarioScriptType,
  ScenarioTaskForce,
  ScenarioTeamType,
  StartingLocation,
} from '../data/MapFile';
import type { MapLighting } from '../data/map/MapLighting';
import type { ScenarioAiTriggerType } from '../data/map/team/ScenarioAiTriggerType';
import {
  mergeScenarioAiTriggers,
  readScenarioTeamCatalog,
  type ScenarioTeamCatalog,
} from '../data/map/team/ScenarioTeamCatalog';
import type { IniFile } from '../data/IniFile';
import { Vector2 } from './math/Vector2';
import { Box2 } from './math/Box2';
import { NativeMovementZoneMap } from './map/NativeMovementZoneMap';
import type { NativeMovementZones, NativeZoneCellPosition } from './map/NativeMovementZones';
import type { MovementZone } from './type/MovementZone';

export type GameMapFile = Pick<
  MapFile,
  | 'tiles'
  | 'tags'
  | 'cellTags'
  | 'theaterType'
  | 'lighting'
  | 'ionLighting'
  | 'dominatorLighting'
  | 'dominatorAmbientChangeRate'
  | 'triggers'
  | 'variables'
  | 'waypoints'
  | 'terrains'
  | 'overlays'
  | 'smudges'
  | 'structures'
  | 'infantries'
  | 'vehicles'
  | 'aircrafts'
  | 'homeCell'
  | 'startingLocations'
  | 'fullSize'
  | 'localSize'
  | 'scenarioScripts'
  | 'scenarioTaskForces'
  | 'scenarioTeams'
  | 'scenarioAiTriggers'
  | 'getSection'
>;

type GameMapTiles = InstanceType<typeof TileCollection>;
type GameMapOcclusion = InstanceType<typeof TileOcclusion>;
type GameMapTerrain = InstanceType<typeof Terrain>;

interface GameTechno {
  tile: TileCollectionTile;
  centerTile: TileCollectionTile;
  isBuilding(): boolean;
}

let __export_GameMap: typeof i;
class i {
  declare mapFile: GameMapFile;
  declare tiles: GameMapTiles;
  declare mapBounds: MapBounds;
  declare tileOccupation: TileOccupation;
  declare tileOcclusion: GameMapOcclusion;
  declare terrain: GameMapTerrain;
  declare bridges: Bridges;
  declare technosByTile: QuadTree<GameTechno>;
  private readonly scenarioAiCatalog?: ScenarioTeamCatalog;
  private readonly scenarioLocalCatalog?: ScenarioTeamCatalog;
  private readonly usesMultiplayerAiTriggerRules?: boolean;
  private scenarioAiTriggers?: ScenarioAiTriggerType[];
  private scenarioScriptOrder?: string[];
  private scenarioTeamOrder?: string[];
  private nativeZoneMap?: NativeMovementZoneMap;
  private readonly nativeZoneRules: ConstructorParameters<typeof NativeMovementZoneMap>[4];

  get startingLocations(): StartingLocation[] {
    return this.mapFile.startingLocations;
  }
  get waypoints(): GameMapFile['waypoints'] {
    return this.mapFile.waypoints;
  }
  get homeCell(): number | undefined {
    return this.mapFile.homeCell;
  }
  constructor(
    mapFile: GameMapFile,
    tileSets: unknown,
    rules: { general: unknown },
    mapRandom: unknown,
    scenarioAiIni?: IniFile,
    usesMultiplayerAiTriggerRules?: boolean,
  ) {
    this.usesMultiplayerAiTriggerRules = usesMultiplayerAiTriggerRules;
    this.nativeZoneRules = rules as unknown as ConstructorParameters<typeof NativeMovementZoneMap>[4];
    this.scenarioAiCatalog = scenarioAiIni
      ? readScenarioTeamCatalog(scenarioAiIni, mapFile)
      : undefined;
    this.scenarioLocalCatalog = this.scenarioAiCatalog
      ? readScenarioTeamCatalog(mapFile, undefined, this.scenarioAiCatalog)
      : undefined;
    ((this.mapFile = mapFile),
      (this.tiles = new TileCollection(
        this.mapFile.tiles,
        tileSets as ConstructorParameters<typeof TileCollection>[1],
        rules.general as ConstructorParameters<typeof TileCollection>[2],
        mapRandom as ConstructorParameters<typeof TileCollection>[3],
      )),
      (this.mapBounds = new MapBounds().fromMapFile(this.mapFile, this.tiles)),
      (this.tileOccupation = new TileOccupation(this.tiles)),
      (this.tileOcclusion = new TileOcclusion(this.tiles)),
      (this.terrain = new Terrain(
        this.tiles as unknown as ConstructorParameters<typeof Terrain>[0],
        this.mapFile.theaterType,
        this.mapBounds as unknown as ConstructorParameters<typeof Terrain>[2],
        this.tileOccupation as unknown as ConstructorParameters<typeof Terrain>[3],
        rules as unknown as ConstructorParameters<typeof Terrain>[4],
      )),
      (this.bridges = new Bridges(
        tileSets as unknown as ConstructorParameters<typeof Bridges>[0],
        this.tiles as unknown as ConstructorParameters<typeof Bridges>[1],
        this.tileOccupation as unknown as ConstructorParameters<typeof Bridges>[2],
        this.mapBounds as unknown as ConstructorParameters<typeof Bridges>[3],
        rules as unknown as ConstructorParameters<typeof Bridges>[4],
      )));
    const tags = this.mapFile.tags;
    for (const cellTag of this.mapFile.cellTags) {
      const tile = this.tiles.getByMapCoords(cellTag.coords.x, cellTag.coords.y);
      tile && (tile.tag = tags.find((tag) => tag.id === cellTag.tagId));
    }
    const mapSize = this.tiles.getMapSize();
    const quadSize = Math.max(mapSize.width, mapSize.height) / 5;
    ((this.technosByTile = new QuadTree<GameTechno>(new Box2(new Vector2(0, 0), new Vector2(mapSize.width, mapSize.height)), {
      getKey: (techno) => {
        const tile = techno.isBuilding() ? techno.centerTile : techno.tile;
        return new Vector2(tile.rx, tile.ry);
      },
      maxDepth: this.computeQuadDepth(quadSize),
      splitThreshold: 10,
      joinThreshold: 5,
    })),
      this.mapFile.theaterType !== TheaterType.Snow &&
        AutoLat.calculate(this.tiles, tileSets as Parameters<typeof AutoLat.calculate>[1]));
  }
  computeQuadDepth(size: number): number {
    if (size <= 1) return 1;
    let depth = 0;
    for (; 1 <= size / 2; ) ((size /= 2), depth++);
    return depth + (1 < size ? 1 : 0);
  }
  getLighting(): MapLighting { return this.mapFile.lighting; }
  getIonLighting(): MapLighting { return this.mapFile.ionLighting; }
  getDominatorLighting(): MapLighting { return this.mapFile.dominatorLighting; }
  getDominatorAmbientChangeRate(): number { return this.mapFile.dominatorAmbientChangeRate; }
  getTheaterType(): TheaterType { return this.mapFile.theaterType; }
  getTags(): GameMapFile['tags'] { return this.mapFile.tags; }
  getTriggers(): unknown[] { return this.mapFile.triggers; }
  getCellTags(): GameMapFile['cellTags'] { return this.mapFile.cellTags; }
  getVariables(): GameMapFile['variables'] { return this.mapFile.variables; }
  getNativeMovementZones(): NativeMovementZones | undefined {
    if (!this.usesMultiplayerAiTriggerRules) return undefined;
    return this.getMapNativeMovementZones();
  }
  getMapNativeMovementZones(): NativeMovementZones {
    this.nativeZoneMap ??= new NativeMovementZoneMap(this.mapFile.fullSize, this.tiles, this.tileOccupation,
      this.bridges, this.nativeZoneRules, this.mapFile.theaterType);
    this.nativeZoneMap.updateBridgeRecords();
    return this.nativeZoneMap.zones;
  }
  getNativeMovementZoneId(tile: NativeZoneCellPosition, movementZone: MovementZone, checkBridge: boolean): number | undefined {
    return this.getNativeMovementZones()?.getZoneId(tile, movementZone, checkBridge);
  }
  getScenarioScript(id: string): ScenarioScriptType | undefined {
    return this.findScenarioDefinition(this.scenarioLocalCatalog?.scripts ?? this.mapFile.scenarioScripts,
      this.scenarioAiCatalog?.scripts, id);
  }
  getScenarioScriptByIndex(index: number): ScenarioScriptType | undefined {
    // TeamType readers allocate ScriptType identities before the explicit
    // fixed and scenario ScriptTypes lists are read (gamemd 0x0068797A).
    const ids = this.scenarioScriptOrder ??= this.orderScenarioIdentities([
      ...[...this.scenarioAiCatalog?.teams.values() ?? [], ...this.getScenarioTeams()].map(team => team.scriptId),
      ...this.scenarioAiCatalog?.scripts.keys() ?? [],
      ...(this.scenarioLocalCatalog?.scripts ?? this.mapFile.scenarioScripts).keys(),
    ]);
    return ids[index] === undefined ? undefined : this.getScenarioScript(ids[index]);
  }
  getScenarioTaskForce(id: string): ScenarioTaskForce | undefined {
    return this.findScenarioDefinition(this.scenarioLocalCatalog?.taskForces ?? this.mapFile.scenarioTaskForces,
      this.scenarioAiCatalog?.taskForces, id);
  }
  getScenarioTeam(id: string): ScenarioTeamType | undefined {
    return this.findScenarioDefinition(this.scenarioLocalCatalog?.teams ?? this.mapFile.scenarioTeams,
      this.scenarioAiCatalog?.teams, id);
  }
  private findScenarioDefinition<T>(local: Map<string, T>, fixed: Map<string, T> | undefined, id: string): T | undefined {
    const key = id.toUpperCase();
    return local.get(id) ?? local.get(key) ?? [...local].find(([name]) => name.toUpperCase() === key)?.[1] ??
      fixed?.get(id) ?? fixed?.get(key) ?? (fixed && [...fixed].find(([name]) => name.toUpperCase() === key)?.[1]);
  }
  getScenarioTeamByIndex(index: number): ScenarioTeamType | undefined {
    const ids = this.scenarioTeamOrder ??= this.orderScenarioIdentities([
      ...this.scenarioAiCatalog?.teams.keys() ?? [], ...[...this.getScenarioTeams()].map(team => team.id),
    ]);
    return ids[index] === undefined ? undefined : this.getScenarioTeam(ids[index]);
  }
  private orderScenarioIdentities(ids: readonly string[]): string[] {
    const identities = new Map<string, string>();
    for (const id of ids) {
      const key = id.toUpperCase();
      if (!key || key === 'NONE' || key === '<NONE>' || identities.has(key)) continue;
      identities.set(key, id);
    }
    return [...identities.values()];
  }
  getScenarioTeams(): Iterable<ScenarioTeamType> {
    return (this.scenarioLocalCatalog?.teams ?? this.mapFile.scenarioTeams).values();
  }
  getScenarioAiTriggers(): Iterable<ScenarioAiTriggerType> {
    return this.scenarioAiTriggers ??= mergeScenarioAiTriggers(
      this.scenarioAiCatalog?.aiTriggers, this.mapFile.scenarioAiTriggers, this.mapFile,
      this.usesMultiplayerAiTriggerRules ?? false,
    );
  }
  getWaypoint(waypoint: number): GameMapFile['waypoints'][number] | undefined { return this.mapFile.waypoints.find((candidate) => candidate.number === waypoint); }
  getTileAtWaypoint(waypoint: number): TileCollectionTile | undefined {
    const location = this.getWaypoint(waypoint);
    if (location) {
      const tile = this.tiles.getByMapCoords(location.rx, location.ry);
      if (tile) return tile;
    }
  }
  isWithinBounds(tile: TileCollectionTile): boolean { return this.mapBounds.isWithinBounds(tile); }
  clampWithinBounds(tile: TileCollectionTile): TileCollectionTile {
    const displayCoords = this.mapBounds.clampWithinBounds(tile);
    let result = this.tiles.getByDisplayCoords(displayCoords.dx, displayCoords.dy);
    if (result && this.mapBounds.isWithinBounds(result)) {
      let tileAtElevation: TileCollectionTile | undefined = result;
      let height = result.z;
      for (; 0 <= height && tileAtElevation && this.mapBounds.isWithinBounds(tileAtElevation); )
        ((result = tileAtElevation as TileCollectionTile), (tileAtElevation = this.tiles.getByDisplayCoords(tileAtElevation.dx, tileAtElevation.dy + 2)), (height -= 2));
    } else {
      let elevation = 0;
      for (; !result || !this.mapBounds.isWithinBounds(result); ) {
        if (30 < elevation) throw new Error('Exceeded max elevation while trying to clamp tile to map bounds');
        ((result = this.tiles.getByDisplayCoords(displayCoords.dx, displayCoords.dy + elevation)), (elevation += 2));
      }
    }
    return result!;
  }
  isWithinHardBounds(position: ThreeVector3Like): boolean { return this.mapBounds.isWithinHardBounds(position); }
  getInitialMapObjects(): { terrains: unknown[]; overlays: unknown[]; smudges: unknown[]; technos: unknown[] } {
    return { terrains: this.mapFile.terrains, overlays: this.mapFile.overlays, smudges: this.mapFile.smudges, technos: [...this.mapFile.structures, ...this.mapFile.infantries, ...this.mapFile.vehicles, ...this.mapFile.aircrafts] };
  }
  getObjectsOnTile(tile: TileCollectionTile): unknown[] { return this.tileOccupation.getObjectsOnTile(tile); }
  getGroundObjectsOnTile(tile: TileCollectionTile): unknown[] {
    return this.tileOccupation.getGroundObjectsOnTile(tile);
  }
  getTileZone(tile: TileCollectionTile, onBridge = !1): unknown { return this.tileOccupation.getTileZone(tile, onBridge); }
  dispose(): void { (this.nativeZoneMap?.dispose(), this.terrain.dispose(), this.bridges.dispose()); }
}
__export_GameMap = i;
export { __export_GameMap as GameMap };
