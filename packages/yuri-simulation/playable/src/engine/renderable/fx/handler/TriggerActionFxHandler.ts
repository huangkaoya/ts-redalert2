import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { Coords } from '../../../../game/Coords';
import { EventType } from '../../../../game/event/EventType';
import type { TilePosition3d, TransientAnim, TransientAnimRenderableManager } from './FxHandlerTypes';

export interface TriggerAnimEvent {
  type: number;
  name: string;
  tile: TilePosition3d;
  persistentKey?: string;
  remove?: boolean;
}
export interface TriggerEventBus { subscribe(listener: (event: TriggerAnimEvent) => void): () => void; }
export interface TriggerFxGame { events: TriggerEventBus; }
type TriggerPersistentAnim = TransientAnim;


let __export_TriggerActionFxHandler: typeof a;
class a {
  game: TriggerFxGame;
  renderableManager: TransientAnimRenderableManager;
  disposables: CompositeDisposable;
  persistentAnims = new Map<string, TriggerPersistentAnim>();
  handleEvent: (event: TriggerAnimEvent) => void;
  constructor(e: TriggerFxGame, t: TransientAnimRenderableManager) {
    ((this.game = e), (this.renderableManager = t), (this.disposables = new CompositeDisposable()), (this.handleEvent = (e) => {
      if (e.type !== EventType.TriggerAnim) return;
      if (e.remove && e.persistentKey) {
        this.persistentAnims.get(e.persistentKey)?.remove();
        this.persistentAnims.delete(e.persistentKey);
        return;
      }
      const anim = this.renderableManager.createTransientAnim(e.name, (created) => created.setPosition(Coords.tile3dToWorld(e.tile.rx + .5, e.tile.ry + .5, e.tile.z)));
      if (e.persistentKey) {
        this.persistentAnims.get(e.persistentKey)?.remove();
        this.persistentAnims.set(e.persistentKey, anim);
      }
    }));
  }
  init(): void { this.disposables.add(this.game.events.subscribe(this.handleEvent)); }
  dispose(): void {
    for (const anim of this.persistentAnims.values()) anim.remove();
    this.persistentAnims.clear();
    this.disposables.dispose();
  }
}
__export_TriggerActionFxHandler = a;
export { __export_TriggerActionFxHandler as TriggerActionFxHandler };
