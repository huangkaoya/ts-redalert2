import type { AggregatedShp } from '../../../engine/renderable/builder/ShpAggregator';
import type { ShpRenderSource } from '../../../data/ShpFrameSource';
import { CompositeDisposable } from '../../../util/disposable/CompositeDisposable';
import { WorldScene } from '../../../engine/renderable/WorldScene';
import { WorldViewportHelper } from '../../../engine/util/WorldViewportHelper';
import { MapTileIntersectHelper } from '../../../engine/util/MapTileIntersectHelper';
import { WorldSound } from '../../../engine/sound/WorldSound';
import { Engine } from '../../../engine/Engine';
import { MapPanningHelper, type MapPanningMap } from '../../../engine/util/MapPanningHelper';
import { IsoCoords } from '../../../engine/IsoCoords';
import { ImageFinder } from '../../../engine/ImageFinder';
import { MapRenderable } from '../../../engine/renderable/entity/map/MapRenderable';
import { RenderableFactory } from '../../../engine/renderable/entity/RenderableFactory';
import { RenderableManager } from '../../../engine/RenderableManager';
import { Renderer } from '../../../engine/gfx/Renderer';
import { ChronoFxHandler } from '../../../engine/renderable/fx/handler/ChronoFxHandler';
import { Lighting, type MapLightingSource } from '../../../engine/Lighting';
import { LightingDirector } from '../../../engine/gfx/lighting/LightingDirector';
import type { RocketTakeoffEvent } from '../../../game/event/RocketTakeoffEvent';
import { WarheadDetonateFxHandler } from '../../../engine/renderable/fx/handler/WarheadDetonateFxHandler';
import { CombatImpactLights } from '../../../engine/renderable/fx/CombatImpactLights';
import type { CombatImpactLightEvent } from '../../../game/event/CombatImpactLightEvent';
import { GasParticleFxHandler, type GasParticleFxEvents } from '../../../engine/renderable/fx/handler/GasParticleFxHandler';
import { DiskLaserFx } from '../../../engine/renderable/fx/DiskLaserFx';
import { MagneticWaveFx } from '../../../engine/renderable/fx/MagneticWaveFx';
import { EventType } from '../../../game/event/EventType';
import type { WeaponFireEventPayload, WeaponFirePosition } from '../../../game/event/WeaponFireEvent';
import { GameSpeed } from '../../../game/GameSpeed';
import { ShroudType } from '../../../game/map/MapShroud';
import { SuperWeaponFxHandler } from '../../../engine/renderable/fx/handler/SuperWeaponFxHandler';
import { PsychicDominatorRipple } from '../../../engine/gfx/PsychicDominatorRipple';
import { ChronoScreenEffect, type ChronoScreenFrame } from '../../../engine/gfx/ChronoScreenEffect';
import { CrateFxHandler } from '../../../engine/renderable/fx/handler/CrateFxHandler';
import { BeaconFxHandler } from '../../../engine/renderable/fx/handler/BeaconFxHandler';
import { VxlBuilderFactory } from '../../../engine/renderable/builder/VxlBuilderFactory';
import { TriggerActionFxHandler } from '../../../engine/renderable/fx/handler/TriggerActionFxHandler';
import { BoxedVar } from '../../../util/BoxedVar';
import { ParasiteSparkFxHandler } from '../../../engine/renderable/fx/handler/ParasiteSparkFxHandler';
import { MindControlOverloadFxHandler } from '../../../engine/renderable/fx/handler/MindControlOverloadFxHandler';
import { isDesktopShell } from '../../../util/userAgent';
import { isUltraLowResourceMode } from '../../../util/UltraLowResourceMode';
import type { GeneralOptions } from '../options/GeneralOptions';
import type { EngineTheater } from '../../../engine/EngineTypes';
import type { ImageFinderTheater } from '../../../engine/ImageFinder';
import type { MapLayerTile } from '../../../engine/renderable/entity/map/MapLayerTypes';
import type { MapRenderableGame } from '../../../engine/renderable/entity/map/MapRenderableTypes';
import type { RenderableViewportGameObject } from '../../../engine/RenderableManagerTypes';
import type { ViewportRenderablePolicy, ViewportResourceLease } from '../../../engine/ViewportEntityResidency';
import { isEntityInViewport } from '../../../engine/ViewportEntityVisibility';
import type { MapTileResourceProvider } from '../../../engine/renderable/entity/map/MapTileLayerTypes';

