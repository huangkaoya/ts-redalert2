import type { TransientAnim, TransientAnimRenderableManager } from '../TransientAnimTypes';

interface DrainFxUnit {
  isDestroyed: boolean;
  isCrashing?: boolean;
  position: { worldPosition: ThreeVector3Like };
  drainPowerTrait?: { isActive(): boolean };
}

/** The authored drain SHP and its looping sound belong to the active drain link. */
export class DrainFxPlugin {
  private manager: TransientAnimRenderableManager | undefined;
  private animation: TransientAnim | undefined;

  constructor(private readonly unit: DrainFxUnit, private readonly animationName: string) {}

  onCreate(manager: TransientAnimRenderableManager): void {
    this.manager = manager;
  }

  update(): void {
    if (!this.manager || this.unit.isDestroyed || this.unit.isCrashing || !this.unit.drainPowerTrait?.isActive()) {
      this.removeAnimation();
      return;
    }
    this.animation ??= this.manager.createTransientAnim(this.animationName, anim => anim.setPosition(this.unit.position.worldPosition));
    this.animation.setPosition(this.unit.position.worldPosition);
  }

  onRemove(): void {
    this.manager = undefined;
    this.removeAnimation();
  }

  onViewportLeave(): void { this.onRemove(); }
  dispose(): void { this.onRemove(); }

  private removeAnimation(): void {
    if (!this.animation) return;
    this.animation.remove();
    this.animation.dispose();
    this.animation = undefined;
  }
}
