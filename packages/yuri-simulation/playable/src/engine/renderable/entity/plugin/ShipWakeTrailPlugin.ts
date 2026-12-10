import * as CoordsModule from '../../../../game/Coords';
import * as TrailerSmokeFxModule from '../../fx/TrailerSmokeFx';
import { ZoneType } from '../../../../game/gameobject/unit/ZoneType';
import { LandType } from '../../../../game/type/LandType';
import { LocomotorType } from '../../../../game/type/LocomotorType';
import type { ValueRef } from '../../../../util/ValueRef';
import type {
  SmokeAnimation,
  SmokeArtProvider,
  SmokeImageFinder,
  SmokeRenderableManager,
  SmokeTheater,
  ToggleableSmokeEffect,
} from './SmokePluginTypes';

interface ShipWakeGameObject {
  position: {
    worldPosition: ThreeVector3Like;
  };
  tile: {
    z: number;
    landType: LandType;
  };
  rules: {
    locomotor: LocomotorType;
  };
  art: {
    spawnDelay: number;
  };
  zone: ZoneType;
  moveTrait: {
    isMoving(): boolean;
  };
  submergibleTrait?: {
    isSubmerged(): boolean;
  };
}

interface ShipWakeRules {
  general: {
    hover: {
      height: number;
    };
  };
  audioVisual: {
    wake: string;
  };
}

type TrailerSmokeEffectConstructor = new (
  position: ThreeVector3Like,
  spawnDelayFrames: number,
  animation: SmokeAnimation,
  shpFile: unknown,
  palette: unknown,
  gameSpeed: ValueRef<number>,
  evictTextureWhenUnused?: boolean,
) => ToggleableSmokeEffect;

const Coords = CoordsModule.Coords as { tileHeightToWorld(height: number): number };
const TrailerSmokeFx = TrailerSmokeFxModule.TrailerSmokeFx as TrailerSmokeEffectConstructor;

let __export_ShipWakeTrailPlugin: typeof i;
class i {
  gameObject: ShipWakeGameObject;
  rules: ShipWakeRules;
  art: SmokeArtProvider;
  theater: SmokeTheater;
  imageFinder: SmokeImageFinder;
  gameSpeed: ValueRef<number>;
  trailPos: ThreeVector3Like;
  renderableManager: SmokeRenderableManager | undefined;
  lastMoving: boolean | undefined;
  lastSubmerged: boolean | undefined;
  lastInWater: boolean | undefined;
  trailerFx: ToggleableSmokeEffect | undefined;

  constructor(
    gameObject: ShipWakeGameObject,
    rules: ShipWakeRules,
    art: SmokeArtProvider,
    theater: SmokeTheater,
    imageFinder: SmokeImageFinder,
    gameSpeed: ValueRef<number>,
    private readonly evictTextureWhenUnused = false,
  ) {
    ((this.gameObject = gameObject),
      (this.rules = rules),
      (this.art = art),
      (this.theater = theater),
      (this.imageFinder = imageFinder),
      (this.gameSpeed = gameSpeed),
      (this.trailPos = new THREE.Vector3()));
  }

  onCreate(renderableManager: SmokeRenderableManager): void {
    this.renderableManager = renderableManager;
  }

  update(_time: number): void {
    let animation: SmokeAnimation | undefined;
    let shpFile: unknown;
    let palette: unknown;
    let spawnDelayFrames: number;
    if (this.renderableManager) {
      (this.trailPos.copy(this.gameObject.position.worldPosition),
        (this.trailPos.y = Coords.tileHeightToWorld(this.gameObject.tile.z)),
        this.gameObject.rules.locomotor === LocomotorType.Hover &&
          ((this.trailPos.x -= this.rules.general.hover.height), (this.trailPos.z -= this.rules.general.hover.height)));
      const isMoving = this.gameObject.moveTrait.isMoving();
      const movingChanged = isMoving !== this.lastMoving;
      const isSubmerged = this.gameObject.submergibleTrait?.isSubmerged();
      const submergedChanged = isSubmerged !== this.lastSubmerged;
      const isInWater = this.gameObject.zone === ZoneType.Water && this.gameObject.tile.landType === LandType.Water;
      const waterChanged = isInWater !== this.lastInWater;
      (movingChanged || submergedChanged || waterChanged) &&
        ((this.lastMoving = isMoving),
        (this.lastSubmerged = isSubmerged),
        (this.lastInWater = isInWater),
        isMoving && !isSubmerged && isInWater
          ? this.trailerFx
            ? this.trailerFx.enable()
            : (animation = this.art.getAnimation(this.rules.audioVisual.wake)) &&
              ((shpFile = this.imageFinder.findByObjectArt(animation)),
              (palette = this.theater.getPalette(animation.paletteType)),
              (spawnDelayFrames = this.gameObject.art.spawnDelay),
              (this.trailerFx = new TrailerSmokeFx(
                this.trailPos,
                spawnDelayFrames,
                animation,
                shpFile,
                palette,
                this.gameSpeed,
                this.evictTextureWhenUnused,
              )),
              this.renderableManager.addEffect(this.trailerFx))
          : this.trailerFx?.disable());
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
__export_ShipWakeTrailPlugin = i;
export { __export_ShipWakeTrailPlugin as ShipWakeTrailPlugin };
