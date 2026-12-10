import { ObjectType } from '../../../engine/type/ObjectType';
import { TriggerAnimEvent } from '../../event/TriggerAnimEvent';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

const largeMeteorAnimation = 'METLARGE';
const smallMeteorAnimation = 'METSMALL';

type MeteorTile = { rx: number; ry: number };

type MeteorShowerRuntime<Tile extends MeteorTile = MeteorTile> = {
  generateRandomInt(min: number, max: number): number;
  art: {
    hasObject(name: string, type: ObjectType): boolean | undefined;
    artIni?: { getSection(name: string): object | undefined };
  };
  rules?: { animationNames?: Set<string> };
  map: {
    getTileAtWaypoint(waypoint: number): Tile | undefined;
    tiles: { getByMapCoords(rx: number, ry: number): Tile | undefined };
  };
  events: { dispatch(event: { name: string; tile: Tile }): void };
};

function hasMeteorAnimation(game: MeteorShowerRuntime, name: string): boolean {
  return game.art.hasObject(name, ObjectType.Animation) === true
    || game.rules?.animationNames?.has(name) === true
    || game.art.artIni?.getSection(name) !== undefined;
}

/**
 * Action 58: play Size meteor animations around the waypoint.
 * Count and scatter radius both equal Size; Size is not clamped.
 */
export class MeteorShowerExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute<Tile extends MeteorTile>(game: MeteorShowerRuntime<Tile>): void {
    const size = Number(this.action.params[1]);
    const waypoint = Number(this.action.params[6]);
    const origin = game.map.getTileAtWaypoint(waypoint);
    if (!origin) throw new Error(`MeteorShower waypoint ${waypoint} has no tile`);
    if (!hasMeteorAnimation(game, largeMeteorAnimation)) {
      throw new Error(`Meteor animation "${largeMeteorAnimation}" was not found`);
    }
    if (!hasMeteorAnimation(game, smallMeteorAnimation)) {
      throw new Error(`Meteor animation "${smallMeteorAnimation}" was not found`);
    }
    const count = Number.isFinite(size) && size > 0 ? size : 0;
    const radius = count;
    for (let index = 0; index < count; index++) {
      const rx = origin.rx + game.generateRandomInt(-radius, radius);
      const ry = origin.ry + game.generateRandomInt(-radius, radius);
      const tile = game.map.tiles.getByMapCoords(rx, ry);
      if (!tile) continue;
      const name = index % 2 === 0 ? largeMeteorAnimation : smallMeteorAnimation;
      game.events.dispatch(new TriggerAnimEvent(name, tile));
    }
  }
}