import type { ShpFrameSource, ShpSourceUsage } from '../../../data/ShpFrameSource';
import type { ImageLookup } from '../../../engine/ImageFinder';

export type WorldViewViewportResources = Pick<ViewportRenderablePolicy<RenderableViewportGameObject>, 'prepareResource' | 'onError'> & MapTileResourceProvider & {
  readonly shpFrameSources: ImageLookup<ShpFrameSource>;
  prepareAnimation(name: string, signal?: AbortSignal, usage?: ShpSourceUsage): Promise<ViewportResourceLease>;
  onAnimationError(error: unknown, name: string): void;
};

type WorldSceneInstance = InstanceType<typeof WorldScene>;
type WorldSoundInstance = InstanceType<typeof WorldSound>;
type RenderableManagerInstance = InstanceType<typeof RenderableManager>;
type SuperWeaponFxHandlerInstance = InstanceType<typeof SuperWeaponFxHandler>;
type BeaconFxHandlerInstance = InstanceType<typeof BeaconFxHandler>;
type WorldViewShroud = NonNullable<ConstructorParameters<typeof MapRenderable>[1]> & ConstructorParameters<typeof WorldSound>[2];
type WorldViewMapRadiation = ConstructorParameters<typeof MapRenderable>[2];
/** Loader returns EngineTheater; MapRenderable needs the richer theater surface at runtime. */
type WorldViewTheater =
  | EngineTheater
  | (ConstructorParameters<typeof MapRenderable>[4] & ImageFinderTheater);
type MapRenderableTheater = ConstructorParameters<typeof MapRenderable>[4];
type WorldViewRules = ConstructorParameters<typeof MapRenderable>[5];
type WorldViewArt = ConstructorParameters<typeof MapRenderable>[6];
type WorldViewWorld = ConstructorParameters<typeof RenderableManager>[0] & ConstructorParameters<typeof WorldSound>[5];
type WorldViewPlayer = {
  color: unknown;
  isObserver: boolean;
  startLocation: number;
};

type BeamFireEvent = WeaponFireEventPayload<{
  rules: { diskLaser: boolean; isMagBeam: boolean; laserDuration: number; laserInnerColor: number[]; laserOuterColor: number[] };
  warhead: { rules: { isLocomotor?: boolean } };
}, {
  tile: { rx: number; ry: number };
  tileElevation: number;
  locomotorLiftTrait?: { getTarget(): { position: { worldPosition: WeaponFirePosition } } | undefined };
}>;

/**
 * Unique ctor bridge for WorldView FX wiring (same pattern as RenderableFactory.constructRenderable).
 */
function constructWorldView<T>(
  Ctor: new (...args: any[]) => T,
  ...args: any[]
): T {
  return new Ctor(...args);
}

type WorldViewMap = MapRenderableGame
  & MapPanningMap
  & ConstructorParameters<typeof MapTileIntersectHelper>[0]
  & ConstructorParameters<typeof SuperWeaponFxHandler>[0]['map']
  & ConstructorParameters<typeof BeaconFxHandler>[0]['map']
  & {
  mapBounds: {
    getFullSize(): { width: number; height: number };
    getLocalSize(): { x: number; y: number; width: number; height: number };
    onLocalResize: {
      subscribe(listener: () => void): void;
      unsubscribe(listener: () => void): void;
    };
  };
  getWaypoint(waypoint: number): { rx: number; ry: number } | undefined;
  homeCell?: number;
  startingLocations: Array<{ x: number; y: number }>;
};

interface RocketFxAircraft {
  name: string;
  position: { worldPosition: ThreeVector3Like };
  rules: { missileSpawn: boolean };
}

