import { PlacementGrid, type PlacementGridMapTiles } from "./placementMode/PlacementGrid";
import { circleIntersect, type CircleLike } from "../../../../util/geometry";
import { EventDispatcher, type EventLike } from "../../../../util/event";
import { ObjectType } from "../../../../engine/type/ObjectType";
import type { MapLayerCamera } from "../../../../engine/renderable/entity/map/MapLayerTypes";
import type {
  PlacementGridModel,
  PlacementGridTile,
} from "./placementMode/PlacementGridModel";

type PlacementGridInstance = InstanceType<typeof PlacementGrid>;

export interface PlacementTile {
  rx: number;
  ry: number;
}

export type PlacementPreviewTile = PlacementGridTile;

export interface PlacementBuildingRules {
  gapGenerator: boolean;
  gapRadiusInCells: number;
  hasRadialIndicator: boolean;
  name: string;
  primary: string | undefined;
  psychicDetectionRadius: number;
  weaponCount?: number;
  getWeaponAtIndex?(index: number): string | undefined;
}

export interface PlacementBuilding {
  gapGeneratorTrait?: {
    radiusTiles: number;
  };
  name: string;
  primaryWeapon?: {
    range: number;
  };
  psychicDetectorTrait?: {
    radiusTiles: number;
  };
  showWeaponRange: boolean;
  tile: PlacementTile;
}

export interface PlacementConstructionWorker {
  canPlaceAt(name: string, tile: PlacementTile, options: { useCommandShroud: boolean }): boolean;
  getPlacementPreview(
    name: string,
    tile: PlacementTile,
    options: { useCommandShroud: boolean },
  ): PlacementPreviewTile[];
  normalizePlacementTile(name: string, tile: PlacementTile): PlacementTile;
}

export interface PlacementGame {
  art: {
    getObject(
      name: string,
      type: ObjectType.Building,
    ): {
      foundation: {
        height: number;
        width: number;
      };
    };
  };
  map: {
    tiles: PlacementGridMapTiles;
  };
  rules: {
    getWeapon(name: string): {
      range: number;
    };
  };
  getConstructionWorker(player: PlacementPlayer): PlacementConstructionWorker;
}

export interface PlacementPlayer {
  buildings: Iterable<PlacementBuilding>;
  color: {
    asHex(): number;
  };
  production: {
    isAvailableForProduction(rules: PlacementBuildingRules): boolean;
  };
}

export interface PlacementRenderer {
  onFrame: EventLike<number>;
}

export interface PlacementWorldScene {
  add(object: unknown): void;
  /** Unique MapLayerCamera face (PlacementGrid / SpriteUtils rotation). */
  camera: MapLayerCamera;
  remove(object: unknown): void;
}

export interface PlacementEva {
  play(sound: string): void;
}

export interface PlacementBuildingPlaceRequest {
  rules: PlacementBuildingRules;
  tile: PlacementTile;
}

export interface PlacementPointerTarget {
  tile: PlacementTile;
}

let __export_PlacementMode: typeof i;
const commandPlacement = { useCommandShroud: true };
class i {
  game: PlacementGame;
  player: PlacementPlayer;
  constrWorker: PlacementConstructionWorker;
  renderer: PlacementRenderer;
  eva: PlacementEva;
  placementGrid: PlacementGridInstance;
  worldScene: PlacementWorldScene;
  defenseMode: boolean;
  buildingRanges: Map<PlacementBuilding, CircleLike>;
  private readonly _onBuildingPlaceRequest: EventDispatcher<
    PlacementBuildingPlaceRequest,
    i
  >;
  placementGridModel!: PlacementGridModel;
  currentBuilding: PlacementBuildingRules | undefined;
  currentTile: PlacementTile | undefined;
  lastTile: PlacementTile | undefined;
  lastUpdate: number | undefined;
  currentRangeCircleRadius: number | undefined;
  onFrame: (timestamp: number) => void;

  get onBuildingPlaceRequest(): EventLike<PlacementBuildingPlaceRequest, i> {
    return this._onBuildingPlaceRequest;
  }

  static factory(
    game: PlacementGame,
    player: PlacementPlayer,
    renderer: PlacementRenderer,
    worldScene: PlacementWorldScene,
    eva: PlacementEva,
  ): i {
    const constrWorker = game.getConstructionWorker(player);
    const gridModel: PlacementGridModel = {
      tiles: [],
      visible: false,
      rangeIndicator: undefined,
      rangeIndicatorColor: undefined,
    };
    const placementMode = new this(
      game,
      player,
      constrWorker,
      renderer,
      eva,
      new PlacementGrid(gridModel, worldScene.camera, game.map.tiles),
      worldScene,
    );
    return ((placementMode.placementGridModel = gridModel), placementMode);
  }

  constructor(
    game: PlacementGame,
    player: PlacementPlayer,
    constrWorker: PlacementConstructionWorker,
    renderer: PlacementRenderer,
    eva: PlacementEva,
    placementGrid: PlacementGridInstance,
    worldScene: PlacementWorldScene,
  ) {
    ((this.game = game),
      (this.player = player),
      (this.constrWorker = constrWorker),
      (this.renderer = renderer),
      (this.eva = eva),
      (this.placementGrid = placementGrid),
      (this.worldScene = worldScene),
      (this.defenseMode = false),
      (this.buildingRanges = new Map()),
      (this._onBuildingPlaceRequest = new EventDispatcher()),
      (this.onFrame = (timestamp) => {
        (this.lastTile !== this.currentTile ||
          !this.lastUpdate ||
          timestamp - this.lastUpdate >= 1000 / 15) &&
          ((this.lastTile = this.currentTile),
          (this.lastUpdate = timestamp),
          this.currentBuilding &&
            this.updateGridModel(this.currentBuilding.name));
      }));
  }

