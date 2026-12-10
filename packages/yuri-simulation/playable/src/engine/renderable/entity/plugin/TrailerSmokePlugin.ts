import { ZoneType } from '../../../../game/gameobject/unit/ZoneType';
import * as TrailerSmokeFxModule from '../../fx/TrailerSmokeFx';
import type { ValueRef } from '../../../../util/ValueRef';
import type {
  SmokeAnimation,
  SmokeArtProvider,
  SmokeEffect,
  SmokeImageFinder,
  SmokeRenderableManager,
  SmokeTheater,
} from './SmokePluginTypes';

interface SmokePosition extends ThreeVector3Like {}

interface TrailerSmokeGameObject {
  position: {
    worldPosition: SmokePosition;
  };
  isCrashing: boolean;
  zone?: ZoneType;
  isAircraft(): boolean;
  isProjectile(): boolean;
  isDebris(): boolean;
  rules: {
    missileSpawn: boolean;
    trailerAnim: string | undefined;
    trailerSeparation: number;
  };
  art: {
    spawnDelay: number;
    trailer: string | undefined;
  };
}

type TrailerSmokeEffectConstructor = new (
  position: SmokePosition,
  spawnDelayFrames: number,
  animation: SmokeAnimation,
  shpFile: unknown,
  palette: unknown,
  gameSpeed: ValueRef<number>,
  evictTextureWhenUnused?: boolean,
) => SmokeEffect;

const TrailerSmokeFx = TrailerSmokeFxModule.TrailerSmokeFx as TrailerSmokeEffectConstructor;

let __export_TrailerSmokePlugin: typeof i;
class i {
  gameObject: TrailerSmokeGameObject;
  art: SmokeArtProvider;
  theater: SmokeTheater;
  imageFinder: SmokeImageFinder;
  gameSpeed: ValueRef<number>;
  initialPosition!: SmokePosition;
  renderableManager: SmokeRenderableManager | undefined;
  trailerFx: SmokeEffect | undefined;

  constructor(
    gameObject: TrailerSmokeGameObject,
    art: SmokeArtProvider,
    theater: SmokeTheater,
    imageFinder: SmokeImageFinder,
    gameSpeed: ValueRef<number>,
    private readonly evictTextureWhenUnused = false,
  ) {
    ((this.gameObject = gameObject),
      (this.art = art),
      (this.theater = theater),
      (this.imageFinder = imageFinder),
      (this.gameSpeed = gameSpeed));
  }

  onCreate(renderableManager: SmokeRenderableManager): void {
    ((this.initialPosition = this.gameObject.position.worldPosition.clone()), (this.renderableManager = renderableManager));
  }

  update(_time: number): void {
    if (this.gameObject.isAircraft() && this.gameObject.rules.missileSpawn && this.gameObject.zone !== ZoneType.Air) {
      // The cruise missile rises on the launcher before its engine ignites.
      this.initialPosition?.copy(this.gameObject.position.worldPosition);
      return;
    }
    let trailerName: string | undefined;
    let animation: SmokeAnimation | undefined;
    let shpFile: unknown;
    let palette: unknown;
    let spawnDelayFrames: number;
    if (
      this.renderableManager &&
      !this.trailerFx &&
      !this.gameObject.position.worldPosition.equals(this.initialPosition)
    ) {
      if (this.gameObject.isAircraft()) {
        (this.gameObject.rules.missileSpawn
          ? (animation = this.art.getAnimation('V3TRAIL'))
          : this.gameObject.isCrashing && (animation = this.art.getAnimation('SGRYSMK1')),
          animation &&
            ((shpFile = this.imageFinder.findByObjectArt(animation)),
            (palette = this.theater.getPalette(animation.paletteType)),
            (spawnDelayFrames = this.gameObject.art.spawnDelay),
            (this.trailerFx = new TrailerSmokeFx(
              this.gameObject.position.worldPosition,
              spawnDelayFrames,
              animation,
              shpFile,
              palette,
              this.gameSpeed,
              this.evictTextureWhenUnused,
            )),
            this.renderableManager.addEffect(this.trailerFx)));
      }
      (!this.gameObject.isProjectile() && !this.gameObject.isDebris()) ||
        ((trailerName = this.gameObject.isProjectile() ? this.gameObject.art.trailer : this.gameObject.rules.trailerAnim) &&
          ((animation = this.art.getAnimation(trailerName)!),
          (shpFile = this.imageFinder.findByObjectArt(animation)),
          (palette = this.theater.getPalette(animation.paletteType)),
          (spawnDelayFrames = this.gameObject.isProjectile()
            ? this.gameObject.art.spawnDelay
            : this.gameObject.rules.trailerSeparation),
          (this.trailerFx = new TrailerSmokeFx(
            this.gameObject.position.worldPosition,
            spawnDelayFrames,
            animation,
            shpFile,
            palette,
            this.gameSpeed,
            this.evictTextureWhenUnused,
          )),
          this.renderableManager.addEffect(this.trailerFx)));
    }
  }

  onRemove(_event: unknown): void {
    ((this.renderableManager = void 0), this.trailerFx?.finishAndRemove());
  }

  onViewportLeave(): void {
    this.renderableManager = undefined;
    this.trailerFx?.removeAndDispose();
    this.trailerFx = undefined;
  }

  dispose(): void {
    this.trailerFx?.finishAndRemove();
  }
}
__export_TrailerSmokePlugin = i;
export { __export_TrailerSmokePlugin as TrailerSmokePlugin };