type WorldViewGame = {
  currentTick: number;
  scenarioTeamRuntime?: { getChronoScreenFrame(): ChronoScreenFrame | undefined };
  alliances: ConstructorParameters<typeof BeaconFxHandler>[0]['alliances'];
  art: WorldViewArt;
  events: ConstructorParameters<typeof ChronoFxHandler>[0]['events']
    & ConstructorParameters<typeof WarheadDetonateFxHandler>[0]['events']
    & GasParticleFxEvents
    & {
      subscribe(type: EventType.CombatImpactLight, listener: (event: CombatImpactLightEvent) => void): () => void;
      subscribe(type: EventType.WeaponFire, listener: (event: BeamFireEvent) => void): () => void;
      subscribe(type: EventType.RocketTakeoff, listener: (event: RocketTakeoffEvent) => void): () => void;
      subscribe(type: EventType.ObjectLiftOff, listener: (event: { gameObject: RocketFxAircraft }) => void): () => void;
    }
    & ConstructorParameters<typeof SuperWeaponFxHandler>[0]['events']
    & ConstructorParameters<typeof CrateFxHandler>[0]['events']
    & ConstructorParameters<typeof BeaconFxHandler>[0]['events']
    & ConstructorParameters<typeof TriggerActionFxHandler>[0]['events']
    & ConstructorParameters<typeof ParasiteSparkFxHandler>[0]['events']
    & ConstructorParameters<typeof MindControlOverloadFxHandler>[0]['events'];
  gameOpts?: { campaignId?: string; gameSpeed?: number };
  getCombatants(): WorldViewPlayer[];
  getUnitSelection(): unknown;
  getWorld(): WorldViewWorld;
  map: WorldViewMap;
  mapLightingTrait: MapLightingSource;
  mapRadiationTrait: WorldViewMapRadiation;
  mapShroudTrait: {
    getPlayerShroud(player: WorldViewPlayer): WorldViewShroud;
  };
  rules: WorldViewRules
    & { audioVisual: { magnaBeamColor: readonly number[] }; general: { cMisl?: { type?: string } } }
    & ConstructorParameters<typeof ChronoFxHandler>[0]['rules']
    & ConstructorParameters<typeof WarheadDetonateFxHandler>[0]['rules']
    & ConstructorParameters<typeof SuperWeaponFxHandler>[0]['rules'];
  speed: ConstructorParameters<typeof LightingDirector>[2]
    & ConstructorParameters<typeof ParasiteSparkFxHandler>[0]['speed'];
};

interface WorldViewHudGutterSize {
  height?: number;
  leftWidth?: number;
  rightWidth?: number;
  width?: number;
}

interface WorldViewRuntimeVars {
  debugText: BoxedVar<boolean>;
  debugWireframes: BoxedVar<boolean>;
  freeCamera: BoxedVar<boolean>;
  persistentHoverTags: BoxedVar<boolean>;
}

interface WorldViewMinimap {
  forceRerender(): void;
  initWorld(worldScene: WorldSceneInstance): void;
}

interface WorldViewInitResult {
  beaconFxHandler: BeaconFxHandlerInstance;
  renderableManager: RenderableManagerInstance;
  superWeaponFxHandler: SuperWeaponFxHandlerInstance;
  worldScene: WorldSceneInstance;
  worldSound: WorldSoundInstance;
}

let __export_WorldView: typeof i;
class i {
  hudGutterSize: WorldViewHudGutterSize;
  readonly game: WorldViewGame;
  readonly sound: ConstructorParameters<typeof WorldSound>[0];
  readonly renderer: InstanceType<typeof Renderer>;
  readonly runtimeVars: WorldViewRuntimeVars;
  readonly minimap: WorldViewMinimap;
  readonly strings: StringLookup;
  readonly generalOptions: InstanceType<typeof GeneralOptions>;
  readonly vxlGeometryPool: unknown;
  readonly buildingImageDataCache: Map<string, AggregatedShp<ShpRenderSource>>;
  readonly aprilFools: boolean;
  readonly disposables: CompositeDisposable;
  readonly localPlayer: BoxedVar<WorldViewPlayer | undefined>;
  private latestViewport: ScreenRect | undefined;
  mapRenderable: MapRenderable | undefined;
  worldScene: WorldSceneInstance | undefined;
  worldSound: WorldSoundInstance | undefined;
  private viewportResources: WorldViewViewportResources | undefined;

