import { DataStream } from '../../data/DataStream';
import { Action } from './Action';
import { ActionType } from './ActionType';
import { PingLocationEvent } from '../event/PingLocationEvent';
import type { PingLocationEventPayload } from '../event/PingLocationEvent';
import { RadarEvent } from '../event/RadarEvent';
import type { RadarEventPayload } from '../event/RadarEvent';
import { RadarEventType } from '../rules/general/RadarRules';

export interface PingTileCoordinates { x: number; y: number; }
export interface PingGame<Player, Tile> {
  map: { tiles: { getByMapCoords(x: number, y: number): Tile | undefined } };
  alliances: { getAllies(player: Player): Iterable<Player> };
  events: {
    dispatch(event: PingLocationEventPayload<Tile, Player> | RadarEventPayload<Player, RadarEventType, Tile>): void;
  };
}

let __export_PingLocationAction: typeof l;
class l<Player = unknown, Tile = unknown> extends Action {
  game: PingGame<Player, Tile>;
  player!: Player;
  tile!: PingTileCoordinates;
  constructor(e: PingGame<Player, Tile>) {
    (super(ActionType.PingLocation), (this.game = e));
  }
  static decodePayload(e: Uint8Array): { tile: { rx: number; ry: number } } {
    const t = new DataStream(e);
    return {
      tile: {
        rx: t.readUint16(),
        ry: t.readUint16(),
      },
    };
  }
  static encodePayload(e: { tile: { rx: number; ry: number } }): Uint8Array {
    const t = new DataStream(4);
    return (t.writeUint16(e.tile.rx), t.writeUint16(e.tile.ry), t.toUint8Array());
  }
  unserialize(e: Uint8Array): void {
    const t = l.decodePayload(e);
    this.tile = {
      x: t.tile.rx,
      y: t.tile.ry,
    };
  }
  serialize(): Uint8Array {
    return l.encodePayload({
      tile: {
        rx: this.tile.x,
        ry: this.tile.y,
      },
    });
  }
  print(): string {
    return `Ping location at tile (${this.tile.x}, ${this.tile.y})`;
  }
  process(): void {
    var e = this.player,
      t = this.game.map.tiles.getByMapCoords(this.tile.x, this.tile.y);
    if (t) {
      this.game.events.dispatch(new PingLocationEvent(t, e));
      for (var i of [e, ...this.game.alliances.getAllies(e)])
        this.game.events.dispatch(new RadarEvent(i, RadarEventType.GenericNonCombat, t));
    } else console.warn(`Tile ${this.tile.x},${this.tile.y} doesn't exist`);
  }
}
__export_PingLocationAction = l;
export { __export_PingLocationAction as PingLocationAction };
