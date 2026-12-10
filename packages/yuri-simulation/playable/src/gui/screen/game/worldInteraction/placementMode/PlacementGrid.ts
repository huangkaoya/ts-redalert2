import { Coords } from "../../../../../game/Coords";
import { rampHeights } from "../../../../../game/theater/rampHeights";
import { OverlayUtils } from "../../../../../engine/gfx/OverlayUtils";
import type { BatchGeometry } from "../../../../../engine/gfx/batch/BatchMeshTypes";
import type { MapLayerCamera } from "../../../../../engine/renderable/entity/map/MapLayerTypes";
import { pointEquals, type CircleLike } from "../../../../../util/geometry";
import { SpriteUtils } from "../../../../../engine/gfx/SpriteUtils";
import { IsoCoords } from "../../../../../engine/IsoCoords";
import type { PlacementGridModel } from "./PlacementGridModel";

interface PlacementGridMapTile {
  rampType: number;
  rx: number;
  ry: number;
  z: number;
}

export interface PlacementGridMapTiles {
  getByMapCoords(rx: number, ry: number): PlacementGridMapTile | undefined;
}

/** Unique MapLayerCamera — SpriteUtils needs rotation.x/y. */
type PlacementGridCamera = MapLayerCamera;

interface PlacementGridPosition {
  x: number;
  y: number;
  z: number;
  copy(value: { x: number; y: number; z: number }): unknown;
}

interface PlacementGridObject {
  name: string;
  position: PlacementGridPosition;
  visible: boolean;
  add(object: PlacementGridObject | ThreeLineLike): void;
  remove(object: PlacementGridObject | ThreeLineLike | undefined): void;
  renderOrder?: number;
  rotation?: { x: number };
}

type PlacementGridGeometry = BatchGeometry;

interface PlacementGridMaterial {
  color: {
    set(color: number): void;
  };
  clone(): PlacementGridMaterial;
  dispose(): void;
}

interface PlacementGridMesh extends PlacementGridObject {
  frustumCulled: boolean;
  geometry: PlacementGridGeometry;
  material: PlacementGridMaterial;
  renderOrder: number;
  clone(): PlacementGridMesh;
}

interface PlacementGridTexture {
  needsUpdate: boolean;
}

interface PlacementGridThreeRuntime {
  Math: {
    ceilPowerOfTwo(value: number): number;
  };
  Object3D: new () => PlacementGridObject;
  Matrix4: new () => ThreeMatrix4Like;
  MeshBasicMaterial: new (options: {
    alphaTest: number;
    depthTest: boolean;
    depthWrite: boolean;
    flatShading: boolean;
    map: PlacementGridTexture;
    opacity: number;
    transparent: boolean;
  }) => PlacementGridMaterial;
  Mesh: new (
    geometry: PlacementGridGeometry,
    material: PlacementGridMaterial,
  ) => PlacementGridMesh;
  Texture: new (image: HTMLCanvasElement) => PlacementGridTexture;
}

const ThreeRuntime = THREE as never as PlacementGridThreeRuntime;
const ceilPowerOfTwo = ThreeRuntime.Math.ceilPowerOfTwo;

let __export_PlacementGrid: typeof i;
class i {
  viewModel: PlacementGridModel;
  camera: PlacementGridCamera;
  mapTiles: PlacementGridMapTiles;
  tileOverlays: Map<number, PlacementGridMesh>;
  target: PlacementGridObject | undefined;
  tilesObject: PlacementGridObject | undefined;
  rangeObject: (PlacementGridObject | ThreeLineLike) | undefined;
  lastRangeCircle: CircleLike | undefined;
  textureCache: PlacementGridTexture | undefined;

  constructor(
    viewModel: PlacementGridModel,
    camera: PlacementGridCamera,
    mapTiles: PlacementGridMapTiles,
  ) {
    ((this.viewModel = viewModel),
      (this.camera = camera),
      (this.mapTiles = mapTiles),
      (this.tileOverlays = new Map()));
  }

  get3DObject(): PlacementGridObject | undefined {
    return this.target;
  }

  create3DObject(): void {
    const target = new ThreeRuntime.Object3D();
    ((target.name = "placement_grid"),
      (this.target = target),
      this.createTileOverlays());
  }

  update(): void {
    if (
      (this.refreshRangeCircle(), this.viewModel.visible || !this.tilesObject)
    ) {
      const tilesObject = new ThreeRuntime.Object3D();
      tilesObject.visible = true;
      for (const tile of this.viewModel.tiles) {
        const mapTile = this.mapTiles.getByMapCoords(tile.rx, tile.ry);
        if (!mapTile)
          throw new Error(
            `Map tile not found for coords (${tile.rx}, ${tile.ry})`,
          );
        const tileOverlay = this.tileOverlays.get(mapTile.rampType);
        if (!tileOverlay)
          throw new Error(
            "Missing overlay mesh for rampType " + mapTile.rampType,
          );
        const mesh = tileOverlay.clone();
        mesh.material = mesh.material.clone();
        mesh.material.color.set(
          tile.buildable
            ? this.viewModel.showBusy
              ? 16776960
              : 65280
            : 16711680,
        );
        mesh.position.copy(this.getTilePosition(mapTile));
        tilesObject.add(mesh);
      }
      const target = this.get3DObject();
      if (!target)
        throw new Error("Placement grid 3D object has not been created");
      (target.remove(this.tilesObject),
        (this.tilesObject = tilesObject),
        target.add(tilesObject));
    } else {
      const tilesObject = this.tilesObject;
      if (tilesObject) tilesObject.visible = false;
    }
  }

