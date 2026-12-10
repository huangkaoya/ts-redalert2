import { Coords } from '../../../../game/Coords';
import { EventType } from '../../../../game/event/EventType';
import { InflictDamageEvent } from '../../../../game/event/InflictDamageEvent';
import { GameSpeed } from '../../../../game/GameSpeed';
import { readDefaultSparkSystem } from '../../../../game/particle/sparkSystem';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { SparkFx } from '../SparkFx';

interface ParasiteGameObject {
  rules: { organic?: boolean };
}

interface ParasiteDamageTarget extends ParasiteGameObject {
  isVehicle(): boolean;
  isAircraft(): boolean;
  parasiteableTrait?: { getParasite(): ParasiteGameObject | undefined };
  healthTrait: { health: number };
  position: { worldPosition: ThreeVector3Like };
}

interface ParasiteSparkFxGame {
  speed: { value: number };
  rules: { getIni(): Parameters<typeof readDefaultSparkSystem>[0] };
  events: {
    subscribe(
      type: EventType.InflictDamage,
      listener: (event: InflictDamageEvent<ParasiteDamageTarget, { obj?: ParasiteGameObject } | undefined>) => void,
    ): () => void;
  };
}

interface ParasiteSparkRenderableManager {
  addEffect(effect: unknown): void;
}

let __export_ParasiteSparkFxHandler: typeof ParasiteSparkFxHandler;
class ParasiteSparkFxHandler {
  game: ParasiteSparkFxGame;
  renderableManager: ParasiteSparkRenderableManager;
  disposables: CompositeDisposable;
  handleObjectDamaged: (event: InflictDamageEvent<ParasiteDamageTarget, { obj?: ParasiteGameObject } | undefined>) => void;

  constructor(e: ParasiteSparkFxGame, t: ParasiteSparkRenderableManager) {
    ((this.game = e),
      (this.renderableManager = t),
      (this.disposables = new CompositeDisposable()),
      (this.handleObjectDamaged = (t) => {
        if (
          (t.target.isVehicle() || t.target.isAircraft()) &&
          t.attacker?.obj &&
          !t.attacker.obj.rules.organic &&
          t.target.parasiteableTrait?.getParasite() === t.attacker.obj &&
          0 < t.target.healthTrait.health
        ) {
          let e = t.target.position.worldPosition.clone();
          e.y += Coords.tileHeightToWorld(0.5);
          const spawnDurationSeconds = 20 / GameSpeed.BASE_TICKS_PER_SECOND;
          // ParasiteClass::AI raises a DefaultSparkSystem on its host (gamemd 0x62A0D3); the light is that system's.
          const light = readDefaultSparkSystem(this.game.rules.getIni())?.light;
          const spark = new SparkFx(e, new THREE.Color(1, 1, 1), spawnDurationSeconds, this.game.speed, undefined, light);
          this.renderableManager.addEffect(spark);
        }
      }));
  }
  init(): void {
    this.disposables.add(this.game.events.subscribe(EventType.InflictDamage, this.handleObjectDamaged));
  }
  dispose(): void {
    this.disposables.dispose();
  }
}
__export_ParasiteSparkFxHandler = ParasiteSparkFxHandler;
export { __export_ParasiteSparkFxHandler as ParasiteSparkFxHandler };