  constructor(
    hudGutterSize: WorldViewHudGutterSize,
    game: WorldViewGame,
    sound: ConstructorParameters<typeof WorldSound>[0],
    renderer: InstanceType<typeof Renderer>,
    runtimeVars: WorldViewRuntimeVars,
    minimap: WorldViewMinimap,
    strings: StringLookup,
    generalOptions: InstanceType<typeof GeneralOptions>,
    vxlGeometryPool: unknown,
    buildingImageDataCache: Map<string, AggregatedShp<ShpRenderSource>>,
    aprilFools = !1,
    viewportResources?: WorldViewViewportResources,
  ) {
    ((this.hudGutterSize = { ...hudGutterSize }),
      (this.game = game),
      (this.sound = sound),
      (this.renderer = renderer),
      (this.runtimeVars = runtimeVars),
      (this.minimap = minimap),
      (this.strings = strings),
      (this.generalOptions = generalOptions),
      (this.vxlGeometryPool = vxlGeometryPool),
      (this.buildingImageDataCache = buildingImageDataCache),
      (this.aprilFools = aprilFools),
      (this.viewportResources = viewportResources),
      (this.disposables = new CompositeDisposable()),
      (this.localPlayer = new BoxedVar<WorldViewPlayer | undefined>(undefined)));
  }

  setViewportResourcePolicy(resources: WorldViewViewportResources): void {
    if (this.worldScene) throw new Error('Viewport resources must be configured before initializing the world view');
    this.viewportResources = resources;
  }

  init(localPlayer: WorldViewPlayer | undefined, viewport: ScreenRect, theater: WorldViewTheater): WorldViewInitResult {
    this.latestViewport = { ...viewport };
    ((this.localPlayer.value = localPlayer), this.disposables.add(() => (this.localPlayer.value = void 0)));
    const game = this.game,
      map = game.map;
    const mapScreenBounds = this.computeMapScreenBounds(map.mapBounds.getLocalSize()),
      worldViewport = this.computeWorldViewport(viewport, mapScreenBounds),
      worldScene = this.initWorldView(localPlayer, worldViewport, game, map);
    ((this.worldScene = worldScene), this.disposables.add(() => (this.worldScene = void 0)));
    const handleZoomChange = () => {
      if (this.latestViewport) this.handleMapBoundsOrViewportChange(this.latestViewport);
    };
    worldScene.cameraZoom?.onChange?.subscribe?.(handleZoomChange);
    this.disposables.add(() => worldScene.cameraZoom?.onChange?.unsubscribe?.(handleZoomChange));
    const worldViewportHelper = new WorldViewportHelper(worldScene),
      mapTileIntersectHelper = new MapTileIntersectHelper(map, worldScene),
      world = game.getWorld(),
      shroud = localPlayer ? game.mapShroudTrait.getPlayerShroud(localPlayer) : undefined,
      worldSound = new WorldSound(this.sound, localPlayer, shroud, worldViewportHelper, mapTileIntersectHelper, world, worldScene, this.renderer);
    (worldSound.init(), (this.worldSound = worldSound), this.disposables.add(worldSound, () => (this.worldSound = void 0)));
    const lighting = new Lighting(game.mapLightingTrait);
    (this.disposables.add(lighting), worldScene.applyLighting(lighting));
    const lightingDirector = new LightingDirector(lighting, this.renderer, game.speed);
    (lightingDirector.init(), this.disposables.add(lightingDirector));
    const combatLights = new CombatImpactLights(() => game.currentTick);
    worldScene.add(combatLights);
    this.disposables.add(
      game.events.subscribe(EventType.CombatImpactLight, event => combatLights.add(event)),
      () => worldScene.remove(combatLights),
      combatLights,
    );
    const unitSelection = game.getUnitSelection();
    const { renderableManager, mapRenderable, superWeaponFxHandler, beaconFxHandler } = this.initRenderables(
      game,
      this.localPlayer,
      worldScene,
      theater,
      unitSelection,
      worldSound,
      lighting,
      lightingDirector,
      worldViewportHelper,
    );
    ((this.mapRenderable = mapRenderable), this.disposables.add(() => (this.mapRenderable = void 0)));
    const handleLightingChange = (tiles: unknown) => {
      (worldScene.applyLighting(lighting), renderableManager.updateLighting(), mapRenderable.updateLighting(tiles as Iterable<MapLayerTile> | undefined));
    };
    (lighting.onChange.subscribe(handleLightingChange), this.disposables.add(() => lighting.onChange.unsubscribe(handleLightingChange)), this.minimap.initWorld(worldScene));
    const handleMapBoundsOrViewportChange = () => {
      if (this.latestViewport) this.handleMapBoundsOrViewportChange(this.latestViewport);
      this.minimap.forceRerender();
    };
    return (
      map.mapBounds.onLocalResize.subscribe(handleMapBoundsOrViewportChange),
      this.disposables.add(() => map.mapBounds.onLocalResize.unsubscribe(handleMapBoundsOrViewportChange)),
      {
        worldScene,
        worldSound,
        renderableManager,
        superWeaponFxHandler,
        beaconFxHandler,
      }
    );
  }

