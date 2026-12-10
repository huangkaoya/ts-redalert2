import { RenderableManager } from '../engine/RenderableManager';
import type { RenderableManagerWorld } from '../engine/RenderableManagerTypes';
import { RenderableFactory } from '../engine/renderable/entity/RenderableFactory';
import type { RenderableFactoryGameObject, RenderableFactoryUnitSelection } from '../engine/renderable/entity/RenderableFactoryTypes';
import { Overlay } from '../engine/renderable/entity/Overlay';
import { ShpRenderable } from '../engine/renderable/ShpRenderable';
import { ShadowRenderable } from '../engine/renderable/ShadowRenderable';
import { ShpBuilder } from '../engine/renderable/builder/ShpBuilder';
import { MapSpriteBatchLayer } from '../engine/renderable/entity/map/MapSpriteBatchLayer';
import type { MapSpriteBatchObject, MapSpriteBatchSpec } from '../engine/renderable/entity/map/MapSpriteBatchLayerTypes';
import { BatchShpBuilder } from '../engine/renderable/builder/BatchShpBuilder';
import { ShpAggregator, type AggregatedShp } from '../engine/renderable/builder/ShpAggregator';
import { BridgeOverlayTypes } from '../game/map/BridgeOverlayTypes';
import { WorldScene } from '../engine/renderable/WorldScene';
import { ShadowQuality } from '../engine/renderable/entity/unit/ShadowQuality';
import { BoxedVar } from '../util/BoxedVar';
import { Coords } from '../game/Coords';
import { IsoCoords } from '../engine/IsoCoords';
import { MapPanningHelper } from '../engine/util/MapPanningHelper';
import type { ReadonlyProjectionRegistry } from './ReadonlyProjection';
import type { createActualSmudgeResources } from './SmudgeRenderResources';
import { OverlayPresentationObject, OverlayPresentationWorld, type OverlayPresentationSession } from './OverlayPresentation';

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
  return new Proxy(() => { throw new Error('Factory Techno/HUD/FX is not connected to ordinary ore Overlay scope'); }, {
    get() { throw new Error('Factory Techno/HUD/FX is not connected to ordinary ore Overlay scope'); },
    apply() { throw new Error('Factory Techno/HUD/FX is not connected to ordinary ore Overlay scope'); },
  });
}

/** Observe original builder and mesh state; this never calls setFrame or computes a frame from the wire value. */
function actualShpFrame(renderable: Overlay): object {
  const main: unknown = Reflect.get(renderable, 'mainRenderable');
  if (!(main instanceof ShpRenderable)) throw new Error('Original unbatched Overlay has no actual SHP renderable');
  const builder: unknown = Reflect.get(main, 'builder');
  if (!(builder instanceof ShpBuilder)) throw new Error('Original Overlay SHP has no actual builder');
  const shape = main.getShapeMesh();
  if (!shape || builder.mesh !== shape) throw new Error('Original Overlay SHP mesh has not been built');
  const matchesGeometry = (source: ShpBuilder, mesh: object): boolean => {
    // Invoke the original readonly cache-key method so offset/size/flat/depth facts remain canonical.
    const keyMethod: unknown = Reflect.get(source, 'getGeometryCacheKey');
    if (typeof keyMethod !== 'function') throw new Error('Original SHP geometry key method is unavailable');
    const key = keyMethod.call(source, source.getFrame());
    return ShpBuilder.geometryCache.get(source.shpFile)?.get(key) === Reflect.get(mesh, 'geometry');
  };
  const shadow: unknown = Reflect.get(main, 'shadowRenderable');
  let shadowFrame: number | null = null, shadowGeometryMatchesFrame: boolean | null = null;
  if (shadow !== undefined) {
    if (!(shadow instanceof ShadowRenderable)) throw new Error('Original Overlay shadow is not a ShadowRenderable');
    const shadowBuilder: unknown = Reflect.get(shadow, 'builder'), shadowMesh = main.getShadowMesh();
    if (!(shadowBuilder instanceof ShpBuilder) || !shadowMesh || shadowBuilder.mesh !== shadowMesh) throw new Error('Original Overlay shadow mesh has not been built');
    shadowFrame = shadowBuilder.getFrame(); shadowGeometryMatchesFrame = matchesGeometry(shadowBuilder, shadowMesh);
  }
  return { main: builder.getFrame(), shadow: shadowFrame, frameCount: main.frameCount,
    overlayUpdateHash: Reflect.get(renderable, 'lastOverlayHash') ?? null,
    mainGeometryMatchesFrame: matchesGeometry(builder, shape), shadowGeometryMatchesFrame };
}

