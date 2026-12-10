import { Coords } from '../../../../game/Coords';
import { EventType } from '../../../../game/event/EventType';
import { ObjectDestroyEvent } from '../../../../game/event/ObjectDestroyEvent';
import { ObjectTeleportEvent } from '../../../../game/event/ObjectTeleportEvent';
import { DeathType } from '../../../../game/gameobject/common/DeathType';
import type { MapTilePosition3d } from '../../../../game/map/TileTypes';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import type { TransientAnimRenderableManager } from '../../entity/TransientAnimTypes';

interface ChronoTeleportTarget {
  tile: MapTilePosition3d;
  position: { getTileOffset(): ThreeVector2Like };
}

interface ChronoDestroyTarget extends ChronoTeleportTarget {
  deathType: DeathType;
  isBuilding(): boolean;
  centerTile: MapTilePosition3d;
}

interface ChronoFxGame {
  events: {
    subscribe(type: EventType.ObjectTeleport, listener: (event: ObjectTeleportEvent<ChronoTeleportTarget, MapTilePosition3d>) => void): () => void;
    subscribe(type: EventType.ObjectDestroy, listener: (event: ObjectDestroyEvent<ChronoDestroyTarget>) => void): () => void;
  };
  rules: { audioVisual: { warpOut: string; warpAway: string } };
}


let __export_ChronoFxHandler: typeof n;
class n {
  game: ChronoFxGame;
  renderableManager: TransientAnimRenderableManager;
  disposables: CompositeDisposable;
  handleObjectTeleport: (event: ObjectTeleportEvent<ChronoTeleportTarget, MapTilePosition3d>) => void;
  handleObjectDestroy: (event: ObjectDestroyEvent<ChronoDestroyTarget>) => void;

  constructor(e: ChronoFxGame, t: TransientAnimRenderableManager) {
    ((this.game = e),
      (this.renderableManager = t),
      (this.disposables = new CompositeDisposable()),
      (this.handleObjectTeleport = (r) => {
        if (r.isChronoshift) {
          let i = r.target.position.getTileOffset().multiplyScalar(1 / Coords.LEPTONS_PER_TILE);
          (this.renderableManager.createTransientAnim(this.game.rules.audioVisual.warpOut, (e) => {
            e.setPosition(Coords.tile3dToWorld(r.prevTile.rx + i.x, r.prevTile.ry + i.y, r.prevTile.z));
          }),
            this.renderableManager.createTransientAnim(this.game.rules.audioVisual.warpOut, (e) => {
              var t = r.target.tile;
              e.setPosition(Coords.tile3dToWorld(t.rx + i.x, t.ry + i.y, t.z));
            }));
        }
      }),
      (this.handleObjectDestroy = (e) => {
        if (e.target.deathType === DeathType.Temporal) {
          let t = e.target.isBuilding() ? e.target.centerTile : e.target.tile,
            i = e.target.isBuilding()
              ? new THREE.Vector2(0.5, 0.5)
              : e.target.position.getTileOffset().multiplyScalar(1 / Coords.LEPTONS_PER_TILE);
          this.renderableManager.createTransientAnim(this.game.rules.audioVisual.warpAway, (e) => {
            e.setPosition(Coords.tile3dToWorld(t.rx + i.x, t.ry + i.y, t.z));
          });
        }
      }));
  }
  init(): void {
    this.disposables.add(
      this.game.events.subscribe(EventType.ObjectTeleport, this.handleObjectTeleport),
      this.game.events.subscribe(EventType.ObjectDestroy, this.handleObjectDestroy),
    );
  }
  dispose(): void {
    this.disposables.dispose();
  }
}
__export_ChronoFxHandler = n;
export { __export_ChronoFxHandler as ChronoFxHandler };
