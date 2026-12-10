import { rectIntersect } from '../util/geometry';
import { ObjectType } from '../engine/type/ObjectType';
import { SpeedType } from './type/SpeedType';
import { PackBuildingTask } from './gameobject/task/morph/PackBuildingTask';
import type { PackBuildingGame } from './gameobject/task/morph/PackBuildingTaskTypes';
import { UndeployIntoTask } from './gameobject/task/morph/UndeployIntoTask';
import type { MorphIntoGame } from './gameobject/task/morph/MorphIntoTaskTypes';
import { CallbackTask } from './gameobject/task/system/CallbackTask';
import { TaskGroup } from './gameobject/task/system/TaskGroup';
import { CompositeDisposable } from '../util/disposable/CompositeDisposable';
import { EventType } from './event/EventType';
import { NotifyTick } from './gameobject/trait/interface/NotifyTick';
import type {
  GameAlliances,
  GameArt,
  GameBuildingObject,
  GameBuildingRules,
  GameEvents,
  GameMap,
  GameMapShroudTrait,
  GameObject,
  GamePlayer,
  GameRules,
  GameSellTrait,
  GameTile,
} from './GameContracts';
type ConstructionCoordinates = Pick<GameTile, 'rx' | 'ry'>;
type ConstructionTile = GameTile;
type ConstructionFoundation = GameBuildingObject['art']['foundation'];
type ConstructionArt = GameArt extends { getObject(name: string, type: ObjectType): infer Art } ? Art : never;
type ConstructionRules = GameBuildingRules;
type ConstructionBuilding = GameBuildingObject;
type ConstructionPlayer = GamePlayer;
type ConstructionRulesLookup = Pick<GameRules, 'getBuilding' | 'getLandRules'>;
type ConstructionArtLookup = Pick<GameArt, 'getObject'>;
type ConstructionMap = GameMap;
interface ConstructionGame extends PackBuildingGame {
  map: GameMap;
  gameOpts: { buildOffAlly: boolean };
  alliances: Pick<GameAlliances, 'getAllies'>;
  events: GameEvents;
  mapShroudTrait: GameMapShroudTrait;
  sellTrait: GameSellTrait;
  createObject(type: ObjectType.Building, name: string): GameBuildingObject;
  changeObjectOwner(object: GameBuildingObject, player: GamePlayer): void;
  spawnObject(object: GameBuildingObject, tile: GameTile): void;
  unspawnObject(object: GameObject): void;
}
interface PlacementOptions {
  normalizedTile?: boolean;
  ignoreObjects?: GameObject[];
  ignoreAdjacent?: boolean;
  /** Scenario AI may own a base outside the map's human-playable LocalSize. */
  ignoreLocalBounds?: boolean;
  /** Computer base planning is not constrained by a player's explored cells. */
  ignoreShroud?: boolean;
  /** Use the visibility available to an explicit player command. */
  useCommandShroud?: boolean;
}
interface PlacementPreview { rx:number; ry:number; buildable:boolean; }
type ConstructionRect={x:number;y:number;width:number;height:number};
const wallDirections = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
let __export_ConstructionWorker:typeof h;
class h {
  player:ConstructionPlayer;
  rules:ConstructionRulesLookup;
  art:ConstructionArtLookup;
  map:ConstructionMap;
  game:ConstructionGame;
  adjacencyMaps:Map<number,ConstructionRect[]>;
  disposables:CompositeDisposable;

