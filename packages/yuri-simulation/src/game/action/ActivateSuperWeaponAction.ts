import { DataStream } from '../../data/DataStream';
import { Action } from './Action';
import { ActionType } from './ActionType';
import { SuperWeaponType } from '../type/SuperWeaponType';
import { SuperWeaponsTrait } from '../trait/SuperWeaponsTrait';
import type { ParadropDeliveryObserver } from '../superweapon/ParadropEffect';
import type { PingTileCoordinates } from './PingLocationAction';

export interface ActivateSuperWeaponTrait<Player, Tile> {
  activateSuperWeapon(type: SuperWeaponType, player: Player, game: ActivateSuperWeaponGame<Player, Tile>,
    tile: Tile, tile2: Tile | undefined, name?: string, paradropObserver?: ParadropDeliveryObserver): void;
}
export interface ActivateSuperWeaponGame<Player, Tile> {
  map: { tiles: { getByMapCoords(x: number, y: number): Tile | undefined } };
  traits: { get(constructor: typeof SuperWeaponsTrait): ActivateSuperWeaponTrait<Player, Tile> };
}

let __export_ActivateSuperWeaponAction: typeof o;
class o<Player = unknown, Tile = unknown> extends Action {
  game: ActivateSuperWeaponGame<Player, Tile>;
  player!: Player;
  superWeaponType!: SuperWeaponType;
  tile!: PingTileCoordinates;
  tile2: PingTileCoordinates | undefined;
  /** Local bot observation; action payloads and replays carry only the command. */
  declare paradropObserver?: ParadropDeliveryObserver;
  constructor(e: ActivateSuperWeaponGame<Player, Tile>) {
    (super(ActionType.ActivateSuperWeapon), (this.game = e));
  }
  static decodePayload(e: Uint8Array): {
    superWeaponType: SuperWeaponType;
    tile: { rx: number; ry: number };
    tile2?: { rx: number; ry: number };
  } {
    const t = new DataStream(e);
    const superWeaponType = t.readUint8() as SuperWeaponType;
    const flags = t.readUint8();
    const payload: {
      superWeaponType: SuperWeaponType;
      tile: { rx: number; ry: number };
      tile2?: { rx: number; ry: number };
    } = {
      superWeaponType,
      tile: {
        rx: t.readUint16(),
        ry: t.readUint16(),
      },
    };
    if (2 < flags)
      payload.tile2 = {
        rx: t.readUint16(),
        ry: t.readUint16(),
      };
    return payload;
  }
  static encodePayload(e: {
    superWeaponType: SuperWeaponType;
    tile: { rx: number; ry: number };
    tile2?: { rx: number; ry: number };
  }): Uint8Array {
    const t = new DataStream(6 + (e.tile2 ? 4 : 0));
    return (
      (t.dynamicSize = !1),
      t.writeUint8(e.superWeaponType),
      t.writeUint8(e.tile2 ? 4 : 2),
      t.writeUint16(e.tile.rx),
      t.writeUint16(e.tile.ry),
      e.tile2 && (t.writeUint16(e.tile2.rx), t.writeUint16(e.tile2.ry)),
      t.toUint8Array()
    );
  }
  unserialize(e: Uint8Array): void {
    const t = o.decodePayload(e);
    ((this.superWeaponType = t.superWeaponType),
      (this.tile = {
        x: t.tile.rx,
        y: t.tile.ry,
      }),
      (this.tile2 = t.tile2
        ? {
            x: t.tile2.rx,
            y: t.tile2.ry,
          }
        : void 0));
  }
  serialize(): Uint8Array {
    return o.encodePayload({
      superWeaponType: this.superWeaponType,
      tile: {
        rx: this.tile.x,
        ry: this.tile.y,
      },
      tile2: this.tile2
        ? {
            rx: this.tile2.x,
            ry: this.tile2.y,
          }
        : void 0,
    });
  }
  print(): string {
    return (
      `Activate SuperW ${SuperWeaponType[this.superWeaponType]} at tile (${this.tile.x}, ${this.tile.y})` +
      (this.tile2 ? `, (${this.tile2.x}, ${this.tile2.y})` : '')
    );
  }
  process(): void {
    const tile = this.game.map.tiles.getByMapCoords(this.tile.x, this.tile.y);
    if (!tile) {
      this.paradropObserver?.onComplete();
      console.warn(`Tile ${this.tile.x},${this.tile.y} doesn't exist`);
      return;
    }
    const tile2 = this.tile2 && this.game.map.tiles.getByMapCoords(this.tile2.x, this.tile2.y);
    this.game.traits.get(SuperWeaponsTrait).activateSuperWeapon(
      this.superWeaponType, this.player, this.game, tile, tile2, undefined, this.paradropObserver,
    );
  }
}
__export_ActivateSuperWeaponAction = o;
export { __export_ActivateSuperWeaponAction as ActivateSuperWeaponAction };
