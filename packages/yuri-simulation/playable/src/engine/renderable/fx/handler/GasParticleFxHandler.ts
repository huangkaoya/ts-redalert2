import { EventType } from '../../../../game/event/EventType';
import type { GasParticleEvent } from '../../../../game/particle/GasCloudSystem';
import type { RenderableManager } from '../../../RenderableManager';
import type { Anim } from '../../entity/Anim';

export interface GasParticleFxEvents {
  subscribe(type: EventType.GasParticle, listener: (event: GasParticleEvent) => void): () => void;
}

export class GasParticleFxHandler {
  private readonly animations = new Map<number, Anim>();
  private unsubscribe: (() => void) | undefined;

  constructor(
    private readonly events: GasParticleFxEvents,
    private readonly renderables: Pick<InstanceType<typeof RenderableManager>, 'createFrameControlledAnim'>,
  ) {}

  init(): void {
    this.unsubscribe = this.events.subscribe(EventType.GasParticle, (event) => {
      const existing = this.animations.get(event.id);
      if (event.expired) {
        existing?.dispose();
        this.animations.delete(event.id);
        return;
      }
      const update = (animation: Anim) => {
        animation.setPosition(event.position);
        animation.setFrameOverride(event.frame, event.opacity);
      };
      if (existing) update(existing);
      else this.animations.set(event.id, this.renderables.createFrameControlledAnim(event.image, update));
    });
  }

  dispose(): void {
    this.unsubscribe?.();
    for (const animation of this.animations.values()) animation.dispose();
    this.animations.clear();
  }
}
