import { Coords } from '../../../../game/Coords';
import { rampHeights } from '../../../../game/theater/rampHeights';
import { SpeedType } from '../../../../game/type/SpeedType';
import { BufferGeometryUtils } from '../../../gfx/BufferGeometryUtils';
import { SpriteUtils } from '../../../gfx/SpriteUtils';
import { IsoCoords } from '../../../IsoCoords';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import type { MapLayerCamera } from './MapLayerTypes';
import {
  type DebugGeometry,
  type DebugObject,
  type DebugTexture,
  type MapTileLayerDebugMap,
  type MapTileLayerDebugThreeRuntime,
} from './MapTileLayerDebugTypes';

const ThreeRuntime = THREE as never as MapTileLayerDebugThreeRuntime;

export class MapTileLayerDebug {
  private static textureCache: DebugTexture | undefined;
  private readonly _textureTilesNo = 20;
  private readonly disposables = new CompositeDisposable();
  private visible = true;
  private needsLinesUpdate = false;
  private target: DebugObject | undefined;
  private tileOverlay: DebugObject | undefined;
  private lines: DebugObject | undefined;
  private readonly handleTileOccupationChanged = (): void => { this.needsLinesUpdate = true; };

  constructor(private map: MapTileLayerDebugMap, private theater: unknown, private camera: MapLayerCamera) {}

  get3DObject(): DebugObject | undefined { return this.target; }

  create3DObject(): void {
    let target = this.get3DObject();
    if (target) return;
    target = new ThreeRuntime.Object3D();
    target.name = 'map_tile_layer_debug';
    target.visible = this.visible;
    target.matrixAutoUpdate = false;
    if (this.visible) {
      if (!this.tileOverlay) {
        const tileOverlay = this.tileOverlay = this.createTileOverlay();
        tileOverlay.matrixAutoUpdate = false;
        tileOverlay.frustumCulled = false;
        target.add(tileOverlay);
      }
      this.setupLines(target);
    }
    this.target = target;
  }

  update(): void {
    if (this.needsLinesUpdate && this.visible) {
      this.needsLinesUpdate = false;
      this.destroyLines();
      this.setupLines(this.target!);
    }
  }

  setVisible(visible: boolean): void {
    if (visible === this.visible) return;
    this.visible = visible;
    if (!this.target) return;
    this.target.visible = visible;
    if (this.visible) {
      if (!this.tileOverlay) {
        const tileOverlay = this.tileOverlay = this.createTileOverlay();
        tileOverlay.matrixAutoUpdate = false;
        this.target.add(tileOverlay);
      }
      this.setupLines(this.target);
    } else this.destroyLines();
  }

  private setupLines(target: DebugObject): void {
    const lines = this.lines = new ThreeRuntime.Object3D();
    lines.matrixAutoUpdate = false;
    lines.add(this.createConnectivityLines(SpeedType.Foot, false, 65280));
    const floatLines = this.createConnectivityLines(SpeedType.Float, false, 255);
    floatLines.position.y = 1;
    floatLines.updateMatrix();
    lines.add(floatLines);
    target.add(lines);
    this.map.tileOccupation.onChange.subscribe(this.handleTileOccupationChanged);
  }

  private destroyLines(): void {
    if (!this.lines) return;
    this.target!.remove(this.lines);
    this.lines = undefined;
    this.map.tileOccupation.onChange.unsubscribe(this.handleTileOccupationChanged);
  }

  private createTileOverlay(): DebugObject {
    const geometries: DebugGeometry[] = [];
    this.map.tiles.forEach((tile) => {
      const worldPosition = Coords.tile3dToWorld(tile.rx, tile.ry, tile.z + 1);
      const tileSize = IsoCoords.getScreenTileSize();
      const geometry = SpriteUtils.createSpriteGeometry({
        texture: this.getTileTexture(),
        textureArea: {
          x: tile.z * tileSize.width,
          y: 2 * tile.rampType * tileSize.height,
          width: tileSize.width,
          height: 2 * tileSize.height,
        },
        align: { x: 0, y: -1 },
        camera: this.camera,
        scale: Coords.ISO_WORLD_SCALE,
      }) as DebugGeometry;
      geometry.applyMatrix(new ThreeRuntime.Matrix4().makeTranslation(worldPosition.x, worldPosition.y, worldPosition.z));
      geometries.push(geometry);
    });
    const geometry = BufferGeometryUtils.mergeBufferGeometries(geometries) as DebugGeometry;
    const material = new ThreeRuntime.MeshBasicMaterial({
      map: this.getTileTexture(),
      alphaTest: 0.5,
      transparent: true,
      opacity: 0.7,
      flatShading: true,
    });
    this.disposables.add(geometry, material);
    return new ThreeRuntime.Mesh(geometry, material);
  }

