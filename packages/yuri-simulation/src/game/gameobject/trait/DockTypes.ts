/** The shared map-coordinate surface used by every docking implementation. */
export interface DockTile {
  rx: number;
  ry: number;
  z?: number;
  onBridgeLandType?: unknown;
}

/** A dock location relative to the owning building, in world coordinates. */
export interface DockOffset {
  x: number;
  z: number;
}

export interface DockOwner {}

export interface DockableUnit {
  owner: DockOwner;
}

/**
 * Public contract of DockTrait.  Tasks, locomotors, chrono effects and the
 * airport selector all deliberately use this one contract rather than
 * maintaining subtly different copies of the same docking API.
 */
export interface DockManager<Unit = DockableUnit, Tile extends DockTile = DockTile, Offset extends DockOffset = DockOffset> {
  getFirstAvailableDockNumber(): number | undefined;
  getAvailableDockCount(): number;
  getFirstEmptyDockNumber(): number | undefined;
  getDockOffset(dockNumber: number): Offset;
  getDockTile(dockNumber: number): Tile;
  getDockNumberByTile(tile: Tile): number | undefined;
  getAllDockTiles(): Tile[];
  isValidUnitForDock(unit: Unit): boolean;
  dockUnitAt(unit: Unit, dockNumber: number): void;
  undockUnitAt(dockNumber: number): void;
  undockUnit(unit: Unit): void;
  isDocked(unit: Unit): boolean;
  hasDockedUnits(): boolean;
  getDockedUnits(): Unit[];
  reserveDockAt(unit: Unit, dockNumber: number): void;
  unreserveDockAt(dockNumber: number): void;
  unreserveDockForUnit(unit: Unit): void;
  hasReservedDockForUnit(unit: Unit): boolean;
  hasReservedDockAt(dockNumber: number): boolean;
  getReservedDockForUnit(unit: Unit): number | undefined;
}

export interface DockBuilding<Unit = DockableUnit, Tile extends DockTile = DockTile, Offset extends DockOffset = DockOffset> {
  owner: DockOwner;
  isDisposed: boolean;
  dockTrait: DockManager<Unit, Tile, Offset>;
  /** Building rules surface used by dock / sell / repair / tank bunker checks. */
  rules: {
    unitSell?: boolean;
    naval?: boolean;
    unitRepair?: boolean;
    bunker?: boolean;
  };
  tankBunkerTrait?: {
    bunkerDamageMultiplier: number;
    bunkerRofMultiplier: number;
    bunkerWeaponRangeBonus: number;
  };
}
