import { Coords } from '../../Coords';
import * as MoveToDockTaskModule from '../task/MoveToDockTask';
import type { DockFoundation, DockTarget, DockTraitLike, MoveToDockGame } from '../task/MoveToDockTaskTypes';
import { MoveTask } from '../task/move/MoveTask';
import { CallbackTask } from '../task/system/CallbackTask';
import { TaskGroup } from '../task/system/TaskGroup';
import { isNotNullOrUndefined } from '../../../util/typeGuard';
import { MovementZone } from '../../type/MovementZone';
import { canEnterTankBunker, type TankBunkerCandidate } from '../tankBunker';
import { DockableTrait } from './DockableTrait';
import type { DockBuilding, DockManager, DockOffset, DockOwner, DockTile, DockableUnit as SharedDockableUnit } from './DockTypes';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifySell } from './interface/NotifySell';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';

interface DockPlayer extends DockOwner {
  buildings?: Iterable<DockReplacementBuilding>;
}

interface DockReplacementBuilding {
  helipadTrait?: unknown;
  dockTrait?: { getAvailableDockCount(): number };
}

interface DockUnit extends SharedDockableUnit, TankBunkerCandidate {
  name: string;
  owner: DockPlayer;
  tile: DockTile;
  isDestroyed: boolean;
  isSpawned: boolean;
  position: {
    moveToLeptons(position: Pick<ThreeVector2Like, 'x' | 'y'>, allowPlaceholder?: boolean): void;
  };
  rules: TankBunkerCandidate['rules'] & {
    balloonHover: boolean;
    dock: string[];
    movementZone: MovementZone;
    naval: boolean;
  };
  traits: {
    find(key: typeof DockableTrait): InstanceType<typeof DockableTrait> | undefined;
    get(key: typeof DockableTrait): InstanceType<typeof DockableTrait>;
  };
  unitOrderTrait: {
    addTask(task: unknown): void;
  };
  crashableTrait?: {
    crash(context: { player: DockPlayer }): void;
  };
  isVehicle(): boolean;
  isAircraft(): boolean;
}

/** Aligns with {@link DockTarget} so MoveToDockTask construction needs no cast. */
interface DockHost extends DockBuilding<DockUnit, DockTile, DockOffset>, DockTarget {
  name: string;
  isSpawned: boolean;
  owner: DockPlayer;
  tile: DockTile;
  position: {
    getMapPosition(): ThreeVector2Like | undefined;
  };
  rules: {
    naval?: boolean;
    unitRepair?: boolean;
    unitSell?: boolean;
    bunker?: boolean;
  };
  tankBunkerTrait?: {
    bunkerDamageMultiplier: number;
    bunkerRofMultiplier: number;
    bunkerWeaponRangeBonus: number;
  };
  warpedOutTrait: {
    isActive(): boolean;
  };
  helipadTrait?: unknown;
  unitRepairTrait?: unknown;
  dockTrait: DockManager<DockUnit, DockTile, DockOffset> & DockTraitLike;
  getFoundation(): DockFoundation;
}

interface DockTiles {
  getByMapCoords(rx: number, ry: number): DockTile | undefined;
  getPlaceholderTile(rx: number, ry: number): DockTile;
}

export type { DockTiles };

interface DockGame extends MoveToDockGame {
  destroyObject(unit: DockUnit, context: unknown, source?: unknown): void;
  changeObjectOwner(unit: DockUnit, owner: DockPlayer): void;
  sellTrait: {
    sell(unit: DockUnit): void;
  };
}

interface DockDamageContext {
  weapon?: {
    warhead: {
      rules: {
        temporal: boolean;
      };
    };
  };
}

/** MoveToDockTask ↔ DockTrait cycle: lazy namespace read; typed export const needs no castBridge. */
const getMoveToDockTask = () => MoveToDockTaskModule.MoveToDockTask;

function createMoveToDockTask(game: DockGame, target: DockHost): unknown {
  return new (getMoveToDockTask())(game, target);
}

function createMoveTask(game: DockGame, tile: DockTile): MoveTask {
  return new MoveTask(game, tile, !1);
}

let __export_DockTrait: typeof m;
class m implements DockManager<DockUnit, DockTile, DockOffset> {
  declare building: DockHost | undefined;
  declare readonly tiles: DockTiles;
  declare readonly numberOfDocks: number;
  declare readonly dockingOffsets: DockOffset[];
  declare readonly ticksWhenWarpedOut: boolean;
  declare readonly unitsByDockNumber: Array<DockUnit | undefined>;
  declare readonly reservedDocks: Array<DockUnit | undefined>;
  declare dockTiles: DockTile[];
  private occupancyListeners?: Set<() => void>;

