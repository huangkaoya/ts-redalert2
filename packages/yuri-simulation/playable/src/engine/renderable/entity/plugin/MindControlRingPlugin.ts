import { Coords } from '../../../../game/Coords';
import type { TransientAnim, TransientAnimRenderableManager } from '../TransientAnimTypes';

interface ControlledObject {
  art: { height: number };
  isDestroyed?: boolean;
  isBuilding(): boolean;
  rules: { mindControlRingOffset?: number };
  position: { worldPosition: ThreeVector3Like };
  mindControllableTrait?: { getController(): unknown; isPermanentlyControlled?(): boolean };
}

/** The stock capture marker follows its current temporary or permanent control state. */
export class MindControlRingPlugin {
  private manager: TransientAnimRenderableManager | undefined;
  private ring: TransientAnim | undefined;
  private currentName: string | undefined;

  constructor(
    private readonly object: ControlledObject,
    private readonly temporaryRingName?: string,
    private readonly permanentRingName?: string,
  ) {}

  onCreate(manager: TransientAnimRenderableManager): void {
    this.manager = manager;
  }

  update(): void {
    const trait = this.object.mindControllableTrait;
    const name = trait?.isPermanentlyControlled?.()
      ? this.permanentRingName : trait?.getController() ? this.temporaryRingName : undefined;
    if (!this.manager || this.object.isDestroyed || !name) {
      this.removeRing();
      return;
    }
    if (name !== this.currentName) this.removeRing();
    const position = this.object.position.worldPosition.clone();
    // The game's world position already includes the building's foundation centre.
    const elevation = this.object.isBuilding() ? this.object.art.height : (this.object.rules.mindControlRingOffset ?? 140) / 104;
    position.y += Coords.tileHeightToWorld(elevation);
    this.ring ??= this.manager.createTransientAnim(name, (anim) => anim.setPosition(position), true);
    this.currentName = name;
    this.ring.setPosition(position);
  }

  onRemove(): void {
    this.manager = undefined;
    this.removeRing();
  }

  onViewportLeave(): void { this.onRemove(); }
  dispose(): void { this.onRemove(); }

  private removeRing(): void {
    if (!this.ring) return;
    this.ring.remove();
    this.ring.dispose();
    this.ring = undefined;
    this.currentName = undefined;
  }
}
