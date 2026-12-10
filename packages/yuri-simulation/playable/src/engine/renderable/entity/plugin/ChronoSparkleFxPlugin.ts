import * as CoordsModule from '../../../../game/Coords';
import type { TransientAnim, TransientAnimRenderableManager } from '../TransientAnimTypes';

interface ChronoPosition {
  worldPosition: {
    clone(): unknown;
  };
}

interface ChronoGameObject {
  isDestroyed: boolean;
  isCrashing: boolean;
  isUnit(): boolean;
  moveTrait: ChronoMoveTrait;
  warpedOutTrait: {
    isActive(): boolean;
  };
  position: ChronoPosition;
}

interface ChronoMoveTrait {
  lastTeleportTick: number | undefined;
}

const isoTileSize = (CoordsModule.Coords as { ISO_TILE_SIZE: number }).ISO_TILE_SIZE;

let __export_ChronoSparkleFxPlugin: typeof i;
class i {
  gameObject: ChronoGameObject;
  sparkleAnimName: string;
  objMoveTrait: ChronoMoveTrait | undefined;
  renderableManager: TransientAnimRenderableManager | undefined;
  chronoSparkleAnim: TransientAnim | undefined;
  lastTeleport: number | undefined;
  lastWarpedOut: boolean | undefined;

  constructor(gameObject: ChronoGameObject, sparkleAnimName: string) {
    ((this.gameObject = gameObject),
      (this.sparkleAnimName = sparkleAnimName),
      (this.objMoveTrait = gameObject.isUnit() ? gameObject.moveTrait : void 0));
  }

  onCreate(renderableManager: TransientAnimRenderableManager): void {
    this.renderableManager = renderableManager;
  }

  onViewportEnter(): void {
    this.lastTeleport = this.objMoveTrait?.lastTeleportTick;
    // An active warp has a present effect; an old teleport is only history.
    this.lastWarpedOut = false;
  }

  update(): void {
    if (!this.gameObject.isDestroyed && !this.gameObject.isCrashing && this.renderableManager) {
      const lastTeleport = this.objMoveTrait?.lastTeleportTick;
      const teleportChanged = lastTeleport !== this.lastTeleport;
      const warpedOut = this.gameObject.warpedOutTrait.isActive();
      (warpedOut !== this.lastWarpedOut || teleportChanged) &&
        ((this.lastTeleport = lastTeleport),
        (this.lastWarpedOut = warpedOut) || teleportChanged
          ? (this.chronoSparkleAnim?.endAnimationLoop(),
            (this.chronoSparkleAnim = this.renderableManager.createTransientAnim(this.sparkleAnimName, (anim) => {
              ((anim.extraOffset = {
                x: 0,
                y: isoTileSize / 2,
              }),
                anim.setPosition(this.gameObject.position.worldPosition.clone()),
                anim.create3DObject(),
                anim.whenReady(() => { anim.getAnimProps().loopCount = warpedOut ? -1 : 1; }));
            })))
          : warpedOut || this.chronoSparkleAnim?.endAnimationLoop());
    }
  }

  onRemove(): void {
    ((this.renderableManager = void 0), this.chronoSparkleAnim?.endAnimationLoop());
  }

  onViewportLeave(): void {
    this.renderableManager = undefined;
    this.chronoSparkleAnim?.remove();
    this.chronoSparkleAnim?.dispose();
    this.chronoSparkleAnim = undefined;
  }

  dispose(): void {}
}
__export_ChronoSparkleFxPlugin = i;
export { __export_ChronoSparkleFxPlugin as ChronoSparkleFxPlugin };