  init(): void {
    this.worldScene.add(this.placementGrid);
  }

  dispose(): void {
    (this.worldScene.remove(this.placementGrid),
      this.placementGrid.dispose(),
      this.endConstrMode());
  }

  enter(): void {
    ((this.currentTile = undefined),
      (this.lastTile = undefined),
      (this.lastUpdate = undefined),
      this.renderer.onFrame.subscribe(this.onFrame));
  }

  setBuilding(building: PlacementBuildingRules): void {
    this.currentBuilding = building;
    const weapon = building.weaponCount ? building.getWeaponAtIndex?.(0) : building.primary;
    this.currentRangeCircleRadius = building.psychicDetectionRadius ||
      (building.gapGenerator ? building.gapRadiusInCells : weapon ? this.game.rules.getWeapon(weapon).range : undefined);
    this.defenseMode = !!this.currentRangeCircleRadius && (!!weapon || building.hasRadialIndicator);
    this.hideBuildingRangeOverlays();
    this.prepareBuildingRanges(building);
  }

  getBuilding(): PlacementBuildingRules | undefined {
    return this.currentBuilding;
  }

  hover(target: PlacementPointerTarget | undefined, blocked: boolean): void {
    if (!blocked) {
      const tile = target?.tile;
      tile !== this.currentTile && (this.currentTile = tile);
    }
  }

  updateGridModel(name: string): void {
    const tile = this.currentTile;
    tile
      ? ((this.placementGridModel.tiles = this.constrWorker.getPlacementPreview(
          name,
          tile,
          commandPlacement,
        )),
        (this.placementGridModel.visible = true),
        this.defenseMode
          ? (this.showBuildingRangeOverlays(tile, name),
            (this.placementGridModel.rangeIndicator =
              this.getBuildingRangeCircle(tile, name)),
            (this.placementGridModel.rangeIndicatorColor =
              this.player.color.asHex()))
          : (this.placementGridModel.rangeIndicator = undefined))
      : (this.placementGridModel.visible = false);
  }

  execute(
    target: PlacementPointerTarget | undefined,
    blocked: boolean,
  ): boolean | undefined {
    if (!this.currentBuilding || blocked) return false;
    const tile = target?.tile;
    if (!tile) return false;
    if (this.player.production.isAvailableForProduction(this.currentBuilding)) {
      if (!this.constrWorker.canPlaceAt(this.currentBuilding.name, tile, commandPlacement))
        return (this.eva.play("EVA_CannotDeployHere"), false);
      (this._onBuildingPlaceRequest.dispatch(this, {
        rules: this.currentBuilding,
        tile: this.constrWorker.normalizePlacementTile(
          this.currentBuilding.name,
          tile,
        ),
      }),
        this.endConstrMode());
    } else this.endConstrMode();
  }

  cancel(): void {
    this.endConstrMode();
  }

  endConstrMode(): void {
    ((this.defenseMode = false),
      (this.placementGridModel.visible = false),
      this.hideBuildingRangeOverlays(),
      this.buildingRanges.clear(),
      (this.currentBuilding = undefined),
      this.renderer.onFrame.unsubscribe(this.onFrame));
  }

  hideBuildingRangeOverlays(): void {
    this.buildingRanges.forEach((_range, building) => {
      building.showWeaponRange = false;
    });
  }

  showBuildingRangeOverlays(tile: PlacementTile, name: string): void {
    const range = this.getBuildingRangeCircle(tile, name);
    this.buildingRanges.forEach((otherRange, building) => {
      building.showWeaponRange = circleIntersect(range, otherRange);
    });
  }

  getBuildingRangeCircle(tile: PlacementTile, name: string): CircleLike {
    const foundation = this.game.art.getObject(
      name,
      ObjectType.Building,
    ).foundation;
    return {
      center: {
        x: tile.rx + (foundation.width % 2 !== 0 ? 0.5 : 0),
        y: tile.ry + (foundation.height % 2 !== 0 ? 0.5 : 0),
      },
      radius: this.currentRangeCircleRadius!,
    };
  }

  prepareBuildingRanges(rules: PlacementBuildingRules): void {
    this.buildingRanges.clear();
    if (!this.defenseMode) return;
    const buildings = [...this.player.buildings].filter(
      (building) => building.name === rules.name,
    );
    buildings.forEach((building) => {
      const foundation = this.game.art.getObject(
        building.name,
        ObjectType.Building,
      ).foundation;
      const center = {
        x: building.tile.rx + foundation.width / 2,
        y: building.tile.ry + foundation.height / 2,
      };
      const radius =
        building.psychicDetectorTrait?.radiusTiles ??
        building.gapGeneratorTrait?.radiusTiles ??
        building.primaryWeapon?.range;
      if (radius) this.buildingRanges.set(building, { center, radius });
    });
  }
}
__export_PlacementMode = i;
export { __export_PlacementMode as PlacementMode };
