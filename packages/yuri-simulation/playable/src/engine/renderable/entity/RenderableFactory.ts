import { Building } from './Building';
import { Vehicle } from './Vehicle';
import { Terrain } from './Terrain';
import { Overlay } from './Overlay';
import { Smudge } from './Smudge';
import { AnimationType } from './building/AnimationType';
import { BuildStatus } from '../../../game/gameobject/BuildStatus';
import { Infantry } from './Infantry';
import { PipOverlay } from './PipOverlay';
import { computeRepairWrenchFrame } from './PipOverlayModel';
import { Aircraft } from './Aircraft';
import { TransientAnim } from './TransientAnim';
import { Projectile } from './Projectile';
import * as T from '../../type/ObjectType';
import { HarvesterPlugin } from './plugin/HarvesterPlugin';
import { Anim } from './Anim';
import { MoveSoundFxPlugin } from './plugin/MoveSoundFxPlugin';
import { VehicleDisguisePlugin } from './plugin/VehicleDisguisePlugin';
import { ChronoSparkleFxPlugin } from './plugin/ChronoSparkleFxPlugin';
import { TntFxPlugin } from './plugin/TntFxPlugin';
import { MindControlLinkPlugin } from './plugin/MindControlLinkPlugin';
import { MindControlRingPlugin } from './plugin/MindControlRingPlugin';
import { AirstrikeDesignatorPlugin } from './plugin/AirstrikeDesignatorPlugin';
import { InfantryDisguisePlugin } from './plugin/InfantryDisguisePlugin';
import { PsychicDetectPlugin } from './building/PsychicDetectPlugin';
import { TrailerSmokePlugin } from './plugin/TrailerSmokePlugin';
import { DamageSmokePlugin } from './plugin/DamageSmokePlugin';
import { DrainFxPlugin } from './plugin/DrainFxPlugin';
import * as R from '../../../game/type/LocomotorType';
import { ShipWakeTrailPlugin } from './plugin/ShipWakeTrailPlugin';
import { ObjectCloakPlugin } from './plugin/ObjectCloakPlugin';
import { Debris } from './Debris';
import { ShpAggregator, WorldShpAggregator } from '../builder/ShpAggregator';
import * as N from '../../../game/type/MovementZone';
import { ForcedDisguisePlugin } from './plugin/ForcedDisguisePlugin';
import { LightweightRenderable } from './LightweightRenderable';
import type {
  RenderableEntityConstructor,
  RenderableEntityPlugin,
  RenderableFactoryArt,
  RenderableFactoryGameObject,
  RenderableFactoryLightweight,
  RenderableFactoryMapRenderable,
  RenderableFactoryPalette,
  RenderableFactoryPaletteRegistry,
  RenderableFactoryProduct,
  RenderableFactoryRules,
  RenderableFactoryTheater,
  RenderableFactoryUnitSelection,
  RenderablePluginHost,
} from './RenderableFactoryTypes';
import type { PipOverlayRenderable } from './PipOverlayTypes';
import type { AnimationResourceProvider, AnimResourcePreparation } from './AnimTypes';
import type { WorldShpFrameResidency } from '../builder/WorldShpFrameResidency';

/**
 * Invoke a concrete entity/plugin constructor with factory-supplied args.
 * Unique bridge replacing the former per-class FactoryConstructor cast row.
 * Uses `any[]` (not never) so call sites need no cast — same pattern as F4 GUI helpers.
 */
function constructRenderable<T>(Ctor: new (...args: any[]) => T, ...args: any[]): T {
  return new Ctor(...args);
}

// Registry check: concrete hosts satisfy RenderableEntityConstructor (not used for `new`).
const _entityConstructors = {
  Building,
  Vehicle,
  Infantry,
  Aircraft,
  Projectile,
  Debris,
  LightweightRenderable,
} satisfies Record<string, RenderableEntityConstructor>;
void _entityConstructors;

/** Lightweight facade — static factories match RenderableFactoryLightweight structurally after arg widening. */
const LightweightRenderableFactory = LightweightRenderable as unknown as RenderableFactoryLightweight;

