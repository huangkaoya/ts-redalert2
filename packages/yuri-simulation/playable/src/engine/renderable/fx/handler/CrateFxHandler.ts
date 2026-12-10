import { EventType } from '../../../../game/event/EventType';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { Coords } from '../../../../game/Coords';
import type { TilePosition3d, TransientAnimRenderableManager } from './FxHandlerTypes';

export interface CratePickupEvent { target: { animName?: string }; tile: TilePosition3d; }
export interface CrateEventBus { subscribe(type: EventType, listener: (event: CratePickupEvent) => void): () => void; }
export interface CrateGame { events: CrateEventBus; }


let __export_CrateFxHandler: typeof a;
class a {
  game: CrateGame;
  renderableManager: TransientAnimRenderableManager;
  disposables: CompositeDisposable;
  constructor(e: CrateGame, t: TransientAnimRenderableManager) {
    ((this.game = e), (this.renderableManager = t), (this.disposables = new CompositeDisposable()));
  }
  init(): void {
    this.disposables.add(this.game.events.subscribe(EventType.CratePickup, (t) => {
      var e = t.target.animName;
      e && this.renderableManager.createTransientAnim(e, (e) => {
        (e.setPosition(Coords.tile3dToWorld(t.tile.rx, t.tile.ry, t.tile.z + 1)), e.setRenderOrder(1e6));
      });
    }));
  }
  dispose(): void { this.disposables.dispose(); }
}
__export_CrateFxHandler = a;
export { __export_CrateFxHandler as CrateFxHandler };
