import { ObjectType } from '../../../engine/type/ObjectType';
import type { AirportBoundTrait } from './AirportBoundTrait';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyUnspawn } from './interface/NotifyUnspawn';

interface HelipadAircraft {
  name: string;
  airportBoundTrait?: Pick<InstanceType<typeof AirportBoundTrait>, 'preferredAirport'>;
}

interface HelipadPlayer {
  getOwnedObjectsByType(type: ObjectType): HelipadAircraft[];
}

interface HelipadGame {
  rules: { general: { padAircraft: string[] } };
}

interface HelipadObject {
  owner: HelipadPlayer;
}

let __export_HelipadTrait: typeof a;
class a {
  [NotifyOwnerChange.onChange](_object: HelipadObject, player: HelipadPlayer, game: HelipadGame): void {
    this.checkAircraftsForPlayer(player, game);
  }
  [NotifyUnspawn.onUnspawn](object: HelipadObject, game: HelipadGame): void {
    this.checkAircraftsForPlayer(object.owner, game);
  }
  checkAircraftsForPlayer(player: HelipadPlayer, game: HelipadGame): void {
    let padAircraft = game.rules.general.padAircraft;
    var aircraft: HelipadAircraft;
    for (aircraft of player.getOwnedObjectsByType(ObjectType.Aircraft).filter((unit) => padAircraft.includes(unit.name)))
      aircraft.airportBoundTrait && (aircraft.airportBoundTrait.preferredAirport = void 0);
  }
}
__export_HelipadTrait = a;
export { __export_HelipadTrait as HelipadTrait };