let __export_RenderableFactory: typeof s;
class s {
  declare alliances: unknown;
  declare art: RenderableFactoryArt;
  declare bridgeImageCache: Map<unknown, unknown>;
  declare buildingImageDataCache: unknown;
  declare camera: unknown;
  declare debugText: unknown;
  declare debugWireframes: unknown;
  declare flyerHelperOpt: unknown;
  declare forcedYuriDisguise: boolean;
  declare gameSpeed: unknown;
  declare hiddenObjectsOpt: unknown;
  declare imageFinder: unknown;
  declare lighting: unknown;
  declare lightingDirector: unknown;
  declare localPlayer: unknown;
  declare mapRenderable: RenderableFactoryMapRenderable | undefined;
  declare palettes: RenderableFactoryPaletteRegistry;
  declare persistentHoverTags: { value: boolean } | undefined;
  declare rules: RenderableFactoryRules;
  declare strings: unknown;
  declare theater: RenderableFactoryTheater;
  declare ultraLowResources: boolean;
  declare unitSelection: RenderableFactoryUnitSelection;
  declare useMeshInstancing: boolean;
  declare useSpriteBatching: boolean;
  declare voxelAnims: unknown;
  declare voxels: unknown;
  declare vxlBuilderFactory: unknown;
  declare worldSound: unknown;
  private animationResources: AnimationResourceProvider | undefined;
  private worldShpFrameResidency: WorldShpFrameResidency | undefined;
  getCurrentTick: () => number = () => 0;
  gameSpeedPreset = 4;
  constructor(
    e: unknown,
    t: RenderableFactoryUnitSelection,
    i: unknown,
    r: RenderableFactoryRules,
    s: RenderableFactoryArt,
    a: RenderableFactoryMapRenderable | undefined,
    n: unknown,
    o: RenderableFactoryPaletteRegistry,
    l: unknown,
    c: unknown,
    h: RenderableFactoryTheater,
    u: unknown,
    d: unknown,
    g: unknown,
    p: unknown,
    m: unknown,
    f: unknown,
    y: unknown,
    T: unknown,
    v: unknown,
    b: unknown,
    S: unknown,
    w: unknown,
    E = !1,
    C = !1,
    x = !1,
    U: { value: boolean } | undefined = void 0,
    D = !1,
  ) {
    ((this.localPlayer = e),
      (this.unitSelection = t),
      (this.alliances = i),
      (this.rules = r),
      (this.art = s),
      (this.mapRenderable = a),
      (this.imageFinder = n),
      (this.palettes = o),
      (this.voxels = l),
      (this.voxelAnims = c),
      (this.theater = h),
      (this.camera = u),
      (this.lighting = d),
      (this.lightingDirector = g),
      (this.debugWireframes = p),
      (this.debugText = m),
      (this.gameSpeed = f),
      (this.worldSound = y),
      (this.strings = T),
      (this.flyerHelperOpt = v),
      (this.hiddenObjectsOpt = b),
      (this.vxlBuilderFactory = S),
      (this.buildingImageDataCache = w),
      (this.useSpriteBatching = E),
      (this.useMeshInstancing = C),
      (this.forcedYuriDisguise = x),
      (this.persistentHoverTags = U),
      (this.ultraLowResources = D),
      (this.bridgeImageCache = new Map()));
  }
  setAnimationResourceProvider(resources: AnimationResourceProvider): void {
    this.animationResources = resources;
  }
  setWorldShpFrameResidency(residency: WorldShpFrameResidency): void {
    this.worldShpFrameResidency = residency;
  }
  private prepareAnimation(name: string, viewportCulling: boolean): AnimResourcePreparation | undefined {
    const resources = this.animationResources;
    if (!resources) return undefined;
    return {
      prepare: (signal, usage) => resources.prepareAnimation(name, signal, usage),
      onError: error => resources.onAnimationError(error, name),
      isVisible: viewportCulling ? position => resources.isVisible(position) : undefined,
      worldFrameResidency: this.worldShpFrameResidency,
    };
  }
  createTransientAnim(e: string, t?: object, useNative = false): RenderableFactoryProduct {
    if (this.ultraLowResources && !useNative)
      return LightweightRenderableFactory.forAnim(e, this.palettes.get('palette.pal'), { transient: !0, container: t });
    var i = this.art.getObject(e, T.ObjectType.Animation);
    return constructRenderable(
      TransientAnim,
      e,
      i,
      {
        x: 0,
        y: 0,
      },
      this.imageFinder,
      this.theater,
      this.camera,
      this.debugWireframes,
      this.gameSpeed,
      this.useSpriteBatching,
      t,
      this.worldSound,
      this.prepareAnimation(e, true),
    );
  }
  shouldUseNativeAnim(e: string): boolean {
    return e === this.rules.audioVisual.behind || e === this.rules.audioVisual.flyerHelper;
  }
  createNativeAnim(e: string, viewportCulling = false, palette?: RenderableFactoryPalette): RenderableFactoryProduct {
    var t = this.art.getObject(e, T.ObjectType.Animation);
    return constructRenderable(
      Anim,
      e,
      t,
      {
        x: 0,
        y: 0,
      },
      this.imageFinder,
      this.theater,
      this.camera,
      this.debugWireframes,
      this.gameSpeed,
      this.useSpriteBatching,
      void 0,
      this.worldSound,
      palette,
      this.prepareAnimation(e, viewportCulling),
    );
  }
  createAnim(e: string, viewportCulling = false): RenderableFactoryProduct {
    if (this.ultraLowResources && !this.shouldUseNativeAnim(e)) return LightweightRenderableFactory.forAnim(e, this.palettes.get('palette.pal'));
    return this.createNativeAnim(e, viewportCulling);
  }
  private createStatusIconAnim(name: string): RenderableFactoryProduct {
    // The original Techno DrawExtras draws these SHPs with the MOUSEPAL converter.
    return this.createNativeAnim(name, false, this.palettes.get('mousepal.pal'));
  }
  create(e: RenderableFactoryGameObject): RenderableFactoryProduct {
    let i = this.theater.getPalette(e.art.paletteType, e.art.customPaletteName),
      r: RenderableEntityPlugin[] = [],
      n: unknown,
      o: unknown;
    if (
      ((e.isAircraft() || e.isProjectile() || e.isDebris()) &&
        r.push(constructRenderable(TrailerSmokePlugin, e, this.art, this.theater, this.imageFinder, this.gameSpeed, this.animationResources !== undefined)),
      e.isTechno())
    ) {
      i = i.clone();
      const drainAnimation = this.rules.combatDamage.drainAnimationType;
      if (e.isVehicle() && e.drainPowerTrait && drainAnimation) {
        r.push(new DrainFxPlugin(e, drainAnimation));
      }
      if (e.mindControllableTrait) {
        const ring = e.isBuilding() ? this.rules.combatDamage.controlledAnimationType : undefined;
        const permanent = this.rules.combatDamage.permaControlledAnimationType;
        const temporaryRing = ring && this.art.hasObject(ring, T.ObjectType.Animation) ? ring : undefined;
        const permanentRing = permanent && this.art.hasObject(permanent, T.ObjectType.Animation) ? permanent : undefined;
        if (temporaryRing || permanentRing) r.push(constructRenderable(MindControlRingPlugin, e, temporaryRing, permanentRing));
      }
      if (e.airstrikeTrait) r.push(constructRenderable(AirstrikeDesignatorPlugin, e));
      var s = this.unitSelection.getOrCreateSelectionModel(e),
        a = constructRenderable(
          PipOverlay,
          this.rules.general.paradrop,
          this.rules.audioVisual,
          e,
          this.localPlayer,
          this.alliances,
          s,
          this.imageFinder,
          this.palettes.get('palette.pal'),
          this.camera,
          this.strings,
          this.flyerHelperOpt,
          this.hiddenObjectsOpt,
          this.debugText,
          (name: string) => name === 'WRENCH'
            ? this.createStatusIconAnim(name)
            : this.createAnim(name),
          this.useSpriteBatching,
          this.useMeshInstancing,
          this.persistentHoverTags,
          this.mapRenderable,
          () => computeRepairWrenchFrame(this.getCurrentTick(), this.gameSpeedPreset),
        ) as PipOverlayRenderable;
      (!e.isUnit() ||
        ((n = e.rules.moveSound) && this.worldSound && r.push(constructRenderable(MoveSoundFxPlugin, e, n, this.worldSound))),
        r.push(constructRenderable(ChronoSparkleFxPlugin, e, this.rules.audioVisual.chronoSparkle1)),
        (e.mindControllerTrait || (e.rules.openTopped && e.transportTrait)) &&
          r.push(constructRenderable(MindControlLinkPlugin, e, s, this.alliances, this.localPlayer,
            this.getCurrentTick, (target: RenderableFactoryGameObject) => this.unitSelection.isSelected?.(target) ?? false)));
      let t: RenderableFactoryProduct & RenderablePluginHost;
      if (this.ultraLowResources) {
        ((t = LightweightRenderableFactory.forGameObject(e, i, {
          pipOverlay: a,
          forceShieldColorWord: this.rules.audioVisual.forceShieldColorWord,
          laserTargetColorWord: this.rules.audioVisual.laserTargetColorWord,
          getCurrentTick: this.getCurrentTick,
        })),
          e.isBuilding() &&
            e.psychicDetectorTrait &&
            r.push(constructRenderable(PsychicDetectPlugin, e, e.psychicDetectorTrait, this.localPlayer, this.camera)),
          e.isVehicle() &&
            (e.rules.damageParticleSystems.length &&
              r.push(constructRenderable(DamageSmokePlugin, e, this.art, this.theater, this.imageFinder, this.gameSpeed, this.animationResources !== undefined)),
            (e.rules.locomotor !== R.LocomotorType.Ship && e.rules.locomotor !== R.LocomotorType.Hover) ||
              r.push(constructRenderable(ShipWakeTrailPlugin, e, this.rules, this.art, this.theater, this.imageFinder, this.gameSpeed, this.animationResources !== undefined)),
            e.harvesterTrait && this.mapRenderable && r.push(constructRenderable(HarvesterPlugin, e, e.harvesterTrait))));
      } else if (e.isBuilding()) {
        ((n = this.theater.animPalette),
          (o = this.theater.isoPalette),
          (t = constructRenderable(
            Building,
            e,
            s,
            this.rules,
            this.art,
            this.imageFinder,
            this.theater,
            this.voxels,
            this.voxelAnims,
            i,
            n,
            o,
            this.camera,
            this.lighting,
            this.debugWireframes,
            this.gameSpeed,
            this.vxlBuilderFactory,
            this.useSpriteBatching,
            this.worldShpFrameResidency ? new WorldShpAggregator() : new ShpAggregator(),
            this.buildingImageDataCache,
            a,
            this.worldSound,
            // Preplaced / verify-spawned Ready buildings must not start in
            // BUILDUP (main body hidden, ActiveAnim gated off). Constructed
            // buildings still begin BuildUp and keep the BUILDUP intro.
            e.buildStatus === BuildStatus.Ready
              ? AnimationType.IDLE
              : AnimationType.BUILDUP,
            this.worldShpFrameResidency,
            this.getCurrentTick,
          )),
          e.psychicDetectorTrait &&
            r.push(constructRenderable(PsychicDetectPlugin, e, e.psychicDetectorTrait, this.localPlayer, this.camera)));
      } else if (e.isVehicle())
        ((t = constructRenderable(
          Vehicle,
          e,
          this.rules,
          this.art,
          this.imageFinder,
          this.theater,
          this.voxels,
          this.voxelAnims,
          i,
          this.camera,
          this.lighting,
          this.debugWireframes,
          this.gameSpeed,
          s,
          this.vxlBuilderFactory,
          this.useSpriteBatching,
          a,
          this.worldSound,
        )),
          e.rules.damageParticleSystems.length &&
            r.push(constructRenderable(DamageSmokePlugin, e, this.art, this.theater, this.imageFinder, this.gameSpeed, this.animationResources !== undefined)),
          (e.rules.locomotor !== R.LocomotorType.Ship && e.rules.locomotor !== R.LocomotorType.Hover) ||
            r.push(constructRenderable(ShipWakeTrailPlugin, e, this.rules, this.art, this.theater, this.imageFinder, this.gameSpeed, this.animationResources !== undefined)),
          e.harvesterTrait && this.mapRenderable && r.push(constructRenderable(HarvesterPlugin, e, e.harvesterTrait)),
          e.disguiseTrait &&
            r.push(
              constructRenderable(
                VehicleDisguisePlugin,
                e,
                e.disguiseTrait,
                this.localPlayer,
                this.alliances,
                t,
                this.art,
                this.imageFinder,
                this.theater,
                this.camera,
                this.lighting,
                this.gameSpeed,
                this.useSpriteBatching,
              ),
            ));
      else if (e.isInfantry())
        ((t = constructRenderable(
          Infantry,
          e,
          this.rules,
          this.art,
          this.imageFinder,
          this.theater,
          i,
          this.camera,
          this.lighting,
          this.debugWireframes,
          this.gameSpeed,
          s,
          this.useSpriteBatching,
          this.useMeshInstancing,
          a,
          this.worldSound,
          this.worldShpFrameResidency,
        )),
          this.forcedYuriDisguise &&
          this.rules.audioVisual.benderOfSpoons &&
          e.rules.isHuman &&
          e.rules.movementZone !== N.MovementZone.Fly &&
          this.art.hasObject(this.rules.audioVisual.benderOfSpoons, T.ObjectType.Infantry)
            ? ((o = this.art.getObject(this.rules.audioVisual.benderOfSpoons, T.ObjectType.Infantry)),
              r.push(constructRenderable(ForcedDisguisePlugin, e, o, this.localPlayer, t)))
            : e.disguiseTrait &&
              r.push(
                constructRenderable(
                  InfantryDisguisePlugin,
                  e,
                  e.disguiseTrait,
                  this.localPlayer,
                  this.alliances,
                  t,
                  this.art,
                  this.gameSpeed,
                ),
              ));
      else {
        if (!e.isAircraft()) throw new Error('Unhandled game object type ' + e.type);
        t = constructRenderable(
          Aircraft,
          e,
          this.rules,
          this.voxels,
          this.voxelAnims,
          i,
          this.camera,
          this.lighting,
          this.debugWireframes,
          this.gameSpeed,
          s,
          this.vxlBuilderFactory,
          this.useSpriteBatching,
          a,
        );
      }
      return (
        e.tntChargeTrait &&
          r.push(
            constructRenderable(
              TntFxPlugin,
              e,
              e.tntChargeTrait,
              this.rules.combatDamage.ivanIconFlickerRate,
              t,
              this.imageFinder,
              this.art,
              this.alliances,
              this.localPlayer,
              this.worldSound,
              (name: string) => this.createStatusIconAnim(name),
            ),
          ),
        r.push(constructRenderable(ObjectCloakPlugin, e, this.localPlayer, this.alliances, t)),
        r.forEach((e) => t.registerPlugin(e)),
        t
      );
    }
    if (e.isTerrain()) {
      if (this.ultraLowResources) return LightweightRenderableFactory.forGameObject(e, i);
      return constructRenderable(
        Terrain,
        e,
        this.mapRenderable?.terrainLayer,
        this.imageFinder,
        i,
        this.camera,
        this.lighting,
        this.debugWireframes,
        this.gameSpeed,
        this.useSpriteBatching,
      );
    }
    if (e.isOverlay()) {
      if (this.ultraLowResources) return LightweightRenderableFactory.forGameObject(e, i);
      return constructRenderable(
        Overlay,
        e,
        this.rules,
        this.art,
        this.imageFinder,
        i,
        this.camera,
        this.lighting,
        this.debugWireframes,
        this.bridgeImageCache,
        this.mapRenderable?.overlayLayer,
        this.useSpriteBatching,
      );
    }
    if (e.isProjectile()) {
      if (this.ultraLowResources) {
        let t = LightweightRenderableFactory.forGameObject(e, i);
        return (r.forEach((e) => t.registerPlugin(e)), t);
      }
      let t = constructRenderable(
        Projectile,
        e,
        this.rules,
        this.imageFinder,
        this.voxels,
        this.voxelAnims,
        this.theater,
        i,
        this.palettes.get('palette.pal'),
        this.camera,
        this.gameSpeed,
        this.lighting,
        this.lightingDirector,
        this.vxlBuilderFactory,
        this.useSpriteBatching,
        this.useMeshInstancing,
      );
      return (r.forEach((e) => t.registerPlugin(e)), t);
    }
    if (e.isSmudge()) {
      if (this.ultraLowResources) return LightweightRenderableFactory.forGameObject(e, i);
      return constructRenderable(
        Smudge,
        e,
        this.imageFinder,
        i,
        this.camera,
        this.lighting,
        this.debugWireframes,
        this.mapRenderable?.smudgeLayer,
      );
    }
    if (e.isDebris()) {
      if (this.ultraLowResources) {
        let t = LightweightRenderableFactory.forGameObject(e, i);
        return (r.forEach((e) => t.registerPlugin(e)), t);
      }
      let t = constructRenderable(
        Debris,
        e,
        this.rules,
        this.imageFinder,
        this.voxels,
        this.voxelAnims,
        i,
        this.camera,
        this.lighting,
        this.gameSpeed,
        this.vxlBuilderFactory,
        this.useSpriteBatching,
      );
      return (r.forEach((e) => t.registerPlugin(e)), t);
    }
    throw new Error('Not implemented');
  }
};
__export_RenderableFactory = s;
export { __export_RenderableFactory as RenderableFactory };