  constructor(player:ConstructionPlayer,rules:ConstructionRulesLookup,art:ConstructionArtLookup,map:ConstructionMap,game:ConstructionGame){((this.player=player),(this.rules=rules),(this.art=art),(this.map=map),(this.game=game),(this.adjacencyMaps=new Map()),(this.disposables=new CompositeDisposable()));const onTileOccupationChange=({object}:{object:ConstructionBuilding})=>{object.isBuilding()&&this.adjacencyMaps.clear();};(this.map.tileOccupation.onChange.subscribe(onTileOccupationChange),this.disposables.add(()=>this.map.tileOccupation.onChange.unsubscribe(onTileOccupationChange)),this.disposables.add(this.game.events.subscribe(EventType.AllianceChange,()=>this.adjacencyMaps.clear()),this.game.events.subscribe(EventType.ObjectOwnerChange,event=>{event.target!.isBuilding()&&this.adjacencyMaps.clear();}),this.game.events.subscribe(EventType.ObjectDestroy,event=>{event.target!.isBuilding()&&event.target!.rules.leaveRubble&&this.adjacencyMaps.clear();})));}
  getAdjacentRect(tile:ConstructionCoordinates,foundation:ConstructionFoundation,adjacent:number):ConstructionRect{return{x:tile.rx-adjacent,y:tile.ry-adjacent,width:foundation.width+2*adjacent,height:foundation.height+2*adjacent};}
  getAdjacencyMap(adjacent:number):ConstructionRect[]{const rectangles:ConstructionRect[]=[];for(const building of [...this.player.buildings,...(this.game.gameOpts.buildOffAlly?this.game.alliances.getAllies(this.player).map(player=>[...player.buildings].filter(building=>building.rules.eligibileForAllyBuilding)).flat():[])])building.rules.baseNormal&&rectangles.push(this.getAdjacentRect(building.tile,building.art.foundation,adjacent));return rectangles;}
  meetsAdjacency(rectangle:ConstructionRect,adjacent:number):boolean {let rectangles=this.adjacencyMaps.get(adjacent);rectangles??((rectangles=this.getAdjacencyMap(adjacent)),this.adjacencyMaps.set(adjacent,rectangles));for(const candidate of rectangles)if(rectIntersect(rectangle,candidate))return true;return false;}
  getPlacementPreview(name: string, tile: ConstructionTile, options: PlacementOptions = {}): PlacementPreview[] {
    const preview: PlacementPreview[] = [];
    this.evaluatePlacement(name, tile, options, preview);
    return preview;
  }

  canPlaceAt(name: string, tile: ConstructionTile, options: PlacementOptions = {}): boolean {
    return this.evaluatePlacement(name, tile, options);
  }

