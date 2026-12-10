import type { DockableUnit, DockBuilding } from './DockTypes';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyTeleport } from './interface/NotifyTeleport';
import { NotifyUnspawn } from './interface/NotifyUnspawn';

class a {
  dock: DockBuilding | undefined;
  reservedDock: DockBuilding | undefined;
  /**
   * After EmptyBunker undock, keep a ref so Vehicle can linger the pit
   * sandwich while walls-down plays / the hull is still on the foundation.
   */
  lingerBunker: DockBuilding | undefined;

  [NotifyUnspawn.onUnspawn](unit: DockableUnit): void {
    (this.undock(unit), this.reservedDock?.dockTrait.unreserveDockForUnit(unit), (this.lingerBunker = void 0));
  }
  [NotifyOwnerChange.onChange](unit: DockableUnit): void {
    (unit.owner !== this.dock?.owner && this.undock(unit),
      unit.owner !== this.reservedDock?.owner && this.reservedDock?.dockTrait.unreserveDockForUnit(unit));
  }
  [NotifyTeleport.onBeforeTeleport](unit: DockableUnit, _game: unknown, _tile: unknown, preserveDock: boolean): void {
    preserveDock || (this.undock(unit), this.reservedDock?.dockTrait.unreserveDockForUnit(unit), (this.lingerBunker = void 0));
  }
  undock(unit: DockableUnit): void {
    if (this.dock && !this.dock.isDisposed) {
      if (this.dock.rules.bunker) this.lingerBunker = this.dock;
      this.dock.dockTrait.undockUnit(unit);
    }
  }
  clearLingerBunker(): void {
    this.lingerBunker = undefined;
  }
  dispose(): void {
    ((this.dock = void 0), (this.reservedDock = void 0), (this.lingerBunker = void 0));
  }
}
export const DockableTrait: typeof a = a;
