import type { DockManager } from './DockTypes';
import type { DockTarget, DockTraitLike } from '../task/MoveToDockTaskTypes';

/**
 * Airport building duck — extends {@link DockTarget} so WingedLocomotor /
 * MoveToDockTask share one surface (no castBridge).
 */
export interface AirportBuilding extends DockTarget {
  id: number;
  isDestroyed: boolean;
  airSpawnTrait?: { storeAircraft(unit: object, game: object): void };
  dockTrait?: DockTraitLike & {
    getAvailableDockCount(): number;
    isDocked(unit: object): boolean;
  } & Pick<DockManager, 'getAvailableDockCount'>;
  isUnit(): boolean;
  onBridge: boolean;
  tileElevation: number;
}

export interface AirportBoundObject {
  owner: { buildings: Iterable<AirportBuilding> };
}

let __export_AirportBoundTrait: typeof i;
class i {
  airportNames: string[];
  declare preferredAirport?: AirportBuilding;

  constructor(airportNames: string[]) {
    this.airportNames = airportNames;
  }
  findAvailableAirport(object: AirportBoundObject): AirportBuilding | undefined {
    return [...object.owner.buildings].find(
      (building) => building.dockTrait && this.airportNames.includes(building.name) && 0 < building.dockTrait.getAvailableDockCount(),
    );
  }
}
__export_AirportBoundTrait = i;
export { __export_AirportBoundTrait as AirportBoundTrait };