/** Observe actual batch specs and built slots only; geometry expectations belong to the independent direct browser gate. */
function actualBatchFrame(layer: MapSpriteBatchLayer, object: MapSpriteBatchObject, renderable: Overlay): object {
  const specsByObject: unknown = Reflect.get(layer, 'batchShpSpecsByObject');
  const data: unknown = Reflect.get(layer, 'aggregatedImageData');
  const groups: unknown = Reflect.get(layer, 'batchShpBuilders');
  const shadows: unknown = Reflect.get(layer, 'shadowBatchShpBuilders');
  if (!(specsByObject instanceof Map) || !(groups instanceof Map) || !Array.isArray(shadows)
    || !data || typeof data !== 'object') throw new Error('Original Overlay batch state is unavailable');
  const specs = specsByObject.get(object) as { main: MapSpriteBatchSpec; shadow: MapSpriteBatchSpec | undefined } | undefined;
  const aggregate = data as AggregatedShp;
  if (!specs || !(aggregate.imageIndexes instanceof Map)) throw new Error('Original Overlay has no actual batch spec');
  const base = aggregate.imageIndexes.get(specs.main.shpFile);
  if (base === undefined) throw new Error('Original Overlay SHP has no actual aggregate reference');
  const mainBuilders = groups.get(layer.getBatchKey(object));
  if (!Array.isArray(mainBuilders)) throw new Error('Original Overlay has no actual batch builder group');
  function readSlot(spec: MapSpriteBatchSpec, builders: unknown[], sourceOffset: number): object {
    const builder: unknown = builders.find(candidate => candidate instanceof BatchShpBuilder && candidate.has(spec));
    if (!(builder instanceof BatchShpBuilder)) throw new Error('Original Overlay spec is not held by BatchShpBuilder');
    const indexes: unknown = Reflect.get(builder, 'specIndexes'), mesh: unknown = Reflect.get(builder, 'mesh');
    const occupied: unknown = Reflect.get(builder, 'occupiedSpriteIndexes');
    if (!(indexes instanceof Map) || !mesh || typeof mesh !== 'object' || !(occupied instanceof Uint8Array)) throw new Error('Original Overlay batch mesh has not been built');
    const slot: unknown = indexes.get(spec), geometry: unknown = Reflect.get(mesh, 'geometry');
    if (typeof slot !== 'number' || !Number.isSafeInteger(slot) || slot < 0 || !geometry || typeof geometry !== 'object') throw new Error('Original Overlay has no built batch slot');
    const attributes: unknown = Reflect.get(geometry, 'attributes'), drawRange: unknown = Reflect.get(geometry, 'drawRange');
    if (!attributes || typeof attributes !== 'object' || !drawRange || typeof drawRange !== 'object') throw new Error('Original Overlay batch Buffer state is unavailable');
    const color: unknown = Reflect.get(attributes, 'vertexColorMult'), position: unknown = Reflect.get(attributes, 'position');
    if (!color || typeof color !== 'object' || !position || typeof position !== 'object') throw new Error('Original Overlay batch attributes are unavailable');
    const colors: unknown = Reflect.get(color, 'array'), positions: unknown = Reflect.get(position, 'array');
    if (!(colors instanceof Float32Array) || !(positions instanceof Float32Array)) throw new Error('Original Overlay batch attributes are not actual Float32 buffers');
    const firstVertex = slot * builder.verticesPerSprite;
    return { aggregateFrame: spec.frameNo, sourceFrameFromAggregate: spec.frameNo - sourceOffset, slot,
      occupied: occupied[slot], alpha: Array.from({ length: builder.verticesPerSprite }, (_, vertex) => colors[4 * (firstVertex + vertex) + 3]),
      firstVertexPosition: Array.from(positions.slice(3 * firstVertex, 3 * firstVertex + 3)),
      firstVertexLight: Array.from(colors.slice(4 * firstVertex, 4 * firstVertex + 3)),
      firstFreeSpriteIndex: Reflect.get(builder, 'firstFreeSpriteIdx'), highestOccupiedSpriteIndex: Reflect.get(builder, 'highestOccupiedSpriteIndex'),
      drawRange: { start: Reflect.get(drawRange, 'start'), count: Reflect.get(drawRange, 'count') },
      verticesPerSprite: builder.verticesPerSprite, trianglesPerSprite: builder.trianglesPerSprite,
      specPosition: [spec.position.x, spec.position.y, spec.position.z], offset: [spec.offset.x, spec.offset.y], flat: spec.flat, depth: spec.depth };
  }
  const filename: unknown = Reflect.get(specs.main.shpFile, 'filename');
  if (typeof filename !== 'string') throw new Error('Original Overlay source SHP filename is unavailable');
  return { frameCount: layer.getObjectFrameCount(object), aggregateMainFrames: aggregate.file.numImages / 2,
    aggregateSourceBaseFrame: base, sourceFilename: filename,
    overlayUpdateHash: Reflect.get(renderable, 'lastOverlayHash') ?? null,
    main: readSlot(specs.main, mainBuilders, base),
    shadow: specs.shadow ? readSlot(specs.shadow, shadows, base + aggregate.file.numImages / 2) : null };
}