  constructor(building: DockHost, tiles: DockTiles, numberOfDocks: number, dockingOffsets: DockOffset[]) {
    ((this.building = building),
      (this.tiles = tiles),
      (this.numberOfDocks = numberOfDocks),
      (this.dockingOffsets = dockingOffsets),
      (this.ticksWhenWarpedOut = !0),
      (this.unitsByDockNumber = new Array(numberOfDocks).fill(void 0)),
      (this.reservedDocks = new Array(numberOfDocks).fill(void 0)));
  }
  [NotifySpawn.onSpawn](): void {
    this.dockTiles = [];
    for (let dockNumber = 0; dockNumber < this.numberOfDocks; dockNumber++) {
      const dockTile = this.findDockTile(dockNumber);
      this.dockTiles[dockNumber] = dockTile;
    }
  }
  [NotifyUnspawn.onUnspawn](): void {
    for (let dockNumber = 0; dockNumber < this.numberOfDocks; dockNumber++) this.unreserveDockAt(dockNumber);
  }
  [NotifyTick.onTick](): void {
    for (let dockNumber = 0; dockNumber < this.numberOfDocks; dockNumber++) {
      const unit = this.unitsByDockNumber[dockNumber];
      unit && unit.tile !== this.getDockTile(dockNumber) && this.undockUnit(unit);
    }
  }
  [NotifyDestroy.onDestroy](building: DockHost, game: DockGame, damageContext?: DockDamageContext, source?: unknown): void {
    const destroyDockedUnits = (building.rules.unitRepair || building.helipadTrait) && !building.rules.naval && !damageContext?.weapon?.warhead.rules.temporal;
    if (destroyDockedUnits)
      for (const unit of this.unitsByDockNumber)
        unit && !unit.isDestroyed && (destroyDockedUnits ? game.destroyObject(unit, damageContext, source) : this.undockUnit(unit));
  }
  [NotifySell.onSell](building: DockHost, game: DockGame): void {
    if (building.helipadTrait && this.hasDockedUnits()) {
      const replacementDocks: DockHost[] = [];
      let replacementDockIndex = 0;
      for (const replacement of [...(building.owner.buildings ?? [])].filter(
        (candidate): candidate is DockReplacementBuilding & DockHost =>
          !!candidate.helipadTrait &&
          !!(candidate.dockTrait?.getAvailableDockCount() ?? !1) &&
          candidate !== building,
      )) {
        let availableDockCount = replacement.dockTrait?.getAvailableDockCount() ?? 0;
        for (; 0 < availableDockCount && replacementDockIndex < this.unitsByDockNumber.length; )
          (replacementDocks.push(replacement), availableDockCount--, replacementDockIndex++);
        if (replacementDockIndex === this.unitsByDockNumber.length) break;
      }
      replacementDockIndex = 0;
      for (const unit of this.unitsByDockNumber)
        (unit &&
          (replacementDocks[replacementDockIndex]
            ? unit.unitOrderTrait.addTask(createMoveToDockTask(game, replacementDocks[replacementDockIndex]))
            : unit.unitOrderTrait.addTask(
                new TaskGroup<DockUnit>(
                  createMoveTask(game, unit.tile),
                  new CallbackTask<DockUnit>((aircraft) => {
                    aircraft.crashableTrait
                      ? aircraft.crashableTrait.crash({
                          player: building.owner,
                        })
                      : game.destroyObject(aircraft, {
                          player: building.owner,
                        });
                  }),
                ).setCancellable(!1),
              )),
          replacementDockIndex++);
    } else {
      const sellingUnitRepair = building.rules.unitRepair && !building.rules.naval;
      for (const unit of this.unitsByDockNumber) unit && (sellingUnitRepair ? game.sellTrait.sell(unit) : this.undockUnit(unit));
    }
  }
  [NotifyOwnerChange.onChange](building: DockHost, _previousOwner: DockPlayer, game: DockGame): void {
    for (const unit of this.unitsByDockNumber) {
      // A completed dock is this runtime's RadioLink equivalent: dockUnitAt
      // records both the host slot and the unit's reciprocal `dock` pointer.
      // `reservedDocks` only contains units travelling towards this host and
      // must never make them follow a building ownership change.
      if (unit?.traits.find(DockableTrait)?.dock === building) game.changeObjectOwner(unit, building.owner);
    }
  }
  getFirstAvailableDockNumber(): number | undefined {
    if (!this.building?.warpedOutTrait.isActive()) {
      const dockNumber = this.unitsByDockNumber.findIndex((unit, index) => !unit && !this.reservedDocks[index]);
      if (-1 !== dockNumber) return dockNumber;
    }
  }
  getAvailableDockCount(): number {
    return this.building?.warpedOutTrait.isActive()
      ? 0
      : this.unitsByDockNumber.filter((unit, index) => !unit && !this.reservedDocks[index]).length;
  }
  getFirstEmptyDockNumber(): number | undefined {
    if (!this.building?.warpedOutTrait.isActive()) {
      const dockNumber = this.unitsByDockNumber.findIndex((unit) => !unit);
      if (-1 !== dockNumber) return dockNumber;
    }
  }
  getDockOffset(dockNumber: number): DockOffset {
    if (dockNumber > this.numberOfDocks - 1) throw new RangeError(`Index ${dockNumber} exceeds available docks (${this.numberOfDocks})`);
    return this.dockingOffsets[dockNumber];
  }
  getDockTile(dockNumber: number): DockTile {
    if (dockNumber > this.numberOfDocks - 1) throw new RangeError(`Index ${dockNumber} exceeds available docks (${this.numberOfDocks})`);
    return this.dockTiles[dockNumber];
  }
  onOccupancyChange(listener: () => void): () => void {
    const listeners = this.occupancyListeners ??= new Set();
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  getDockNumberByTile(tile: DockTile): number | undefined {
    const dockNumber = this.dockTiles.indexOf(tile);
    if (-1 !== dockNumber) return dockNumber;
  }
  getAllDockTiles(): DockTile[] {
    return [...this.dockTiles];
  }
  findDockTile(dockNumber: number): DockTile {
    if (dockNumber > this.numberOfDocks - 1) throw new RangeError(`Index ${dockNumber} exceeds available docks (${this.numberOfDocks})`);
    const position = this.building!.position.getMapPosition();
    if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y))
      throw new Error(`Docking offset ${dockNumber} is invalid for object "${this.building!.name}"`);
    // Tank bunker artmd DockingOffset0=-1,-1 is unused; native UpdateBunker
    // force-tracks onto the foundation. Building.getMapPosition already includes
    // foundationCenterOffset, so the dock cell is the tile that contains that
    // geometric center (2x2 → SE cell of the footprint).
    if (this.building!.rules.bunker) {
      const rx = Math.floor(position.x / Coords.LEPTONS_PER_TILE);
      const ry = Math.floor(position.y / Coords.LEPTONS_PER_TILE);
      return this.tiles.getByMapCoords(rx, ry) ?? this.tiles.getPlaceholderTile(rx, ry);
    }
    const offset = this.getDockOffset(dockNumber);
    if (!offset || !Number.isFinite(offset.x) || !Number.isFinite(offset.z))
      throw new Error(`Docking offset ${dockNumber} is invalid for object "${this.building!.name}"`);
    const rx = Math.floor((position.x + offset.x) / Coords.LEPTONS_PER_TILE);
    const ry = Math.floor((position.y + offset.z) / Coords.LEPTONS_PER_TILE);
    // RA2 docking cells live in the fixed map-coordinate grid, not only in
    // the scenario's populated isometric diamond.  Campaign maps can place a
    // valid helipad slot just outside that diamond (SOV01 AMRADR slot 5 is
    // cell 199,102).  Preserve the distinct coordinate through a placeholder;
    // Winged locomotion explicitly supports out-of-bounds dock targets.
    return this.tiles.getByMapCoords(rx, ry) ?? this.tiles.getPlaceholderTile(rx, ry);
  }
  /**
   * BuildingClass QueryCanEnter (gamemd 0x43C2F8) for the kinds of building
   * that hold a dock. The refusals every kind shares come first; a Tank
   * Bunker then answers for itself, ahead of UnitRepair.
   */
  isValidUnitForDock(unit: DockUnit): boolean {
    const building = this.building!;
    const rules = unit.rules;
    if (rules.movementZone !== MovementZone.Amphibious && building.rules.naval !== rules.naval) return false;
    if (rules.balloonHover) return false;
    if (building.rules.bunker) return unit.isVehicle() && canEnterTankBunker(unit);
    if (building.rules.unitRepair && unit.isVehicle()) return true;
    return rules.dock.includes(building.name) && !(unit.isAircraft() && !building.helipadTrait);
  }
  dockUnitAt(unit: DockUnit, dockNumber: number): void {
    if (dockNumber > this.numberOfDocks - 1) throw new RangeError(`Index ${dockNumber} exceeds available docks (${this.numberOfDocks})`);
    if (this.unitsByDockNumber[dockNumber]) throw new Error('Another unit is already docked at dock #' + dockNumber);
    const dockableTrait = unit.traits.find(DockableTrait);
    if (!dockableTrait) throw new Error(`Unit "${unit.name}" cannot be docked to ` + this.building!.name);
    ((this.unitsByDockNumber[dockNumber] = unit), (dockableTrait.dock = this.building!));
    // Snap bunkered vehicles to the foundation geometric center (building map
    // position). Teleport/path only land on the dock *tile* center, which for
    // a 2x2 footprint sits a half-tile toward the NW corner of the pit.
    if (this.building!.rules.bunker) {
      const center = this.building!.position.getMapPosition();
      if (center) unit.position.moveToLeptons(center);
    }
    this.occupancyListeners?.forEach((listener) => listener());
  }
  undockUnitAt(dockNumber: number): void {
    if (dockNumber > this.numberOfDocks - 1) throw new RangeError(`Index ${dockNumber} exceeds available docks (${this.numberOfDocks})`);
    const unit = this.unitsByDockNumber[dockNumber];
    if (!unit) return;
    const dockable = unit.traits.get(DockableTrait);
    // EmptyBunker undock clears the link before walls-down finishes; linger
    // keeps the Vehicle pit sandwich until the hull leaves / walls idle.
    if (this.building?.rules.bunker) dockable.lingerBunker = this.building;
    ((this.unitsByDockNumber[dockNumber] = void 0), (dockable.dock = void 0));
    this.occupancyListeners?.forEach((listener) => listener());
  }
  undockUnit(unit: DockUnit): void {
    const dockNumber = this.unitsByDockNumber.indexOf(unit);
    -1 !== dockNumber && this.undockUnitAt(dockNumber);
  }
  isDocked(unit: DockUnit): boolean {
    return this.unitsByDockNumber.includes(unit);
  }
  hasDockedUnits(): boolean {
    return !!this.unitsByDockNumber.find((unit) => unit);
  }
  getDockedUnits(): DockUnit[] {
    return this.unitsByDockNumber.filter(isNotNullOrUndefined);
  }
  reserveDockAt(unit: DockUnit, dockNumber: number): void {
    if (dockNumber > this.numberOfDocks - 1) throw new RangeError(`Index ${dockNumber} exceeds available docks (${this.numberOfDocks})`);
    if (this.reservedDocks[dockNumber]) throw new Error(`Dock #${dockNumber} is already reserved by ` + this.reservedDocks[dockNumber]!.name);
    ((this.reservedDocks[dockNumber] = unit).traits.get(DockableTrait).reservedDock?.dockTrait.unreserveDockForUnit(unit),
      (unit.traits.get(DockableTrait).reservedDock = this.building!));
  }
  unreserveDockAt(dockNumber: number): void {
    if (dockNumber > this.numberOfDocks - 1) throw new RangeError(`Index ${dockNumber} exceeds available docks (${this.numberOfDocks})`);
    const unit = this.reservedDocks[dockNumber];
    unit && ((this.reservedDocks[dockNumber] = void 0), (unit.traits.get(DockableTrait).reservedDock = void 0));
  }
  unreserveDockForUnit(unit: DockUnit): void {
    const dockNumber = this.reservedDocks.indexOf(unit);
    -1 !== dockNumber && this.unreserveDockAt(dockNumber);
  }
  hasReservedDockForUnit(unit: DockUnit): boolean {
    return !!this.reservedDocks.includes(unit);
  }
  hasReservedDockAt(dockNumber: number): boolean {
    return !!this.reservedDocks[dockNumber];
  }
  getReservedDockForUnit(unit: DockUnit): number | undefined {
    const dockNumber = this.reservedDocks.indexOf(unit);
    if (-1 !== dockNumber) return dockNumber;
  }
  dispose(): void {
    this.building = void 0;
  }
}
__export_DockTrait = m;
export { __export_DockTrait as DockTrait };
