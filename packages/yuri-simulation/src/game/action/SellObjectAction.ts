import { DataStream } from '../../data/DataStream';
import { BuildStatus } from '../gameobject/BuildStatus';
import { DockableTrait } from '../gameobject/trait/DockableTrait';
import { Action } from './Action';
import { ActionType } from './ActionType';

export interface SellObject<Player> { isTechno(): this is SellableTechno<Player>; }
export interface SellableTechno<Player> extends SellObject<Player> {
  owner: Player;
  isSpawned: boolean;
  isBuilding(): this is SellableBuilding<Player>;
  traits: { find(constructor: typeof DockableTrait): InstanceType<typeof DockableTrait> | undefined };
}
export interface SellableBuilding<Player> extends SellableTechno<Player> {
  buildStatus: number;
  warpedOutTrait: { isActive(): boolean };
}
export interface SellObjectGame<Player> {
  getWorld(): { hasObjectId(id: number): boolean };
  getObjectById(id: number): SellObject<Player>;
  sellTrait: { sell(object: SellableTechno<Player>): void };
}

let __export_SellObjectAction: typeof o;
class o<Player = unknown> extends Action {
  game: SellObjectGame<Player>;
  player!: Player;
  objectId!: number;
  constructor(e: SellObjectGame<Player>) {
    (super(ActionType.SellObject), (this.game = e));
  }
  static decodePayload(e: Uint8Array): { objectId: number } {
    return { objectId: new DataStream(e).readUint32() };
  }
  static encodePayload(e: { objectId: number }): Uint8Array {
    return new DataStream(4).writeUint32(e.objectId).toUint8Array();
  }
  unserialize(e: Uint8Array): void {
    this.objectId = o.decodePayload(e).objectId;
  }
  serialize(): Uint8Array {
    return o.encodePayload({ objectId: this.objectId });
  }
  print(): string {
    return 'Sell object ' + this.objectId;
  }
  process(): void {
    var t = this.player;
    if (this.game.getWorld().hasObjectId(this.objectId)) {
      let e = this.game.getObjectById(this.objectId);
      e.isTechno() &&
        t === e.owner &&
        e.isSpawned &&
        (e.isBuilding()
          ? e.buildStatus === BuildStatus.Ready && !e.warpedOutTrait.isActive()
          : e.traits.find(DockableTrait)?.dock?.rules.unitSell) &&
        this.game.sellTrait.sell(e);
    }
  }
}
__export_SellObjectAction = o;
export { __export_SellObjectAction as SellObjectAction };