  refreshRangeCircle(): void {
    if (this.viewModel.visible || !this.rangeObject) {
      this.rangeObject && (this.rangeObject.visible = true);
      const target = this.get3DObject();
      if (!target)
        throw new Error("Placement grid 3D object has not been created");
      const rangeCircle = this.viewModel.rangeIndicator;
      if (rangeCircle) {
        if (
          !this.lastRangeCircle ||
          rangeCircle.radius !== this.lastRangeCircle.radius
        ) {
          const rangeObject = OverlayUtils.createGroundCircle(
            rangeCircle.radius * Coords.getWorldTileSize(),
            this.viewModel.rangeIndicatorColor as number | string,
          );
          (this.rangeObject && target.remove(this.rangeObject),
            target.add(rangeObject),
            (this.rangeObject = rangeObject));
        }
        if (
          !this.lastRangeCircle ||
          !pointEquals(rangeCircle.center, this.lastRangeCircle.center)
        ) {
          const rx = Math.floor(rangeCircle.center.x);
          const ry = Math.floor(rangeCircle.center.y);
          const tile = this.mapTiles.getByMapCoords(rx, ry);
          if (!tile)
            return void console.warn(
              `Map tile not found for coords (${rx}, ${ry})`,
            );
          const position = this.getTilePosition(tile);
          ((position.x +=
            (rangeCircle.center.x % 1) * Coords.getWorldTileSize()),
            (position.z +=
              (rangeCircle.center.y % 1) * Coords.getWorldTileSize()),
            this.rangeObject!.position.copy(position as ThreeVector3Like));
        }
        this.lastRangeCircle = rangeCircle;
      } else
        this.rangeObject &&
          (target.remove(this.rangeObject),
          (this.rangeObject = undefined),
          (this.lastRangeCircle = undefined));
    } else this.rangeObject.visible = false;
  }

  createTileOverlays(): void {
    for (let rampType = 0; rampType < rampHeights.length; ++rampType)
      this.tileOverlays.set(rampType, this.createTileOverlay(rampType));
  }

  createTileOverlay(rampType: number): PlacementGridMesh {
    const screenTileSize = IsoCoords.getScreenTileSize();
    const geometry = SpriteUtils.createSpriteGeometry({
      texture: this.getTileOverlayTexture(),
      textureArea: {
        x: 0,
        y: 2 * rampType * screenTileSize.height,
        width: screenTileSize.width,
        height: 2 * screenTileSize.height,
      },
      align: {
        x: 0,
        y: -1,
      },
      camera: this.camera,
      scale: Coords.ISO_WORLD_SCALE,
    });
    geometry.applyMatrix(
      new ThreeRuntime.Matrix4().makeTranslation(
        0,
        Coords.tileHeightToWorld(1),
        0,
      ),
    );
    const material = new ThreeRuntime.MeshBasicMaterial({
      map: this.getTileOverlayTexture(),
      alphaTest: 0.5,
      transparent: true,
      opacity: 0.7,
      flatShading: true,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new ThreeRuntime.Mesh(geometry, material);
    return ((mesh.renderOrder = 1e6), (mesh.frustumCulled = false), mesh);
  }

  getTilePosition(tile: PlacementGridMapTile): PlacementGridPosition {
    return Coords.tile3dToWorld(
      tile.rx,
      tile.ry,
      tile.z,
    ) as PlacementGridPosition;
  }

  getTileOverlayTexture(): PlacementGridTexture {
    let texture = this.textureCache;
    if (!texture) {
      const screenTileSize = IsoCoords.getScreenTileSize();
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Couldn't acquire canvas 2d context");
      ((canvas.width = ceilPowerOfTwo(screenTileSize.width)),
        (canvas.height = ceilPowerOfTwo(
          2 * screenTileSize.height * rampHeights.length,
        )));
      const origin = IsoCoords.tileToScreen(0, 0);
      origin.x += -screenTileSize.width / 2;
      const tileHeight = Coords.ISO_TILE_SIZE / 2;
      for (let rampType = 0; rampType < rampHeights.length; ++rampType) {
        const ramp = rampHeights[rampType];
        const corners = [
          [0, 1],
          [0, 0],
          [1, 0],
          [1, 1],
        ];
        context.beginPath();
        const first = IsoCoords.tileToScreen(corners[0]![0], corners[0]![1]);
        context.moveTo(
          -origin.x + first.x,
          -origin.y +
            first.y +
            (1 - ramp[0]) * tileHeight +
            2 * rampType * screenTileSize.height,
        );
        for (let index = 1; index < corners.length; ++index) {
          const corner = IsoCoords.tileToScreen(
            corners[index]![0],
            corners[index]![1],
          );
          context.lineTo(
            -origin.x + corner.x,
            -origin.y +
              corner.y +
              (1 - ramp[index]) * tileHeight +
              2 * rampType * screenTileSize.height,
          );
        }
        (context.closePath(),
          (context.lineWidth = 1),
          (context.fillStyle = "#" + (16777215).toString(16)),
          context.fill(),
          (context.strokeStyle = "#" + (0).toString(16)),
          context.stroke());
      }
      ((texture = new ThreeRuntime.Texture(canvas)),
        (texture.needsUpdate = true),
        (this.textureCache = texture));
    }
    return texture;
  }

  dispose(): void {
    this.tileOverlays.forEach((overlay) => {
      (overlay.material.dispose(), overlay.geometry.dispose());
    });
  }
}
__export_PlacementGrid = i;
export { __export_PlacementGrid as PlacementGrid };
