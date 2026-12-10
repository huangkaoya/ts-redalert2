import { BridgeOverlayTypes } from '../../../../game/map/BridgeOverlayTypes';
import type { TileLight } from '../../../LightingTypes';
import { ShpAggregator } from '../../builder/ShpAggregator';
import { MapBounds } from './MapBounds';
import { MapShroudLayer } from './MapShroudLayer';
import { MapSpriteBatchLayer } from './MapSpriteBatchLayer';
import { MapSurface } from './MapSurface';
import { MapTileLayer } from './MapTileLayer';
import type { MapTileResourceProvider } from './MapTileLayerTypes';
import { MapTileLayerDebug } from './MapTileLayerDebug';
import type { ViewportResidencyCamera } from './ViewportResidentTiles';
import {
  type MapLayerRenderable,
  type MapRadiationModel,
  type MapRenderableArt,
  type MapRenderableDependencies,
  type MapRenderableGame,
  type MapRenderableLighting,
  type MapRenderableRule,
  type MapRenderableRules,
  type MapRenderableThreeRuntime,
  type MapRootObject,
  type MapShroudModel,
} from './MapRenderableTypes';

const ThreeRuntime = THREE as never as MapRenderableThreeRuntime;

export class MapRenderable {
  private readonly invalidatedRadTiles = new Set<import('./MapLayerTypes').MapLayerTile>();
  private readonly radTileLights = new Map<import('./MapLayerTypes').MapLayerTile, TileLight>();
  private readonly _objects: MapLayerRenderable[] = [];
  private lastDebugValue = false;
  private target: MapRootObject | undefined;
  private tileLayer!: MapTileLayer;
  private debugLayer!: MapTileLayerDebug;
  private mapSurface!: MapSurface;
  private mapBounds!: MapBounds;
  private shroudLayer: MapShroudLayer | undefined;
  private portraitSampling = false;
  private terrainLayer!: MapSpriteBatchLayer;
  private overlayLayer!: MapSpriteBatchLayer;
  private smudgeLayer!: MapSpriteBatchLayer;
  private readonly handleRadChange = (tiles: Iterable<import('./MapLayerTypes').MapLayerTile>): void => { for (const tile of tiles) this.invalidatedRadTiles.add(tile); };

  constructor(
    private gameObj: MapRenderableGame,
    private mapShroud: MapShroudModel | undefined,
    private mapRadiation: MapRadiationModel<import('./MapLayerTypes').MapLayerTile>,
    private lighting: MapRenderableLighting,
    private theater: MapRenderableDependencies['theater'],
    private rules: MapRenderableRules,
    private art: MapRenderableArt,
    private imageFinder: MapRenderableDependencies['imageFinder'],
    private camera: MapRenderableDependencies['camera'],
    private debugWireframe: MapRenderableDependencies['debugWireframe'],
    private gameSpeed: MapRenderableDependencies['gameSpeed'],
    private worldSound: MapRenderableDependencies['worldSound'],
    private useSpriteBatching: boolean,
    private memoryCompression = false,
    private readonly tileResources?: MapTileResourceProvider,
  ) { this.init(); }

  get3DObject(): MapRootObject | undefined { return this.target; }
  getGameObject(): MapRenderableGame { return this.gameObj; }

  private init(): void {
    const game = this.getGameObject();
    this.tileLayer = new MapTileLayer(game, this.theater, this.art, this.imageFinder, this.camera, this.debugWireframe, this.gameSpeed, this.worldSound, this.lighting, this.useSpriteBatching, this.memoryCompression ? { kind: 'viewport', resources: this.tileResources } : undefined);
    this.addObject(this.tileLayer);
    this.debugLayer = new MapTileLayerDebug(game, this.theater, this.camera);
    this.debugLayer.setVisible(false);
    this.addObject(this.debugLayer);
    this.mapSurface = new MapSurface(game, this.theater, this.memoryCompression);
    this.addObject(this.mapSurface);
    this.mapBounds = new MapBounds(game);
    this.mapBounds.setVisible(false);
    if (this.mapShroud) { this.shroudLayer = new MapShroudLayer(this.mapShroud, this.imageFinder, this.camera); this.addObject(this.shroudLayer); }
    this.addObject(this.mapBounds);
    const aggregator = new ShpAggregator();
    this.terrainLayer = this.createSpriteLayer('map_terrain_layer', [...this.rules.terrainRules.values()].filter((rule) => !rule.isAnimated && this.art.hasObject(rule.name, rule.type)), () => false, aggregator);
    this.addObject(this.terrainLayer);
    this.overlayLayer = this.createSpriteLayer('map_overlay_layer', [...this.rules.overlayRules.values()].filter((rule) => this.art.hasObject(rule.name, rule.type) && !BridgeOverlayTypes.isBridge(this.rules.getOverlayId(rule.name))), (object) => (object as { rules: { wall: boolean } }).rules.wall, aggregator);
    this.addObject(this.overlayLayer);
    this.smudgeLayer = this.createSpriteLayer('map_smudge_layer', [...this.rules.smudgeRules.values()].filter((rule) => this.art.hasObject(rule.name, rule.type)), () => false, aggregator);
    this.addObject(this.smudgeLayer);
    this.mapRadiation.onChange.subscribe(this.handleRadChange);
  }

