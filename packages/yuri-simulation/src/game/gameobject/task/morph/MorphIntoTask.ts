import { ObjectType } from '../../../../engine/type/ObjectType';
import { ObjectMorphEvent } from '../../../event/ObjectMorphEvent';
import { BuildStatus } from '../../Building';
import { MoveTask } from '../move/MoveTask';
import { Task } from '../system/Task';
import { TurnTask } from '../TurnTask';
import { PackBuildingTask } from './PackBuildingTask';
import type { MorphIntoGame, MorphIntoObject, MorphIntoTarget } from './MorphIntoTaskTypes';

export type { MorphIntoGame, MorphIntoObject, MorphIntoTarget } from './MorphIntoTaskTypes';

export class MorphIntoTask extends Task<MorphIntoTarget> {
  morphInto: MorphIntoObject | undefined;

  constructor(public game: MorphIntoGame, private readonly placement: { ignoreShroud?: boolean } = {}) {
    super();
  }

  onStart(target: MorphIntoTarget): void {
    if (!this.morphInto) throw new Error('morphInto not set');
    if (
      target.isBuilding() &&
      target.buildStatus !== BuildStatus.BuildDown &&
      this.morphInto.type !== ObjectType.Building
    ) {
      this.children.push(new PackBuildingTask(this.game));
    }
    if (target.isVehicle() && this.morphInto.type === ObjectType.Building) {
      this.children.push(new TurnTask(180));
    }
  }

  onTick(target: MorphIntoTarget): boolean {
    if (!this.morphInto) throw new Error('morphInto not set');
    const selection = this.game.getUnitSelection();
    const selected = selection.isSelected(target);
    const group = selection.getOrCreateSelectionModel(target).getControlGroupNumber();
    const object = this.morphInto;
    let replacement: MorphIntoTarget;
    if (object.type === ObjectType.Building) {
      if (target.isVehicle() && target.parasiteableTrait?.isInfested() && !target.parasiteableTrait.beingBoarded) {
        return true;
      }
      const tile = target.tile;
      const worker = this.game.getConstructionWorker(target.owner);
      if (!worker.canPlaceAt(object.name, tile, { ...this.placement, ignoreAdjacent: true, ignoreObjects: [target] })) {
        return true;
      }
      this.game.unspawnObject(target);
      target.dispose();
      [replacement] = worker.placeAt(object.name, tile);
    } else {
      const tasks = target.unitOrderTrait.getTasks().filter((task) => task instanceof MoveTask);
      this.game.unspawnObject(target);
      target.dispose();
      replacement = this.game.createUnitForPlayer(object, target.owner);
      replacement.direction = 180;
      const center = target.art.foundationCenter;
      this.game.spawnObject(
        replacement,
        this.game.map.tiles.getByMapCoords(target.tile.rx + center.x, target.tile.ry + center.y)!,
      );
      tasks.forEach((task) => replacement.unitOrderTrait.addTask(task));
    }
    transferMorphIdentity(target, replacement, this.game);
    target.replacedBy = replacement;
    if (selected) selection.addToSelection(replacement);
    if (group !== undefined) selection.addUnitsToGroup(group, [replacement], false);
    this.game.events.dispatch(new ObjectMorphEvent(target, replacement));
    return true;
  }
}

function transferMorphIdentity(source: MorphIntoTarget, destination: MorphIntoTarget, game: MorphIntoGame): void {
  destination.healthTrait.health = source.healthTrait.health;
  destination.purchaseValue = source.purchaseValue;
  if (source.veteranTrait && destination.veteranTrait) {
    destination.veteranTrait.transferFrom(source.veteranTrait, game);
  }
  if (source.tntChargeTrait?.hasCharge() && destination.tntChargeTrait) {
    source.tntChargeTrait.transferTo(destination.tntChargeTrait);
  }
  // YR Slave Miner: manager hand-off on DeployInto / UndeploysInto.
  if (source.slaveMinerTrait && destination.slaveMinerTrait) {
    destination.slaveMinerTrait.transferFrom(source.slaveMinerTrait, destination);
  }
}