  changeLocalPlayer(player: WorldViewPlayer | undefined): void {
    const shroud = (this.localPlayer.value = player) ? this.game.mapShroudTrait.getPlayerShroud(player) : undefined;
    (this.worldSound?.changeLocalPlayer(player, shroud), this.mapRenderable?.setShroud(shroud));
  }

  handleViewportChange(viewport: ScreenRect): void {
    this.handleLayoutChange(viewport, this.hudGutterSize);
  }

  setPortraitSampling(enabled: boolean): void {
    if (!this.mapRenderable) throw new Error('World view must be initialized before setting portrait sampling');
    this.mapRenderable.setPortraitSampling(enabled);
  }

  handleLayoutChange(viewport: ScreenRect, hudGutterSize: WorldViewHudGutterSize): void {
    this.hudGutterSize = { ...hudGutterSize };
    this.latestViewport = { ...viewport };
    this.handleMapBoundsOrViewportChange(this.latestViewport);
  }

  handleMapBoundsOrViewportChange(viewport: ScreenRect): void {
    if (this.worldScene) {
      const mapScreenBounds = this.computeMapScreenBounds(this.game.map.mapBounds.getLocalSize()),
        worldViewport = this.computeWorldViewport(viewport, mapScreenBounds);
      (this.worldScene.updateViewport(worldViewport), this.updatePanLimits(this.game.map, this.worldScene.cameraPan, worldViewport));
    }
  }

  initWorldView(
    localPlayer: WorldViewPlayer | undefined,
    viewport: ScreenRect,
    game: WorldViewGame,
    map: WorldViewMap,
  ): WorldSceneInstance {
    const worldScene = WorldScene.factory(viewport, this.runtimeVars.freeCamera, this.generalOptions.graphics.shadows, this.generalOptions.memoryCompression.value);
    this.worldScene = worldScene;
    (this.disposables.add(worldScene), this.updatePanLimits(map, worldScene.cameraPan, viewport));
    const startingLocation = (!localPlayer || localPlayer.isObserver ? game.getCombatants()[0] : localPlayer).startLocation;
    const campaignHome = game.gameOpts?.campaignId && map.homeCell !== undefined
      ? map.getWaypoint(map.homeCell)
      : undefined;
    const startingCoordinates = campaignHome
      ? { x: campaignHome.rx, y: campaignHome.ry }
      : map.startingLocations[startingLocation];
    const mapPanningHelper = new MapPanningHelper(map);
    worldScene.cameraPan.setPan(mapPanningHelper.computeCameraPanFromTile(startingCoordinates.x, startingCoordinates.y));
    const fullSize = map.mapBounds.getFullSize(),
      lightFocusPoint = IsoCoords.screenTileToWorld(fullSize.width / 2, fullSize.height / 2);
    return (worldScene.setLightFocusPoint(lightFocusPoint.x, lightFocusPoint.y), worldScene);
  }

