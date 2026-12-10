import { EventType } from '../../../../game/event/EventType';
import { WarheadDetonateEvent } from '../../../../game/event/WarheadDetonateEvent';
import { Coords } from '../../../../game/Coords';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import * as MathModule from '../../../../util/math';
import type { TransientAnimRenderableManager } from '../../entity/TransientAnimTypes';

interface WarheadTarget {
  rules: { bullets?: unknown; psychedelic?: boolean };
}

interface WarheadFxGame {
  events: {
    subscribe(type: EventType.WarheadDetonate, listener: (event: WarheadDetonateEvent<WarheadTarget, ThreeVector3Like, string | undefined>) => void): () => void;
  };
  rules: { audioVisual: { weatherConBolts: string[] } };
}

const getRandomInt = MathModule.getRandomInt as (min: number, max: number) => number;

let __export_WarheadDetonateFxHandler: typeof WarheadDetonateFxHandler;
class WarheadDetonateFxHandler {
  game: WarheadFxGame;
  renderableManager: TransientAnimRenderableManager;
  disposables: CompositeDisposable;
  handleWarheadDetonation: (event: WarheadDetonateEvent<WarheadTarget, ThreeVector3Like, string | undefined>) => void;

  constructor(e: WarheadFxGame, t: TransientAnimRenderableManager) {
    ((this.game = e),
      (this.renderableManager = t),
      (this.disposables = new CompositeDisposable()),
      (this.handleWarheadDetonation = (r) => {
        var e = r.explodeAnim;
        (e &&
          this.renderableManager.createTransientAnim(e, (e) => {
            let t = r.position.clone();
            var i;
            (r.target.rules.bullets &&
              ((i = Coords.getWorldTileSize() / 8),
              (t = new THREE.Vector3(getRandomInt(-i, i), 0, getRandomInt(-i, i)).add(t))),
              e.setPosition(t));
          }, r.target.rules.psychedelic),
          r.isLightningStrike &&
            ((e = this.game.rules.audioVisual.weatherConBolts[
              getRandomInt(0, this.game.rules.audioVisual.weatherConBolts.length - 1)
            ]),
            this.renderableManager.createTransientAnim(e as string, (e) => {
              e.setPosition(r.position);
            })));
      }));
  }
  init(): void {
    this.disposables.add(this.game.events.subscribe(EventType.WarheadDetonate, this.handleWarheadDetonation));
  }
  dispose(): void {
    this.disposables.dispose();
  }
}
__export_WarheadDetonateFxHandler = WarheadDetonateFxHandler;
export { __export_WarheadDetonateFxHandler as WarheadDetonateFxHandler };