  private getTileTexture(): DebugTexture {
    let texture = MapTileLayerDebug.textureCache;
    if (!texture) {
      const tileSize = IsoCoords.getScreenTileSize();
      const textureTilesNo = this._textureTilesNo;
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not acquire canvas 2d context');
      canvas.width = tileSize.width * textureTilesNo;
      canvas.height = 2 * tileSize.height * rampHeights.length;
      const origin = IsoCoords.tileToScreen(0, 0);
      origin.x += -tileSize.width / 2;
      const halfTileHeight = Coords.ISO_TILE_SIZE / 2;
      for (let tileIndex = 0; tileIndex < textureTilesNo; ++tileIndex) {
        for (let rampIndex = 0; rampIndex < rampHeights.length; ++rampIndex) {
          const heights = rampHeights[rampIndex]!;
          const corners: [number, number][] = [[0, 1], [0, 0], [1, 0], [1, 1]];
          const color = 16711680 - (tileIndex << 11) - (tileIndex << 7);
          context.beginPath();
          const first = IsoCoords.tileToScreen.apply(this, corners[0]);
          context.moveTo(-origin.x + first.x + tileIndex * tileSize.width, -origin.y + first.y + (1 - heights[0]) * halfTileHeight + 2 * rampIndex * tileSize.height);
          for (let cornerIndex = 1; cornerIndex < corners.length; ++cornerIndex) {
            const point = IsoCoords.tileToScreen.apply(this, corners[cornerIndex]);
            context.lineTo(-origin.x + point.x + tileIndex * tileSize.width, -origin.y + point.y + (1 - heights[cornerIndex]) * halfTileHeight + 2 * rampIndex * tileSize.height);
          }
          context.closePath();
          context.lineWidth = 1;
          context.fillStyle = '#' + color.toString(16);
          context.fill();
          context.strokeStyle = '#' + (16777215 - color).toString(16);
          context.stroke();
        }
      }
      texture = new ThreeRuntime.Texture(canvas);
      texture.minFilter = ThreeRuntime.NearestFilter;
      texture.magFilter = ThreeRuntime.NearestFilter;
      texture.needsUpdate = true;
      MapTileLayerDebug.textureCache = texture;
    }
    return texture;
  }

  private createConnectivityLines(speed: SpeedType, includeBridge: boolean, color: number): DebugObject {
    const graph = this.map.terrain.computePassabilityGraph(speed, includeBridge);
    const geometry = new ThreeRuntime.Geometry();
    const links = new Set<string>();
    graph.forEachNode((source) => {
      source.neighbors.forEach((target) => {
        const linkId = source.id + '->' + target.id;
        if (links.has(linkId)) return;
        links.add(linkId);
        geometry.vertices.push(
          Coords.tile3dToWorld(source.data.tile.rx + 0.5, source.data.tile.ry + 0.5, source.data.tile.z + (source.data.onBridge?.tileElevation ?? 0)),
          Coords.tile3dToWorld(target.data.tile.rx + 0.5, target.data.tile.ry + 0.5, target.data.tile.z + (target.data.onBridge?.tileElevation ?? 0)),
        );
      });
    });
    const material = new ThreeRuntime.LineBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false });
    const lines = new ThreeRuntime.LineSegments(geometry, material);
    lines.matrixAutoUpdate = false;
    this.disposables.add(geometry, material);
    return lines;
  }

  onRemove(): void {
    if (this.lines) this.destroyLines();
  }

  dispose(): void { this.disposables.dispose(); }
}