  initRenderables(
    game: WorldViewGame,
    localPlayer: BoxedVar<WorldViewPlayer | undefined>,
    worldScene: WorldSceneInstance,
    theater: WorldViewTheater,
    unitSelection: unknown,
    worldSound: WorldSoundInstance,
    lighting: InstanceType<typeof Lighting>,
    lightingDirector: InstanceType<typeof LightingDirector>,
    viewportProjector: InstanceType<typeof WorldViewportHelper>,
  ): Omit<WorldViewInitResult, 'worldScene' | 'worldSound'> & { mapRenderable: MapRenderable } {
    const images = Engine.getImages(),
      voxels = Engine.getVoxels(),
      voxelAnims = Engine.getVoxelAnims(),
      imageFinder = new ImageFinder(images, theater),
      palettes = Engine.getPalettes(),
      shroud = localPlayer.value ? game.mapShroudTrait.getPlayerShroud(localPlayer.value) : undefined,
      mapRenderable = new MapRenderable(
        game.map,
        shroud,
        game.mapRadiationTrait,
        lighting,
        theater as MapRenderableTheater,
        game.rules,
        game.art,
        imageFinder,
        worldScene.camera,
        this.runtimeVars.debugWireframes,
        game.speed,
        worldSound,
        !0,
        this.generalOptions.memoryCompression.value,
        this.generalOptions.memoryCompression.value ? this.viewportResources : undefined,
      );
    (worldScene.add(mapRenderable), this.disposables.add(mapRenderable));
    if (this.generalOptions.memoryCompression.value) {
      // WorldScene updates the camera after its children, then emits this
      // event before rendering. Refresh residency here to avoid stale views.
      let previousCameraMatrices: number[] | undefined;
      const refreshViewport = () => {
        const { matrixWorld, projectionMatrix } = worldScene.camera;
        const previous = previousCameraMatrices;
        const worldLength = matrixWorld.elements.length;
        const projectionLength = projectionMatrix.elements.length;
        let changed = !previous || previous.length !== worldLength + projectionLength;
        if (previous && !changed) {
          for (let index = 0; index < worldLength; index++) {
            if (matrixWorld.elements[index] !== previous[index]) { changed = true; break; }
          }
          for (let index = 0; !changed && index < projectionLength; index++) {
            if (projectionMatrix.elements[index] !== previous[worldLength + index]) { changed = true; break; }
          }
        }
        if (changed) {
          // Three r94 render lists retain old render-item tails and resources
          // from earlier scene IDs, even after their GPU objects are disposed.
          this.renderer.flush();
          previousCameraMatrices = Array.from(matrixWorld.elements).concat(Array.from(projectionMatrix.elements));
        }
        mapRenderable.refreshViewport(worldScene.camera);
      };
      worldScene.onCameraUpdate.subscribe(refreshViewport);
      this.disposables.add(() => worldScene.onCameraUpdate.unsubscribe(refreshViewport));
    }
    let U = isUltraLowResourceMode(this.generalOptions);
    U && console.info('[resources] Ultra low resource mode enabled: battlefield renderables use lightweight in-memory proxies.');
    let useMeshInstancing = this.renderer.supportsInstancing();
    useMeshInstancing &&
      isDesktopShell() &&
      (console.info('[vxl] disabling mesh batching for desktop shell'), (useMeshInstancing = !1));
    const renderableFactory = constructWorldView(
      RenderableFactory,
      localPlayer,
      unitSelection,
      game.alliances,
      game.rules,
      game.art,
      mapRenderable,
      imageFinder,
      palettes,
      voxels,
      voxelAnims,
      theater,
      worldScene.camera,
      lighting,
      lightingDirector,
      this.runtimeVars.debugWireframes,
      this.runtimeVars.debugText,
      game.speed,
      worldSound,
      this.strings,
      this.generalOptions.flyerHelper,
      this.generalOptions.hiddenObjects,
      new VxlBuilderFactory(this.vxlGeometryPool, useMeshInstancing, worldScene.camera),
      this.buildingImageDataCache,
      !0,
      useMeshInstancing,
      this.aprilFools,
      this.runtimeVars.persistentHoverTags,
      U,
    );
    renderableFactory.getCurrentTick = () => game.currentTick;
    renderableFactory.gameSpeedPreset = game.gameOpts?.gameSpeed ?? renderableFactory.gameSpeedPreset;
    if (worldScene.shpFrameResidency) renderableFactory.setWorldShpFrameResidency(worldScene.shpFrameResidency);
    const isPositionVisible = (position: WeaponFirePosition): boolean => {
      const point = viewportProjector.projectWorldToCanvas(position);
      const viewport = worldScene.viewport;
      const margin = 128 * worldScene.cameraZoom.getZoom();
      return point.x >= viewport.x - margin && point.x <= viewport.x + viewport.width + margin
        && point.y >= viewport.y - margin && point.y <= viewport.y + viewport.height + margin;
    };
    let viewportPolicy: ViewportRenderablePolicy<RenderableViewportGameObject> | undefined;
    if (this.generalOptions.memoryCompression.value) {
      const resources = this.viewportResources;
      if (!resources) throw new Error('Memory compression requires a viewport resource provider');
      if (!worldScene.shpFrameResidency) throw new Error('Memory compression requires world SHP frame residency');
      worldScene.shpFrameResidency.setImageFinder(new ImageFinder(resources.shpFrameSources, theater));
      renderableFactory.setAnimationResourceProvider({
        prepareAnimation: (name, signal, usage) => resources.prepareAnimation(name, signal, usage),
        onAnimationError: (error, name) => resources.onAnimationError(error, name),
        isVisible: isPositionVisible,
      });
      viewportPolicy = {
        getResourceRevision: object => {
          const disguise = object.disguiseTrait?.getDisguise();
          return `${object.art.imageName},${Number(object.art.useTheaterExtension)},${disguise?.rules.name ?? ''},${disguise?.rules.type ?? ''}`;
        },
        getViewRevision: () => {
          const pan = worldScene.cameraPan.getPan();
          const viewport = worldScene.viewport;
          return `${pan.x},${pan.y},${worldScene.cameraZoom.getZoom()},${viewport.x},${viewport.y},${viewport.width},${viewport.height}`;
        },
        isVisible: (object, resident) => isEntityInViewport(object, resident, worldScene, viewportProjector),
        prepareResource: (object, signal) => resources.prepareResource(object, signal),
        onError: (error, object) => resources.onError(error, object),
      };
    }
    const renderableManager = new RenderableManager(
      game.getWorld(),
      worldScene,
      worldScene.camera,
      renderableFactory,
      viewportPolicy,
    );
    (renderableManager.init(), this.disposables.add(renderableManager));
    this.disposables.add(game.events.subscribe(EventType.WeaponFire, ({ weapon, gameObject, muzzlePosition, beamTarget, occupantAnim }) => {
      if (!muzzlePosition || (!beamTarget && !occupantAnim) ||
          (!isPositionVisible(muzzlePosition) && (!beamTarget || !isPositionVisible(beamTarget.position)))) return;
      const { tile, tileElevation } = gameObject;
      const currentPlayer = localPlayer.value;
      if (currentPlayer && !currentPlayer.isObserver &&
          game.mapShroudTrait.getPlayerShroud(currentPlayer)?.getShroudTypeByTileCoords(tile.rx, tile.ry, tileElevation) === ShroudType.Unexplored) return;
      if (occupantAnim) {
        renderableManager.createTransientAnim(occupantAnim, anim => {
          anim.setPosition(muzzlePosition);
          anim.zAdjust = -200;
        });
      }
      if (!beamTarget) return;
      // The invisible projectile can expire before compressed viewport hydration.
      const msPerTick = 1000 / (GameSpeed.BASE_TICKS_PER_SECOND * game.speed.value);
      if (weapon.rules.diskLaser) {
        const { laserDuration, laserInnerColor, laserOuterColor } = weapon.rules;
        renderableManager.addEffect(new DiskLaserFx(
          muzzlePosition, beamTarget.position, laserInnerColor, laserOuterColor, Math.max(1, laserDuration) * msPerTick,
        ));
      } else if (weapon.rules.isMagBeam) {
        const followLift = weapon.warhead.rules.isLocomotor ? () => {
          const lifted = gameObject.locomotorLiftTrait?.getTarget();
          return lifted && lifted === beamTarget.object ? lifted.position.worldPosition : undefined;
        } : undefined;
        renderableManager.addEffect(new MagneticWaveFx(
          muzzlePosition, beamTarget.position, game.rules.audioVisual.magnaBeamColor, 20 * msPerTick, followLift,
        ));
      }
    }));
    const chronoFxHandler = new ChronoFxHandler(game, renderableManager);
    (chronoFxHandler.init(), this.disposables.add(chronoFxHandler));
    const warheadDetonateFxHandler = new WarheadDetonateFxHandler(game, renderableManager);
    (warheadDetonateFxHandler.init(), this.disposables.add(warheadDetonateFxHandler));
    const playRocketTakeoff = (position: ThreeVector3Like) =>
      renderableManager.createTransientAnim('V3TAKOFF', anim => anim.setPosition(position), true);
    this.disposables.add(game.events.subscribe(EventType.RocketTakeoff, event => playRocketTakeoff(event.position)));
    this.disposables.add(game.events.subscribe(EventType.ObjectLiftOff, ({ gameObject }) => {
      if (gameObject.rules.missileSpawn && gameObject.name !== game.rules.general.cMisl?.type)
        playRocketTakeoff(gameObject.position.worldPosition);
    }));
    const gasParticleFxHandler = new GasParticleFxHandler(game.events, renderableManager);
    gasParticleFxHandler.init();
    this.disposables.add(gasParticleFxHandler);
    const dominatorRipple = new PsychicDominatorRipple(
      () => game.currentTick,
      () => worldScene.cameraZoom.getZoom(),
      (position) => viewportProjector.projectWorldToCanvas(position),
    );
    const chronoScreen = game.scenarioTeamRuntime ? new ChronoScreenEffect() : undefined;
    worldScene.afterRender = (renderer, pixelRatio) => {
      dominatorRipple.render(renderer, worldScene.viewport, pixelRatio);
      chronoScreen?.render(renderer, worldScene.viewport, pixelRatio, game.scenarioTeamRuntime?.getChronoScreenFrame());
    };
    this.disposables.add(() => {
      worldScene.afterRender = undefined;
      dominatorRipple.dispose();
      chronoScreen?.dispose();
    });
    const superWeaponFxHandler = new SuperWeaponFxHandler(game, renderableManager, lightingDirector, (position) => dominatorRipple.start(position));
    (superWeaponFxHandler.init(), this.disposables.add(superWeaponFxHandler));
    const crateFxHandler = new CrateFxHandler(game, renderableManager);
    (crateFxHandler.init(), this.disposables.add(crateFxHandler));
    const beaconFxHandler = new BeaconFxHandler(game, localPlayer, renderableManager, this.renderer, worldSound);
    (beaconFxHandler.init(), this.disposables.add(beaconFxHandler));
    const parasiteSparkFxHandler = constructWorldView(ParasiteSparkFxHandler, game, renderableManager);
    (parasiteSparkFxHandler.init(), this.disposables.add(parasiteSparkFxHandler));
    const mindControlOverloadFxHandler = new MindControlOverloadFxHandler(game, renderableManager);
    (mindControlOverloadFxHandler.init(), this.disposables.add(mindControlOverloadFxHandler));
    const triggerActionFxHandler = new TriggerActionFxHandler(game, renderableManager);
    return (
      triggerActionFxHandler.init(),
      this.disposables.add(triggerActionFxHandler),
      {
        renderableManager,
        mapRenderable,
        superWeaponFxHandler,
        beaconFxHandler,
      }
    );
  }

