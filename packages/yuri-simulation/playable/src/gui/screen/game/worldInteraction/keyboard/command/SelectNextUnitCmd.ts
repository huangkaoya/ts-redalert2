import { CompositeDisposable } from '../../../../../../util/disposable/CompositeDisposable';
import type { EventLike } from '../../../../../../util/event';
import type { SingleUnitSelectionHandler } from '../../UnitSelectionTypes';
import type { CameraPanController, MapPanningHelper, MapTilePosition } from './CenterCameraTypes';

type SelectNextUnitPlayer = object;
interface SelectNextUnit {
  owner: SelectNextUnitPlayer;
  isSpawned: boolean;
  tile: MapTilePosition & { dx: number; dy: number };
  position: { subCell: number };
  isTechno(): boolean;
  isUnit(): boolean;
}

interface SelectNextUnitPlayerController {
  getOwnedObjects(): SelectNextUnit[];
}

interface SelectNextUnitWorld {
  onObjectSpawned: EventLike<SelectNextUnit>;
}

let __export_SelectNextUnitCmd: typeof SelectNextUnitCmd;
class SelectNextUnitCmd {
  unitSelectionHandler: SingleUnitSelectionHandler<SelectNextUnit>;
  mapPanningHelper: MapPanningHelper;
  cameraPan: CameraPanController;
  player: SelectNextUnitPlayer & SelectNextUnitPlayerController;
  world: SelectNextUnitWorld;
  reverse: boolean;
  unitList: SelectNextUnit[];
  disposables: CompositeDisposable;
  generator: Generator<SelectNextUnit | undefined, never, unknown> | undefined;
  lastSelectionHash: number | undefined;

  constructor(
    unitSelectionHandler: SingleUnitSelectionHandler<SelectNextUnit>,
    mapPanningHelper: MapPanningHelper,
    cameraPan: CameraPanController,
    player: SelectNextUnitPlayer & SelectNextUnitPlayerController,
    world: SelectNextUnitWorld,
  ) {
    ((this.unitSelectionHandler = unitSelectionHandler),
      (this.mapPanningHelper = mapPanningHelper),
      (this.cameraPan = cameraPan),
      (this.player = player),
      (this.world = world),
      (this.reverse = !1),
      (this.unitList = []),
      (this.disposables = new CompositeDisposable()));
    const handleObjectSpawned = (gameObject: SelectNextUnit): void => {
      gameObject.isTechno() && gameObject.isUnit() && gameObject.owner === player && this.unitList.push(gameObject);
    };
    (this.world.onObjectSpawned.subscribe(handleObjectSpawned),
      this.disposables.add(() => this.world.onObjectSpawned.unsubscribe(handleObjectSpawned)));
  }

  getNextUnit(): SelectNextUnit | undefined {
    return (this.generator || (this.generator = this.generate()), this.generator.next().value);
  }

  *generate(): Generator<SelectNextUnit | undefined, never, unknown> {
    for (;;) {
      const units = (this.unitList = this.player
        .getOwnedObjects()
        .filter((unit) => unit.isUnit() && unit.owner === this.player && unit.isSpawned)
        .sort(
          (first, second) =>
            first.tile.dx +
            1e3 * first.tile.dy -
            (second.tile.dx + 1e3 * second.tile.dy) +
            0.1 * (second.position.subCell - first.position.subCell),
        ));
      if (units.length) {
        let unitIndex = this.reverse ? units.length : -1;
        const selectedUnits = this.unitSelectionHandler.getSelectedUnits();
        if (selectedUnits.length > 1 && selectedUnits[0].isUnit()) {
          const selectedUnitIndex = units.indexOf(selectedUnits[0]);
          if (selectedUnitIndex !== -1) {
            // A boundary anchor must wrap before entering the loop; otherwise
            // every outer pass repeats the same exhausted range without yielding.
            const atBoundary = this.reverse ? selectedUnitIndex === 0 : selectedUnitIndex === units.length - 1;
            if (!atBoundary) unitIndex = selectedUnitIndex;
          }
        }
        for (; this.reverse ? 0 <= --unitIndex : ++unitIndex < units.length; ) {
          if (this.unitSelectionHandler.getHash() !== this.lastSelectionHash) {
            this.lastSelectionHash = this.unitSelectionHandler.getHash();
            break;
          }
          const unit = units[unitIndex];
          unit.owner === this.player && unit.isSpawned && (yield unit);
        }
      } else yield void 0;
    }
  }

  setReverse(reverse: boolean): void {
    this.reverse = reverse;
  }

  execute(): void {
    const unit = this.getNextUnit();
    unit &&
      (this.unitSelectionHandler.selectSingleUnit(unit),
      (this.lastSelectionHash = this.unitSelectionHandler.getHash()),
      this.cameraPan.setPan(this.mapPanningHelper.computeCameraPanFromTile(unit.tile.rx, unit.tile.ry)));
  }

  dispose(): void {
    this.disposables.dispose();
  }
}
__export_SelectNextUnitCmd = SelectNextUnitCmd;
export { __export_SelectNextUnitCmd as SelectNextUnitCmd };