/** Actual constructor-selected canonical references and aggregation order; never perform an unused-image preflight. */
function actualBatchAtlas(layer: MapSpriteBatchLayer, resources: Resources): object {
  const selected: unknown = Reflect.get(layer, 'batchedObjectRules'), data: unknown = Reflect.get(layer, 'aggregatedImageData');
  const textures: unknown = Reflect.get(layer, 'textureCache');
  if (!(selected instanceof Set) || !data || typeof data !== 'object' || !(textures instanceof Map)) throw new Error('Original Overlay atlas state is unavailable');
  const aggregate = data as AggregatedShp;
  if (!(aggregate.imageIndexes instanceof Map)) throw new Error('Original Overlay atlas source references are unavailable');
  const selectedRuleOrder: number[] = [];
  for (const rule of selected) {
    if (rule !== resources.rules.getOverlay(rule.name)) throw new Error('Original Overlay atlas lost canonical Rules identity');
    selectedRuleOrder.push(resources.rules.getOverlayId(rule.name));
  }
  return { canonicalRuleCount: resources.rules.overlayRules.size, selectedRuleCount: selected.size, selectedRuleOrder,
    sourceShpIdentityCount: aggregate.imageIndexes.size, sourceImageIndexes: [...aggregate.imageIndexes.values()],
    aggregateMainFrames: aggregate.file.numImages / 2, aggregateImages: aggregate.file.numImages, atlasTextures: textures.size };
}

