import { RenderableManager } from '../engine/RenderableManager';
import type { RenderableManagerWorld } from '../engine/RenderableManagerTypes';
import { RenderableFactory } from '../engine/renderable/entity/RenderableFactory';
import type { RenderableFactoryGameObject, RenderableFactoryUnitSelection } from '../engine/renderable/entity/RenderableFactoryTypes';
import { Terrain } from '../engine/renderable/entity/Terrain';
import { WorldScene } from '../engine/renderable/WorldScene';
import { MapSpriteBatchLayer } from '../engine/renderable/entity/map/MapSpriteBatchLayer';
import type { MapSpriteBatchObject } from '../engine/renderable/entity/map/MapSpriteBatchLayerTypes';
import { ShpAggregator } from '../engine/renderable/builder/ShpAggregator';
import { ShadowQuality } from '../engine/renderable/entity/unit/ShadowQuality';
import { BoxedVar } from '../util/BoxedVar';
import { Coords } from '../game/Coords';
import { IsoCoords } from '../engine/IsoCoords';
import { MapPanningHelper } from '../engine/util/MapPanningHelper';
import type { ReadonlyProjectionRegistry } from './ReadonlyProjection';
import type { createActualSmudgeResources } from './SmudgeRenderResources';
import { TerrainPresentationObject, TerrainPresentationWorld, type TerrainPresentationSession } from './TerrainPresentation';

type Resources = ReturnType<typeof createActualSmudgeResources>;
interface Renderer {
  setSize(width: number, height: number, updateStyle: boolean): void;
  setClearColor(color: number, alpha: number): void;
  render(scene: unknown, camera: unknown): void;
  dispose(): void;
  info: { render: { calls: number; triangles: number }; memory: { geometries: number; textures: number } };
}
const runtime = THREE as unknown as {
  WebGLRenderer: new (options: { canvas: HTMLCanvasElement; antialias: boolean; preserveDrawingBuffer: boolean }) => Renderer;
};
function unavailable(): unknown {
  return new Proxy(() => { throw new Error('Factory Techno/HUD/FX is not connected to Terrain Manager scope'); }, {
    get() { throw new Error('Factory Techno/HUD/FX is not connected to Terrain Manager scope'); },
    apply() { throw new Error('Factory Techno/HUD/FX is not connected to Terrain Manager scope'); },
  });
}

