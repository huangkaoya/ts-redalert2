import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
import { ZoneType } from '../../gameobject/unit/ZoneType';

type DiscoverTarget = {
  isSpawned?: boolean;
  tile?: object;
  tileElevation?: number;
  zone?: ZoneType;
};

type DiscoverGame = {
  localPlayer?: object;
  mapShroudTrait: {
    getPlayerShroud(player: object): { isShrouded(tile: object, elevation?: number): boolean } | undefined;
  };
};

export class DiscoveredByPlayerCondition extends TriggerCondition<TriggerEventRef, TriggerConditionRef, never, DiscoverTarget> {
  check(game: DiscoverGame): DiscoverTarget[] {
    if (!game.localPlayer) return [];
    const shroud = game.mapShroudTrait.getPlayerShroud(game.localPlayer);
    if (!shroud) return [];
    return this.targets.filter((target) => {
      if (target.isSpawned === false) return false;
      const tile = target.tile ?? target;
      // Aircraft and jumpjets are discovered by their logical map cell. Their
      // visual flight height shifts the projected sprite several shroud cells
      // up-left and must not make a nearby tagged unit undiscoverable. Ground,
      // bridge, and high-ground objects retain elevation-aware visibility.
      const elevation = target.zone === ZoneType.Air ? 0 : target.tileElevation;
      return !shroud.isShrouded(tile, elevation);
    });
  }
}