  computeWorldViewport(viewport: ScreenRect, mapScreenBounds: ScreenRect): ScreenRect {
    const leftWidth = Math.max(0, this.hudGutterSize.leftWidth ?? 0),
      rightWidth = Math.max(0, this.hudGutterSize.rightWidth ?? this.hudGutterSize.width ?? 0),
      height = Math.max(0, this.hudGutterSize.height ?? 0);
    return {
      x: viewport.x + leftWidth,
      y: viewport.y,
      width: Math.max(1, Math.min(mapScreenBounds.width, viewport.width - leftWidth - rightWidth)),
      height: Math.max(1, Math.min(mapScreenBounds.height, viewport.height - height)),
    };
  }

  updatePanLimits(map: WorldViewMap, cameraPan: WorldSceneInstance['cameraPan'], viewport: ScreenRect): void {
    const mapPanningHelper = new MapPanningHelper(map),
      mapScreenBounds = this.computeMapScreenBounds(map.mapBounds.getLocalSize());
    cameraPan.setPanLimits(
      mapPanningHelper.computeCameraPanLimits(viewport, mapScreenBounds, this.worldScene?.cameraZoom?.getZoom() ?? 1),
    );
  }

  computeMapScreenBounds(size: { x: number; y: number; width: number; height: number }): ScreenRect {
    const topLeft = IsoCoords.screenTileToScreen(size.x, size.y),
      bottomRight = IsoCoords.screenTileToScreen(size.x + size.width, size.y + size.height - 1);
    return {
      x: topLeft.x,
      y: topLeft.y,
      width: bottomRight.x - topLeft.x,
      height: bottomRight.y - topLeft.y,
    };
  }

  dispose(): void {
    (this.worldScene && this.renderer.removeScene(this.worldScene), this.disposables.dispose());
    if (this.generalOptions.memoryCompression.value) this.renderer.flush();
  }
}
__export_WorldView = i;
export { __export_WorldView as WorldView };