/** Original Manager, WorldScene, Octree and render queue, fed only by mutation-time ordinary Terrain notifications. */
export class TerrainManagerScope {
  readonly world: TerrainPresentationWorld;
  readonly worldScene: InstanceType<typeof WorldScene>;
  readonly manager: InstanceType<typeof RenderableManager>;
  private readonly renderer: Renderer;
  private readonly batch: MapSpriteBatchLayer | undefined;
  private disposed = false;
  private focusId: number | undefined;
  private lastTime: number | undefined;
  private readonly panning: InstanceType<typeof MapPanningHelper>;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly registry: ReadonlyProjectionRegistry,
    private readonly resources: Resources, private readonly session: TerrainPresentationSession, batch = false) {
    if (typeof Octree !== 'function') throw new Error('Missing original three.octree.js provider');
    const bootstrap = session.terrainPresentationBootstrap();
    if (bootstrap.tick !== registry.frame.tick) throw new Error('Terrain bootstrap and A projection ticks differ');
    IsoCoords.init({ x: 0, y: registry.frame.mapBounds.fullSize.width * Coords.getWorldTileSize() / 2 });
    this.world = new TerrainPresentationWorld(bootstrap, resources.rules, resources.art);
    this.panning = new MapPanningHelper({ tiles: {
      getByMapCoords: (rx, ry) => registry.frame.tiles.find(tile => tile.rx === rx && tile.ry === ry),
      getPlaceholderTile() { throw new Error('Presentation camera cannot create simulation placeholder Tiles'); },
    } });
    this.worldScene = WorldScene.factory({ x: 0, y: 0, width: canvas.width, height: canvas.height }, { value: true }, new BoxedVar(ShadowQuality.Off));
    const camera = this.worldScene.camera;
    try {
      this.renderer = new runtime.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
      this.renderer.setSize(canvas.width, canvas.height, false); this.renderer.setClearColor(0x17242b, 1);
      if (batch) {
        const rules = [...resources.rules.terrainRules.values()].filter(rule => !rule.isAnimated && resources.art.hasObject(rule.name, rule.type));
        this.batch = new MapSpriteBatchLayer('map_terrain_layer', rules, () => false,
          resources.theater, resources.art, resources.imageFinder, camera, resources.lighting, new ShpAggregator());
        this.worldScene.add(this.batch);
      }
      const stop = unavailable();
      const factory = new RenderableFactory(stop, stop as RenderableFactoryUnitSelection, stop,
        resources.rules, resources.art, this.batch ? { terrainLayer: this.batch as unknown as NonNullable<InstanceType<typeof RenderableFactory>['mapRenderable']>['terrainLayer'] } : undefined,
        resources.imageFinder, { get(name) { const palette = resources.palettes.get(name); if (!palette) throw new Error(`Missing attached palette: ${name}`); return palette; } },
        stop, stop, resources.theater, camera, resources.lighting,
        stop, { value: false }, stop, stop, stop, stop, stop, stop, stop, stop,
        false, false, false, undefined, false);
      const guardedFactory = new Proxy(factory, { get(target, key, receiver) {
        if (key !== 'create') return Reflect.get(target, key, receiver);
        return (object: RenderableFactoryGameObject) => {
          if (!(object instanceof TerrainPresentationObject)) throw new Error('Terrain Manager received an unsupported object capability');
          const image = resources.imageFinder.findByObjectArt(object.art);
          if (!image.numImages || !image.getImage(0).imageData.length) throw new Error(`Empty attached Terrain SHP: ${object.name}`);
          const renderable = target.create(object as unknown as RenderableFactoryGameObject);
          if (!(renderable instanceof Terrain)) throw new Error('Original Factory did not create Terrain');
          return renderable;
        };
      } });
      this.manager = new RenderableManager(this.world as unknown as RenderableManagerWorld, this.worldScene, camera, guardedFactory);
      this.manager.init();
      this.worldScene.create3DObject();
      this.worldScene.applyLighting(resources.lighting);
      // Manager initialized from the atomic World before future notifications are acknowledged.
      session.terrainPresentationAck(bootstrap.throughSequence);
    } catch (error) {
      this.worldScene.dispose(); this.batch?.dispose();
      if (this.manager?.container) this.manager.dispose();
      this.world.dispose(); this.renderer?.dispose();
      throw error;
    }
  }

  consume(): void {
    if (this.disposed) throw new Error('Terrain Manager scope is disposed');
    this.world.consume(this.session);
  }

  draw(time: number): void {
    this.consume();
    if (this.world.tick !== this.registry.frame.tick) throw new Error('Terrain events and A projection ticks differ');
    const objects = this.world.getAllObjects();
    this.focusId ??= objects[0]?.id;
    const focus = objects.find(object => object.id === this.focusId) ?? objects[0];
    if (focus) {
      this.worldScene.cameraPan.setPan(this.panning.computeCameraPanFromWorld(focus.position.worldPosition));
    }
    this.worldScene.update(time, this.lastTime === undefined ? 0 : time - this.lastTime); this.lastTime = time;
    this.renderer.render(this.worldScene.get3DObject(), this.worldScene.camera);
    this.canvas.dataset.tick = String(this.world.tick); this.canvas.dataset.terrains = String(objects.length);
  }

  facts(): object {
    return { scope: `terrain-static-world-v1; ordinary static Terrain; original RenderableManager/WorldScene/Octree; ${this.batch ? 'original MapSpriteBatchLayer' : 'unbatched'}; initial ambient`,
      tick: this.world.tick, simulationHash: this.registry.frame.hash, throughSequence: this.world.throughSequence,
      eventsConsumed: this.world.eventsConsumed, retainedIdentities: this.world.retainedCount,
      rejected: this.world.rejected, removals: this.world.removals,
      positionListeners: this.manager.positionListeners.size, renderables: this.manager.renderablesById.size,
      crcs: this.resources.crcs, drawCalls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries, textures: this.renderer.info.memory.textures,
      objects: this.world.getAllObjects().map(view => {
        const renderable: unknown = this.manager.getRenderableById(view.id);
        if (!(renderable instanceof Terrain)) throw new Error(`Missing actual Manager Terrain ${view.id}`);
        const position = renderable.getPosition(), image = this.resources.imageFinder.findByObjectArt(view.art);
        const filename = this.resources.imageFinder.getFilename(view.art.imageName, view.art.useTheaterExtension);
        const palette = this.resources.theater.getPalette(view.art.paletteType, view.art.customPaletteName);
        const light = this.resources.lighting.compute(view.art.lightingType, view.tile);
        return { id: view.id, name: view.name, type: view.type, position: [position.x, position.y, position.z],
          tile: view.tile, foundation: view.getFoundation(), filename, image: this.resources.providers(filename),
          width: image.width, height: image.height, frames: image.numImages, paletteHash: palette.hash,
          lighting: [light.x, light.y, light.z], className: renderable.constructor.name,
          batched: this.batch ? this.batch.hasObject(view as unknown as MapSpriteBatchObject) : false,
          batchFrameCount: this.batch ? this.batch.getObjectFrameCount(view as unknown as MapSpriteBatchObject) : null };
      }) };
  }

  dispose(): void {
    if (this.disposed) return;
    // Original WorldView registers Scene, MapRenderable then Manager disposal in this order.
    this.worldScene.dispose(); this.batch?.dispose(); this.manager.dispose();
    this.world.dispose(); this.renderer.dispose(); this.resources.dispose(); this.disposed = true;
  }
}
