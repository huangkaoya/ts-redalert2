import { RenderableFactory } from '../engine/renderable/entity/RenderableFactory';
import type { RenderableFactoryGameObject, RenderableFactoryUnitSelection } from '../engine/renderable/entity/RenderableFactoryTypes';
import { Smudge } from '../engine/renderable/entity/Smudge';
import { WorldScene } from '../engine/renderable/WorldScene';
import { Coords } from '../game/Coords';
import { IsoCoords } from '../engine/IsoCoords';
import { ObjectType } from '../engine/type/ObjectType';
import { MapSpriteBatchLayer } from '../engine/renderable/entity/map/MapSpriteBatchLayer';
import type { MapSpriteBatchObject } from '../engine/renderable/entity/map/MapSpriteBatchLayerTypes';
import { ShpAggregator } from '../engine/renderable/builder/ShpAggregator';
import type { ReadonlyProjectionRegistry } from './ReadonlyProjection';
import type { createActualSmudgeResources } from './SmudgeRenderResources';
import { SmudgeRenderView } from './SmudgeRenderView';

type Resources = ReturnType<typeof createActualSmudgeResources>;
interface Renderer {
  setSize(width: number, height: number, updateStyle: boolean): void;
  setClearColor(color: number, alpha: number): void;
  render(scene: ThreeSceneLike, camera: unknown): void;
  dispose(): void;
  info: { render: { calls: number; triangles: number }; memory: { geometries: number; textures: number } };
}
const runtime = THREE as unknown as {
  WebGLRenderer: new (options: { canvas: HTMLCanvasElement; antialias: boolean; preserveDrawingBuffer: boolean }) => Renderer;
};

/** Unconnected Factory branches fail on first access; there are no empty HUD/selection/event implementations. */
function unavailable(consumer: string): unknown {
  return new Proxy(() => { throw new Error(`${consumer} is not connected to the Smudge scope`); }, {
    get() { throw new Error(`${consumer} is not connected to the Smudge scope`); },
    apply() { throw new Error(`${consumer} is not connected to the Smudge scope`); },
  });
}

/** Original Factory + Smudge + SHP/palette WebGL, reading post-update WASM state.
 * A bounded render scope, with initial ambient lighting; no WorldView or ordered event adapter.
 */