  private evaluatePlacement(
    name: string,
    tile: ConstructionTile,
    options: PlacementOptions,
    preview?: PlacementPreview[],
  ): boolean {
    const rules = this.rules.getBuilding(name);
    const art = this.art.getObject(name, ObjectType.Building);
    const { width, height } = art.foundation;
    const placementTile = options.normalizedTile ? tile : this.normalizePlacementTileCoords(art, tile);
    const { rx, ry } = placementTile;
    const meetsAdjacency = options.ignoreAdjacent ||
      this.meetsAdjacency({ x: rx, y: ry, width, height }, rules.adjacent);
    if (!meetsAdjacency && !preview) return false;

    let completeFootprint = true;
    let canPlace = meetsAdjacency;
    for (let x = rx; x < rx + width; x++) {
      for (let y = ry; y < ry + height; y++) {
        const candidate = this.map.tiles.getByMapCoords(x, y);
        if (!candidate || candidate.rx !== x || candidate.ry !== y) {
          if (!preview) return false;
          completeFootprint = false;
          canPlace = false;
          continue;
        }
        const buildable = meetsAdjacency && this.isTileBuildable(candidate, rules, options.ignoreObjects, options);
        if (!buildable) {
          if (!preview) return false;
          canPlace = false;
        }
        preview?.push({ rx: x, ry: y, buildable });
      }
    }
    if (preview) {
      // The grid cannot draw missing cells at the edge of the full map.
      // Mark the visible footprint as invalid when part of it is missing.
      if (!completeFootprint) {
        for (const cell of preview) cell.buildable = false;
      } else if (rules.wall && canPlace) {
        for (const connection of this.getWallConnectingTiles(placementTile, rules)) {
          preview.push({ rx: connection.rx, ry: connection.ry, buildable: true });
        }
      }
    }
    return canPlace;
  }
  placeAt(name: string, tile: ConstructionTile, normalizedTile = false): ConstructionBuilding[] {
    const rules = this.rules.getBuilding(name);
    const placementTile = normalizedTile ? tile : this.normalizePlacementTile(name, tile);
    if (rules.wall) {
      const wall = this.executePlacement(placementTile, rules);
      const connections = this.getWallConnectingTiles(placementTile, rules);
      return [wall, ...connections.map(candidate => this.executePlacement(candidate, rules))];
    }
    const building = this.executePlacement(placementTile, rules);
    for (const candidate of this.map.tileOccupation.calculateTilesForGameObject(placementTile, building)) {
      const smudge = this.map.getObjectsOnTile(candidate).find(object => object.isSmudge());
      if (smudge) this.game.unspawnObject(smudge);
    }
    return [building];
  }
  normalizePlacementTileCoords(art:ConstructionArt,tile:ConstructionCoordinates):ConstructionCoordinates{return{rx:tile.rx-art.foundationCenter.x,ry:tile.ry-art.foundationCenter.y};}
  normalizePlacementTile(name:string,tile:ConstructionTile):ConstructionTile {const art=this.art.getObject(name,ObjectType.Building),normalizedTile=this.normalizePlacementTileCoords(art,tile),mapTile=this.map.tiles.getByMapCoords(normalizedTile.rx,normalizedTile.ry);if(!mapTile)throw new Error(`Can't build outside map (${normalizedTile.rx}, ${normalizedTile.ry})`);return mapTile;}
  unplace(building: ConstructionBuilding, done: () => void, beforeUnspawn?: () => void): void {
    building.unitOrderTrait.cancelAllTasks();
    building.unitOrderTrait.addTasks(new TaskGroup(
      new PackBuildingTask(this.game),
      new CallbackTask(() => {
        beforeUnspawn?.();
        if (!building.isSpawned || building.isDestroyed) return;
        this.game.unspawnObject(building);
        done();
      }),
    ).setCancellable(false));
    building.unitOrderTrait[NotifyTick.onTick](building, this.game);
  }
  undeploy(building: ConstructionBuilding): void {
    building.unitOrderTrait.cancelAllTasks();
    building.unitOrderTrait.addTasks(new UndeployIntoTask(this.game as unknown as MorphIntoGame).setCancellable(false));
    building.unitOrderTrait[NotifyTick.onTick](building, this.game);
  }
  executePlacement(tile:ConstructionTile,rules:ConstructionRules):ConstructionBuilding {const building=this.game.createObject(ObjectType.Building,rules.name);return(this.game.changeObjectOwner(building,this.player),(building.purchaseValue=this.game.sellTrait.computePurchaseValue(rules,this.player)),this.game.spawnObject(building,tile),building);}
  getWallConnectingTiles(tile: ConstructionCoordinates, rules: ConstructionRules): ConstructionTile[] {
    // MapClass::Place_Wall (0x00588750) scans cardinal rays of the wall's
    // ToOverlay, including the cell at GuardRange. Only the origin uses the
    // placement action's shroud and adjacency checks.
    const overlay = this.art.getObject(rules.name, ObjectType.Building).toOverlay?.toUpperCase();
    const range = Math.floor(rules.guardRange);
    if (!overlay || !(range > 0)) return [];

    const connections: ConstructionTile[] = [];
    for (const [dx, dy] of wallDirections) {
      const gap: ConstructionTile[] = [];
      for (let distance = 1; distance <= range; distance++) {
        const candidate = this.map.tiles.getByMapCoords(tile.rx + dx * distance, tile.ry + dy * distance);
        if (!candidate) break;
        const endpoint = this.map.getObjectsOnTile(candidate).some(object => {
          if (object.isBuilding()) {
            return object.rules.wall && object.owner === this.player &&
              object.art.toOverlay?.toUpperCase() === overlay;
          }
          return object.isOverlay() && object.rules.wall && object.wallOwner === this.player &&
            object.name.toUpperCase() === overlay;
        });
        if (endpoint) {
          connections.push(...gap);
          break;
        }
        if (!this.isTileBuildable(candidate, rules, undefined, { ignoreShroud: true })) break;
        gap.push(candidate);
      }
    }
    return connections;
  }
  isTileBuildable(
    tile: ConstructionTile,
    rules: ConstructionRules,
    ignoreObjects?: GameObject[],
    options: Pick<PlacementOptions, 'ignoreLocalBounds' | 'ignoreShroud' | 'useCommandShroud'> = {},
  ): boolean {
    if (!options.ignoreLocalBounds && !this.map.isWithinBounds(tile)) return false;
    if (!options.ignoreShroud) {
      const mapShroud = this.game.mapShroudTrait;
      const shroud = options.useCommandShroud
        ? mapShroud.getCommandShroud(this.player)
        : mapShroud.getPlayerShroud(this.player);
      if (shroud?.isShrouded(tile)) return false;
    }
    if (this.map.getGroundObjectsOnTile(tile).some(object =>
      !ignoreObjects?.includes(object) && !(object.isBuilding() && object.rules.invisibleInGame) && !object.isSmudge()
    )) return false;
    const land = this.rules.getLandRules(tile.landType);
    return rules.waterBound
      ? land.getSpeedModifier(SpeedType.Float) > 0
      : tile.rampType === 0 && land.buildable;
  }
  dispose():void {this.disposables.dispose();}
}
__export_ConstructionWorker=h;
export{__export_ConstructionWorker as ConstructionWorker};