  private createSpriteLayer(
    label: string,
    rules: MapRenderableRule[],
    spriteUseDepth: (object: import('./MapSpriteBatchLayerTypes').MapSpriteBatchObject) => boolean,
    aggregator: InstanceType<typeof ShpAggregator>,
  ): MapSpriteBatchLayer {
    return new MapSpriteBatchLayer(label, rules, spriteUseDepth, this.theater, this.art, this.imageFinder, this.camera, this.lighting, aggregator, this.memoryCompression);
  }

  setShroud(shroud: MapShroudModel | undefined): void {
    if (shroud === this.mapShroud) return;
    if (!shroud && this.shroudLayer) { this.removeObject(this.shroudLayer); this.shroudLayer.dispose(); this.shroudLayer = undefined; }
    this.mapShroud = shroud;
    if (this.mapShroud) {
      if (this.shroudLayer) this.shroudLayer.setShroud(this.mapShroud);
      else { this.shroudLayer = new MapShroudLayer(this.mapShroud, this.imageFinder, this.camera); this.shroudLayer.setPortraitSampling(this.portraitSampling); this.addObject(this.shroudLayer); }
    }
  }

  setPortraitSampling(enabled: boolean): void {
    this.portraitSampling = enabled;
    this.shroudLayer?.setPortraitSampling(enabled);
  }

  refreshViewport(camera: ViewportResidencyCamera): void {
    this.tileLayer.refreshViewport(camera);
    this.mapSurface.refreshViewport(camera);
  }

  private addObject(object: MapLayerRenderable): void { this._objects.push(object); if (this.target) { object.create3DObject(); this.target.add(object.get3DObject()); } }
  private removeObject(object: MapLayerRenderable): void { const index = this._objects.indexOf(object); if (index !== -1) { this._objects.splice(index, 1); if (this.target && object.get3DObject()) this.target.remove(object.get3DObject()); } }
  create3DObject(): void { if (this.target) return; const target = this.target = new ThreeRuntime.Object3D(); target.name = 'map'; target.matrixAutoUpdate = false; for (const object of this._objects) { object.create3DObject(); target.add(object.get3DObject()); } }

  update(time: number, delta?: number): void {
    this.create3DObject();
    if (this.debugWireframe.value !== this.lastDebugValue) { this.lastDebugValue = this.debugWireframe.value; this.debugLayer.setVisible(this.debugWireframe.value); this.mapBounds.setVisible(this.debugWireframe.value); }
    this._objects.forEach((object) => object.update(time, delta));
    if (!this.invalidatedRadTiles.size) return;
    for (const tile of this.invalidatedRadTiles) {
      const level = this.mapRadiation.getRadLevel(tile);
      if (level) {
        const factor = Math.min(1, level / this.rules.radiation.radLevelMax);
        if (this.radTileLights.has(tile)) this.lighting.removeTileLight(tile, this.radTileLights.get(tile));
        const color = this.rules.radiation.radColor;
        const light = { intensity: this.rules.radiation.radLightFactor * factor, red: color[0] / 255 * factor, green: color[1] / 255 * factor, blue: color[2] / 255 * factor };
        this.lighting.addTileLight(tile, light); this.radTileLights.set(tile, light);
      } else { this.lighting.removeTileLight(tile, this.radTileLights.get(tile)); this.radTileLights.delete(tile); }
    }
    this.lighting.forceUpdate([...this.invalidatedRadTiles]); this.invalidatedRadTiles.clear();
  }

  updateLighting(tiles?: Iterable<import('./MapLayerTypes').MapLayerTile>): void { this.tileLayer.updateLighting(tiles); this.terrainLayer.updateLighting(); this.overlayLayer.updateLighting(); this.smudgeLayer.updateLighting(); }
  dispose(): void { this.mapRadiation.onChange.unsubscribe(this.handleRadChange); this.tileLayer.dispose(); this.debugLayer.dispose(); this.terrainLayer.dispose(); this.overlayLayer.dispose(); this.smudgeLayer.dispose(); this.shroudLayer?.dispose(); this.mapBounds.dispose(); this.mapSurface.dispose(); }
}