/** Original Overlay/Manager/WorldScene; field transport is consumed before the normal render cadence. */
export class OverlayManagerScope {
  readonly world: OverlayPresentationWorld;
  readonly worldScene: InstanceType<typeof WorldScene>;
  readonly manager: InstanceType<typeof RenderableManager>;
  private readonly renderer: Renderer;
  private readonly batch: MapSpriteBatchLayer | undefined;
  private disposed = false;
  private focusId: number | undefined;
  private lastTime: number | undefined;
  private readonly panning: InstanceType<typeof MapPanningHelper>;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly registry: ReadonlyProjectionRegistry,
    private readonly resources: Resources, private readonly session: OverlayPresentationSession, batch = false) {
    if (typeof Octree !== 'function') throw new Error('Missing original three.octree.js provider');
    const bootstrap = session.overlayPresentationBootstrap();
    if (bootstrap.tick !== registry.frame.tick) throw new Error('Overlay bootstrap and A projection ticks differ');
    IsoCoords.init({ x: 0, y: registry.frame.mapBounds.fullSize.width * Coords.getWorldTileSize() / 2 });
    this.world = new OverlayPresentationWorld(bootstrap, resources.rules, resources.art);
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
        // Exact original MapRenderable atlas domain; capability eligibility remains independent.
        const rules = [...resources.rules.overlayRules.values()].filter(rule => resources.art.hasObject(rule.name, rule.type)
          && !BridgeOverlayTypes.isBridge(resources.rules.getOverlayId(rule.name)));
        this.batch = new MapSpriteBatchLayer('map_overlay_layer', rules, object => object.rules.wall,
          resources.theater, resources.art, resources.imageFinder, camera, resources.lighting, new ShpAggregator());
        this.worldScene.add(this.batch);
      }
      const stop = unavailable();
      const factory = new RenderableFactory(stop, stop as RenderableFactoryUnitSelection, stop,
        resources.rules, resources.art, this.batch ? { overlayLayer: this.batch as unknown as NonNullable<InstanceType<typeof RenderableFactory>['mapRenderable']>['overlayLayer'] } : undefined,
        resources.imageFinder, { get(name) { const palette = resources.palettes.get(name); if (!palette) throw new Error(`Missing attached palette: ${name}`); return palette; } },
        stop, stop, resources.theater, camera, resources.lighting,
        stop, { value: false }, stop, stop, stop, stop, stop, stop, stop, stop,
        false, false, false, undefined, false);
      const guardedFactory = new Proxy(factory, { get(target, key, receiver) {
        if (key !== 'create') return Reflect.get(target, key, receiver);
        return (object: RenderableFactoryGameObject) => {
          if (!(object instanceof OverlayPresentationObject)) throw new Error('Overlay Manager received an unsupported object capability');
          const image = resources.imageFinder.findByObjectArt(object.art);
          if (!image.numImages || !image.getImage(0).imageData.length) throw new Error(`Empty attached Overlay SHP: ${object.name}`);
          const renderable = target.create(object as unknown as RenderableFactoryGameObject);
          if (!(renderable instanceof Overlay)) throw new Error('Original Factory did not create Overlay');
          return renderable;
        };
      } });
      this.manager = new RenderableManager(this.world as unknown as RenderableManagerWorld, this.worldScene, camera, guardedFactory);
      this.manager.init(); this.worldScene.create3DObject(); this.worldScene.applyLighting(resources.lighting);
      session.overlayPresentationAck(bootstrap.throughSequence);
    } catch (error) {
      this.worldScene.dispose(); this.batch?.dispose(); if (this.manager?.container) this.manager.dispose();
      this.world.dispose(); this.renderer?.dispose(); throw error;
    }
  }

  consume(): void {
    if (this.disposed) throw new Error('Overlay Manager scope is disposed');
    if (!this.batch) { this.world.consume(this.session); return; }
    // Original batch specs clone worldPosition once and expose no live position setter.
    // Reject the actual unsupported wire before body/dispatcher/geometry mutation; pre-World notifications remain valid.
    this.world.consume({
      overlayPresentationBootstrap: () => this.session.overlayPresentationBootstrap(),
      overlayPresentationRead: afterSequence => {
        const batch = this.session.overlayPresentationRead(afterSequence);
        if (batch.rows.some(row => row.kind === 'positionChanged' && row.object.inWorld)) throw new Error('Static ore batch scope does not support in-World Position notifications');
        return batch;
      },
      overlayPresentationAck: throughSequence => this.session.overlayPresentationAck(throughSequence),
    });
  }
  draw(time: number): void {
    this.consume();
    if (this.world.tick !== this.registry.frame.tick) throw new Error('Overlay events and A projection ticks differ');
    const objects = this.world.getAllObjects(); this.focusId ??= objects[0]?.id;
    const focus = objects.find(object => object.id === this.focusId) ?? objects[0];
    if (focus) this.worldScene.cameraPan.setPan(this.panning.computeCameraPanFromWorld(focus.position.worldPosition));
    this.worldScene.update(time, this.lastTime === undefined ? 0 : time - this.lastTime); this.lastTime = time;
    this.renderer.render(this.worldScene.get3DObject(), this.worldScene.camera);
    this.canvas.dataset.tick = String(this.world.tick); this.canvas.dataset.overlays = String(objects.length);
  }
  facts(): object {
    return { scope: `overlay-ore-world-v1; ordinary numeric ore; original ${this.batch ? 'MapSpriteBatchLayer/Overlay' : 'unbatched Overlay'}/RenderableManager/WorldScene/Octree; actual Lighting.None`,
      tick: this.world.tick, simulationHash: this.registry.frame.hash, throughSequence: this.world.throughSequence,
      eventsConsumed: this.world.eventsConsumed, stateUpdatesConsumed: this.world.stateUpdatesConsumed,
      retainedIdentities: this.world.retainedCount, rejected: this.world.rejected, removals: this.world.removals,
      positionListeners: this.manager.positionListeners.size, renderables: this.manager.renderablesById.size,
      ...(this.batch ? { batchAtlas: actualBatchAtlas(this.batch, this.resources) } : {}),
      crcs: this.resources.crcs, drawCalls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries, textures: this.renderer.info.memory.textures,
      objects: this.world.getAllObjects().map(view => {
        const renderable: unknown = this.manager.getRenderableById(view.id);
        if (!(renderable instanceof Overlay)) throw new Error(`Missing actual Manager Overlay ${view.id}`);
        const position = renderable.getPosition(), image = this.resources.imageFinder.findByObjectArt(view.art);
        const filename = this.resources.imageFinder.getFilename(view.art.imageName, view.art.useTheaterExtension);
        const palette = this.resources.theater.getPalette(view.art.paletteType, view.art.customPaletteName);
        const light = this.resources.lighting.compute(view.art.lightingType, view.tile);
        return { id: view.id, name: view.name, type: view.type, overlayId: view.overlayId, value: view.value,
          isDestroyed: view.isDestroyed, deathType: view.deathType, position: [position.x, position.y, position.z],
          tile: view.tile, foundation: view.getFoundation(), filename, image: this.resources.providers(filename),
          width: image.width, height: image.height, frames: image.numImages, paletteHash: palette.hash,
          lighting: [light.x, light.y, light.z], className: renderable.constructor.name, batched: this.batch ? this.batch.hasObject(view as unknown as MapSpriteBatchObject) : false,
          ...(this.batch ? { shpFrame: null, batchFrame: actualBatchFrame(this.batch, view as unknown as MapSpriteBatchObject, renderable) }
            : { shpFrame: actualShpFrame(renderable) }) };
      }) };
  }
  dispose(): void {
    if (this.disposed) return;
    this.worldScene.dispose(); this.batch?.dispose(); this.manager.dispose(); this.world.dispose();
    this.renderer.dispose(); this.resources.dispose(); this.disposed = true;
  }
}