export class SmudgeRenderScope {
  private readonly scene = new THREE.Scene();
  private readonly camera;
  private readonly renderer: Renderer;
  private readonly factory;
  private readonly batch: MapSpriteBatchLayer | undefined;
  private readonly entries = new Map<number, { view: SmudgeRenderView; renderable: Smudge }>();
  private focusId: number | undefined;
  private disposed = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly registry: ReadonlyProjectionRegistry, private readonly resources: Resources, batch = false) {
    IsoCoords.init({ x: 0, y: registry.frame.mapBounds.fullSize.width * Coords.getWorldTileSize() / 2 });
    this.camera = WorldScene.createCamera({ x: 0, y: 0, width: canvas.width, height: canvas.height });
    this.renderer = new runtime.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
    this.renderer.setSize(canvas.width, canvas.height, false);
    this.renderer.setClearColor(0x17242b, 1);
    if (batch) {
      const rules = [...resources.rules.smudgeRules.values()].filter(rule => resources.art.hasObject(rule.name, rule.type));
      for (const rule of rules) resources.imageFinder.findByObjectArt(resources.art.getObject(rule.name, rule.type));
      // The exact MapRenderable Smudge-layer construction, including its depth predicate and canonical rule order.
      this.batch = new MapSpriteBatchLayer('map_smudge_layer', rules, () => false,
        resources.theater, resources.art, resources.imageFinder, this.camera, resources.lighting, new ShpAggregator());
      this.batch.create3DObject();
      this.scene.add(this.batch.get3DObject());
    }
    const notConnected = unavailable('Factory Techno/HUD/FX');
    this.factory = new RenderableFactory(
      notConnected, notConnected as RenderableFactoryUnitSelection, notConnected,
      resources.rules, resources.art, this.batch ? { smudgeLayer: this.batch as unknown as NonNullable<InstanceType<typeof RenderableFactory>['mapRenderable']>['smudgeLayer'] } : undefined, resources.imageFinder,
      { get(name) { const palette = resources.palettes.get(name); if (!palette) throw new Error(`Missing attached palette: ${name}`); return palette; } },
      notConnected, notConnected, resources.theater, this.camera, resources.lighting,
      notConnected, { value: false }, notConnected, notConnected, notConnected,
      notConnected, notConnected, notConnected, notConnected, notConnected,
      false, false, false, undefined, false,
    );
  }

  draw(time: number): void {
    if (this.disposed) throw new Error('Smudge render scope is disposed');
    const current = this.registry.world.filter(object => object.read('objectType') === ObjectType.Smudge);
    const ids = new Set(current.map(object => object.id));
    for (const [id, entry] of this.entries) if (!ids.has(id)) {
      entry.renderable.onRemove();
      const target = entry.renderable.get3DObject();
      if (target) this.scene.remove(target);
      entry.renderable.dispose();
      this.entries.delete(id);
    }
    for (const source of current) {
      let entry = this.entries.get(source.id);
      if (!entry) {
        const view = new SmudgeRenderView(source, this.resources.rules, this.resources.art);
        // Require the actual image before Factory's legacy missing-image catch can return an empty model.
        const image = this.resources.imageFinder.findByObjectArt(view.art);
        if (!image.numImages || !image.getImage(0).imageData.length) throw new Error(`Empty attached Smudge SHP: ${view.name}`);
        const product = this.factory.create(view as unknown as RenderableFactoryGameObject);
        if (!(product instanceof Smudge)) throw new Error('Original Factory did not return the Smudge renderer');
        product.setPosition(view.position.worldPosition);
        product.create3DObject();
        const target = product.get3DObject();
        if (!target) throw new Error(`Smudge renderer has no 3D object: ${source.id}`);
        this.scene.add(target);
        entry = { view, renderable: product };
        this.entries.set(source.id, entry);
        this.focusId ??= source.id;
      }
      const previous = entry.renderable.getPosition();
      const next = entry.view.position.worldPosition;
      if (this.batch && (previous.x !== next.x || previous.y !== next.y || previous.z !== next.z)) {
        throw new Error('Moving Smudge batch lifecycle is not connected');
      }
      entry.renderable.setPosition(entry.view.position.worldPosition);
      entry.renderable.update(time);
    }
    const focus = this.focusId === undefined ? undefined : this.entries.get(this.focusId);
    if (focus) {
      this.camera.position.copy(focus.view.position.worldPosition);
      this.camera.translateZ(8000 * Coords.ISO_WORLD_SCALE);
      this.camera.updateMatrixWorld(true);
    }
    this.renderer.render(this.scene, this.camera);
    this.canvas.dataset.tick = String(this.registry.frame.tick);
    this.canvas.dataset.smudges = String(this.entries.size);
  }

  facts(): object {
    return {
      scope: `original Factory/Smudge; WASM post-update state; ${this.batch ? 'original MapSpriteBatchLayer' : 'unbatched'}; initial map ambient only`,
      tick: this.registry.frame.tick, simulationHash: this.registry.frame.hash, crcs: this.resources.crcs,
      drawCalls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries, textures: this.renderer.info.memory.textures,
      objects: [...this.entries.values()].map(({ view, renderable }) => {
        const position = renderable.getPosition();
        const image = this.resources.imageFinder.findByObjectArt(view.art);
        const filename = this.resources.imageFinder.getFilename(view.art.imageName, view.art.useTheaterExtension);
        const palette = this.resources.theater.getPalette(view.art.paletteType, view.art.customPaletteName);
        const light = this.resources.lighting.compute(view.art.lightingType, view.tile);
        return { id: view.id, name: view.name, type: view.type, position: [position.x, position.y, position.z],
          foundation: view.getFoundation(), filename, image: this.resources.providers(filename),
          width: image.width, height: image.height, frames: image.numImages, paletteHash: palette.hash,
          lighting: [light.x, light.y, light.z], className: renderable.constructor.name,
          batched: this.batch ? this.batch.hasObject(view as unknown as MapSpriteBatchObject) : false,
          batchFrameCount: this.batch ? this.batch.getObjectFrameCount(view as unknown as MapSpriteBatchObject) : null };
      }),
    };
  }

  dispose(): void {
    if (this.disposed) return;
    for (const { renderable } of this.entries.values()) {
      renderable.onRemove();
      const target = renderable.get3DObject();
      if (target) this.scene.remove(target);
      renderable.dispose();
    }
    this.entries.clear(); this.batch?.dispose(); this.renderer.dispose(); this.resources.dispose(); this.disposed = true;
  }
}
