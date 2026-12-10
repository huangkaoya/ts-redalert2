import { EventType } from '../../../../game/event/EventType';
import type { MindControlOverloadEvent } from '../../../../game/event/MindControlOverloadEvent';
import { GameSpeed } from '../../../../game/GameSpeed';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { SparkFx } from '../SparkFx';

interface MindControlOverloadFxGame {
  speed: { value: number };
  events: {
    subscribe(type: EventType.MindControlOverload, listener: (event: MindControlOverloadEvent) => void): () => void;
  };
}

interface MindControlOverloadRenderableManager {
  addEffect(effect: InstanceType<typeof SparkFx>): void;
}

/** The spark bursts thrown off an overloaded Mastermind. */
export class MindControlOverloadFxHandler {
  private readonly disposables = new CompositeDisposable();

  constructor(
    private readonly game: MindControlOverloadFxGame,
    private readonly renderableManager: MindControlOverloadRenderableManager,
  ) {}

  private readonly handleOverload = (event: MindControlOverloadEvent): void => {
    for (const spark of event.sparks) {
      this.renderableManager.addEffect(new SparkFx(
        new THREE.Vector3(spark.x, spark.y, spark.z),
        new THREE.Color(spark.color),
        spark.spawnFrames / GameSpeed.BASE_TICKS_PER_SECOND,
        this.game.speed,
        spark.particleCount,
        spark.light,
      ));
    }
  };

  init(): void {
    this.disposables.add(this.game.events.subscribe(EventType.MindControlOverload, this.handleOverload));
  }

  dispose(): void {
    this.disposables.dispose();
  }
}
