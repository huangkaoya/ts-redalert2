import { pointEquals } from '../../../../util/geometry';
import type { PointLike, RectLike } from '../../../../util/geometry';
import { clamp } from '../../../../util/math';
import { equals } from '../../../../util/array';
import { EventDispatcher } from '../../../../util/event';
import type { EventLike } from '../../../../util/event';
import { isBaseStructure, isTickTank } from '../../../../game/gameobject/tickTank';
import { isBunkeredVehicle } from '../../../../game/gameobject/tankBunker';
import { HealthLevel } from '../../../../game/gameobject/unit/HealthLevel';
import type { MapBounds } from '../../../../game/map/MapBounds';
import type {
  CombatantUnitSelectionHandler,
  UnitSelectionModel,
  UnitSelectionObject,
  UnitSelectionPlayer,
  UnitSelectionUpdate,
} from './UnitSelectionTypes';

interface UnitSelectionWorldScene {
  viewport: RectLike;
}

interface UnitSelectionUiScene {
  get3DObject(): {
    add(object: unknown): void;
    remove(object: unknown): void;
  };
}

interface UnitSelectionEntityIntersectHelper {
  getEntitiesAtScreenBox(box: SelectionBox): { gameObject: UnitSelectionObject }[];
}

interface SelectionBox extends ThreeBox2Like {
  min: PointLike;
  max: PointLike;
  setFromPoints(points: ThreeVector2Like[]): SelectionBox;
}

interface SelectionLine {
  geometry: ThreeLegacyGeometryLike;
  material: ThreeLineBasicMaterialLike;
}

interface UnitSelectionThreeRuntime {
  LineBasicMaterial: new (parameters: {
    color: number;
    transparent: boolean;
    depthTest: boolean;
    depthWrite: boolean;
  }) => ThreeLineBasicMaterialLike;
  Line: new (
    geometry: ThreeLegacyGeometryLike,
    material: ThreeLineBasicMaterialLike,
  ) => SelectionLine;
  Geometry: new () => ThreeLegacyGeometryLike & {
    vertices: { push(...values: ThreeVector3Like[]): number };
  };
  Vector3: new (x?: number, y?: number, z?: number) => ThreeVector3Like;
  Vector2: new (x?: number, y?: number) => ThreeVector2Like;
  Box2: {
    new (): SelectionBox;
    new (min: ThreeVector2Like, max: ThreeVector2Like): SelectionBox;
  };
}

const ThreeRuntime = THREE as never as UnitSelectionThreeRuntime;

export enum QueryType {
  None = 0,
  OnScreen = 1,
  OnMap = 2,
  Veteran = 3,
  Health = 4,
}

export class UnitSelectionHandler implements CombatantUnitSelectionHandler<UnitSelectionObject> {
  private shouldSelectByTypeOnMap: boolean;
  private shouldSelectCombatantsOnMap: boolean;
  private selectVeteranState: number | undefined;
  private selectHealthState: number | undefined;
  private vetNavSelectionSet: UnitSelectionObject[] | undefined;
  private healthNavSelectionSet: UnitSelectionObject[] | undefined;
  private boxSelectOrigin: PointLike | undefined;
  private selectBox: SelectionLine | undefined;
  private _onUserSelectionChange: EventDispatcher<UnitSelectionUpdate<UnitSelectionObject>, UnitSelectionHandler>;
  private _onUserSelectionUpdate: EventDispatcher<UnitSelectionUpdate<UnitSelectionObject>, UnitSelectionHandler>;

  constructor(
    private readonly worldScene: UnitSelectionWorldScene,
    private readonly uiScene: UnitSelectionUiScene,
    private readonly player: UnitSelectionPlayer | undefined,
    private readonly unitSelection: UnitSelectionModel<UnitSelectionObject>,
    private readonly entityIntersectHelper: UnitSelectionEntityIntersectHelper,
    private readonly veteranCap: number,
    private readonly mapBounds?: Pick<MapBounds, 'isWithinBounds' | 'onLocalResize'>,
  ) {
    this.shouldSelectByTypeOnMap = false;
    this.shouldSelectCombatantsOnMap = false;
    this._onUserSelectionChange = new EventDispatcher();
    this._onUserSelectionUpdate = new EventDispatcher();
    this._onUserSelectionChange.subscribe(() => {
      this.shouldSelectByTypeOnMap = false;
      this.shouldSelectCombatantsOnMap = false;
    });
    this._onUserSelectionUpdate.subscribe(() => {
      this.selectVeteranState = undefined;
      this.selectHealthState = undefined;
    });
    this.mapBounds?.onLocalResize.subscribe(this.handleLocalResize);
  }

  get onUserSelectionChange(): EventLike<UnitSelectionUpdate<UnitSelectionObject>, UnitSelectionHandler> {
    return this._onUserSelectionChange.asEvent();
  }

  get onUserSelectionUpdate(): EventLike<UnitSelectionUpdate<UnitSelectionObject>, UnitSelectionHandler> {
    return this._onUserSelectionUpdate.asEvent();
  }

  addToSelection(unit: UnitSelectionObject): void {
    if (!this.canSelect(unit)) return;
    const selected = this.unitSelection.getSelectedUnits();
    const sharesPlayerControl = unit.owner.isControlledBy(this.player) &&
      selected.every((selectedUnit) => selectedUnit.owner.isControlledBy(this.player));
    if (
      selected.length &&
      !sharesPlayerControl
    )
      this.unitSelection.deselectAll();
    this.unitSelection.addToSelection(unit);
  }

  selectSingleUnit(unit: UnitSelectionObject): void {
    if (!this.canSelect(unit)) return;
    const previous = this.unitSelection.getSelectedUnits();
    if (previous.length) this.unitSelection.deselectAll();
    this.unitSelection.addToSelection(unit);
    const event: UnitSelectionUpdate<UnitSelectionObject> = {
      selection: this.unitSelection.getSelectedUnits(),
    };
    if (event.selection.length !== previous.length || event.selection[0] !== previous[0])
      this._onUserSelectionChange.dispatch(this, event);
    this._onUserSelectionUpdate.dispatch(this, event);
  }

  toggleSelection(unit: UnitSelectionObject): void {
    if (!this.canSelect(unit)) return;
    if (this.unitSelection.isSelected(unit)) this.unitSelection.removeFromSelection([unit]);
    else this.addToSelection(unit);
    const event: UnitSelectionUpdate<UnitSelectionObject> = {
      selection: this.unitSelection.getSelectedUnits(),
    };
    this._onUserSelectionChange.dispatch(this, event);
    this._onUserSelectionUpdate.dispatch(this, event);
  }

  deselectAll(): void {
    const event: UnitSelectionUpdate<UnitSelectionObject> = { selection: [] };
    if (this.unitSelection.getSelectedUnits().length) {
      this.unitSelection.deselectAll();
      this._onUserSelectionChange.dispatch(this, event);
    }
    this._onUserSelectionUpdate.dispatch(this, event);
  }

  private selectMultipleUnits(
    units: UnitSelectionObject[],
    { queryType, veteranLevel, healthLevel }: Omit<UnitSelectionUpdate<UnitSelectionObject>, 'selection'>,
    clearSelection = true,
  ): void {
    const previous = this.unitSelection.getSelectedUnits();
    if (clearSelection) this.unitSelection.deselectAll();
    units.forEach((unit) => this.addToSelection(unit));
    const selected = this.unitSelection.getSelectedUnits();
    const event: UnitSelectionUpdate<UnitSelectionObject> = {
      selection: selected,
      queryType,
      veteranLevel,
      healthLevel,
    };
    if (!equals(previous, selected)) this._onUserSelectionChange.dispatch(this, event);
    this._onUserSelectionUpdate.dispatch(this, event);
  }

  getSelectedUnits(): UnitSelectionObject[] {
    return this.unitSelection.getSelectedUnits();
  }

  startBoxSelect(origin: PointLike): void {
    this.boxSelectOrigin = origin;
    this.disposeBoxSelect();
    this.selectBox = this.createSelectBox(this.createBox());
    this.uiScene.get3DObject().add(this.selectBox);
  }

  updateBoxSelect(point: PointLike): void {
    if (!this.boxSelectOrigin) return;
    point = this.clampPointerToWorldViewport(point);
    const box = this.createBox().setFromPoints([
      new THREE.Vector2(this.boxSelectOrigin.x, this.boxSelectOrigin.y),
      new THREE.Vector2(point.x, point.y),
    ]);
    this.selectBox!.geometry.dispose();
    this.selectBox!.geometry = this.createBoxGeometry(box);
  }

  finishBoxSelect(point: PointLike, retainSelection: boolean): boolean {
    if (!this.boxSelectOrigin) return false;
    const origin = this.boxSelectOrigin;
    this.boxSelectOrigin = undefined;
    this.disposeBoxSelect();
    if (pointEquals(point, origin)) return false;
    point = this.clampPointerToWorldViewport(point);
    const box = this.createBox().setFromPoints([
      new THREE.Vector2(origin.x, origin.y),
      new THREE.Vector2(point.x, point.y),
    ]);
    const objects = this.entityIntersectHelper
      .getEntitiesAtScreenBox(box)
      .map((entity) => entity.gameObject)
      .filter((object) => object.isTechno() && this.canSelect(object) && object.owner.isControlledBy(this.player));
    if (!objects.length) return false;
    // Recomp selection_dynamic_prefix: band/box excludes bunkered occupants
    // and enslaved units (SlaveOwner). Single-click still selects slaves.
    const withoutBunker = objects.filter(
      (object) =>
        !isBunkeredVehicle(object as never) &&
        !(object as { slaveOwner?: unknown }).slaveOwner,
    );
    const selected =
      withoutBunker.length === 1
        ? [withoutBunker[0]]
        : withoutBunker.filter((object) => !isBaseStructure(object));
    if (!selected.length) return false;
    this.selectMultipleUnits(selected, { queryType: QueryType.None }, retainSelection);
    return true;
  }

  cancelBoxSelect(): void {
    this.boxSelectOrigin = undefined;
    this.disposeBoxSelect();
  }

  createGroup(groupNum: number): void {
    const selected = this.unitSelection.getSelectedUnits();
    if (selected.some((unit) => !unit.owner.isControlledBy(this.player))) return;
    this.unitSelection.createGroup(groupNum);
  }

  getGroupUnits(groupNum: number): UnitSelectionObject[] {
    return this.unitSelection.getGroupUnits(groupNum).filter((unit) => this.canSelect(unit));
  }

  addGroupToSelection(groupNum: number): void {
    const previous = this.getSelectedUnits();
    this.getGroupUnits(groupNum).forEach((unit) => this.addToSelection(unit));
    const selected = this.getSelectedUnits();
    const event: UnitSelectionUpdate<UnitSelectionObject> = { selection: selected };
    if (!equals(selected, previous)) this._onUserSelectionChange.dispatch(this, event);
    this._onUserSelectionUpdate.dispatch(this, event);
  }

  selectGroup(groupNum: number): void {
    this.selectMultipleUnits(this.getGroupUnits(groupNum), {});
  }

  selectByType(): void {
    const player = this.player ?? this.unitSelection.getSelectedUnits()[0]?.owner;
    if (!player) return;
    const selectedNames = this.getSelectedUnits().reduce((names, unit) => names.add(unit.name), new Set<string>());
    let ownedObjects: UnitSelectionObject[] = [];
    let matchingObjects: UnitSelectionObject[] = [];
    if (!this.shouldSelectByTypeOnMap) {
      ownedObjects = this.getOwnedObjectsOnScreen(player);
      matchingObjects = ownedObjects.filter(
        (object) => this.canSelect(object) && selectedNames.has(object.name) && !isBunkeredVehicle(object as never),
      );
      if (matchingObjects.every((object) => this.unitSelection.isSelected(object))) this.shouldSelectByTypeOnMap = true;
    }
    if (this.shouldSelectByTypeOnMap) {
      ownedObjects = player.getPlayerControlledObjects();
      matchingObjects = ownedObjects.filter(
        (object) => this.canSelect(object) && selectedNames.has(object.name) && !isBunkeredVehicle(object as never),
      );
    }
    const queryType = this.shouldSelectByTypeOnMap ? QueryType.OnMap : QueryType.OnScreen;
    if (matchingObjects.length) this.selectMultipleUnits(matchingObjects, { queryType }, false);
    else if (selectedNames.size) this.selectMultipleUnits([], { queryType });
    this.shouldSelectByTypeOnMap = true;
  }

  selectCombatants(): void {
    const player = this.player ?? this.unitSelection.getSelectedUnits()[0]?.owner;
    if (!player) return;
    const objects = this.shouldSelectCombatantsOnMap
      ? player.getPlayerControlledObjects()
      : this.getOwnedObjectsOnScreen(player);
    const combatants = objects.filter(
      (object) =>
        (object.isUnit() || isTickTank(object)) &&
        this.canSelect(object) &&
        object.rules.isSelectableCombatant &&
        object.attackTrait &&
        !object.rules.harvester &&
        !isBunkeredVehicle(object as never),
    );
    if (combatants.length) {
      this.selectMultipleUnits(combatants, {
        queryType: this.shouldSelectCombatantsOnMap ? QueryType.OnMap : QueryType.OnScreen,
      });
    } else if (this.shouldSelectCombatantsOnMap) {
      this.selectMultipleUnits([], { queryType: QueryType.OnMap });
    } else {
      this.shouldSelectCombatantsOnMap = true;
      this.selectCombatants();
    }
    this.shouldSelectCombatantsOnMap = true;
  }

  selectByVeterancy(): void {
    const player = this.player ?? this.unitSelection.getSelectedUnits()[0]?.owner;
    if (!player) return;
    let veteranLevel: number;
    if (this.selectVeteranState === undefined) {
      veteranLevel = this.veteranCap;
      this.vetNavSelectionSet = this.unitSelection.getSelectedUnits();
      if (!this.vetNavSelectionSet.length)
        this.vetNavSelectionSet = this.getOwnedObjectsOnScreen(player).filter((object) => object.isUnit());
    } else {
      veteranLevel = (this.selectVeteranState - 1 + this.veteranCap + 1) % (this.veteranCap + 1);
    }
    const selectable = this.vetNavSelectionSet!.filter(
      (object) =>
        this.canSelect(object) &&
        !object.isDestroyed &&
        !object.isCrashing &&
        !object.limboData &&
        object.owner.isControlledBy(player),
    );
    this.selectMultipleUnits(
      selectable.filter((object) => object.veteranLevel === veteranLevel),
      { queryType: QueryType.Veteran, veteranLevel: selectable.length ? veteranLevel : undefined },
    );
    this.selectVeteranState = veteranLevel;
  }

  selectByHealth(): void {
    const player = this.player ?? this.unitSelection.getSelectedUnits()[0]?.owner;
    if (!player) return;
    const healthLevelCount = Object.keys(HealthLevel).filter((key) => !isNaN(Number(key))).length;
    let healthLevel: number;
    if (this.selectHealthState === undefined) {
      healthLevel = healthLevelCount - 1;
      this.healthNavSelectionSet = this.unitSelection.getSelectedUnits();
      if (!this.healthNavSelectionSet.length)
        this.healthNavSelectionSet = this.getOwnedObjectsOnScreen(player).filter((object) => object.isUnit());
    } else {
      healthLevel = (this.selectHealthState - 1 + healthLevelCount) % healthLevelCount;
    }
    const selectable = this.healthNavSelectionSet!.filter(
      (object) =>
        this.canSelect(object) &&
        !object.isDestroyed &&
        !object.isCrashing &&
        !object.limboData &&
        object.owner.isControlledBy(player),
    );
    this.selectMultipleUnits(
      selectable.filter((object) => object.healthTrait.level === healthLevel),
      { queryType: QueryType.Health, healthLevel: selectable.length ? healthLevel : undefined },
    );
    this.selectHealthState = healthLevel;
  }

  private getOwnedObjectsOnScreen(player: UnitSelectionPlayer): UnitSelectionObject[] {
    const viewport = this.worldScene.viewport;
    // Preserve the pre-type-convergence screen-box calculation exactly.
    const box = this.createBox(
      new THREE.Vector2(viewport.x, viewport.y),
      new THREE.Vector2(viewport.x + viewport.width - 1, viewport.x + viewport.height - 1),
    );
    return this.entityIntersectHelper
      .getEntitiesAtScreenBox(box)
      .map((entity) => entity.gameObject)
      .filter((object) => object.isTechno() && object.owner.isControlledBy(player));
  }

  private canSelect(object: UnitSelectionObject): boolean {
    return object.rules.selectable &&
      !(object as { locomotorLiftTrait?: { isLifted(): boolean } }).locomotorLiftTrait?.isLifted() &&
      (!this.mapBounds || this.mapBounds.isWithinBounds(object.tile));
  }

  private readonly handleLocalResize = (): void => {
    this.shouldSelectByTypeOnMap = false;
    this.shouldSelectCombatantsOnMap = false;
    this.selectVeteranState = undefined;
    this.selectHealthState = undefined;
    const offMap = this.getSelectedUnits().filter((unit) => !this.canSelect(unit));
    if (!offMap.length) return;
    this.unitSelection.removeFromSelection(offMap);
    this._onUserSelectionChange.dispatch(this, { selection: this.getSelectedUnits() });
  };

  private disposeBoxSelect(): void {
    if (!this.selectBox) return;
    this.uiScene.get3DObject().remove(this.selectBox);
    this.selectBox.geometry.dispose();
    this.selectBox.material.dispose();
    this.selectBox = undefined;
  }

  private clampPointerToWorldViewport(point: PointLike): PointLike {
    const viewport = this.worldScene.viewport;
    return {
      x: clamp(point.x, viewport.x, viewport.x + viewport.width - 1),
      y: clamp(point.y, viewport.y, viewport.y + viewport.height - 1),
    };
  }

  getHash(): number {
    return this.unitSelection.getHash();
  }

  dispose(): void {
    this.mapBounds?.onLocalResize.unsubscribe(this.handleLocalResize);
    this.cancelBoxSelect();
    this._onUserSelectionChange = new EventDispatcher();
    this._onUserSelectionUpdate = new EventDispatcher();
  }

  private createSelectBox(box: SelectionBox): SelectionLine {
    const material = new ThreeRuntime.LineBasicMaterial({
      color: 16777215,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    return new ThreeRuntime.Line(this.createBoxGeometry(box), material);
  }

  private createBoxGeometry(box: SelectionBox): ThreeLegacyGeometryLike {
    const topLeft = { x: box.min.x, y: box.min.y };
    const bottomRight = { x: box.max.x, y: box.max.y };
    const topRight = { x: box.max.x, y: box.min.y };
    const bottomLeft = { x: box.min.x, y: box.max.y };
    const geometry = new ThreeRuntime.Geometry();
    geometry.vertices.push(
      new ThreeRuntime.Vector3(topLeft.x, topLeft.y, 0),
      new ThreeRuntime.Vector3(bottomLeft.x, bottomLeft.y, 0),
      new ThreeRuntime.Vector3(bottomRight.x, bottomRight.y, 0),
      new ThreeRuntime.Vector3(topRight.x, topRight.y, 0),
      new ThreeRuntime.Vector3(topLeft.x, topLeft.y, 0),
    );
    return geometry;
  }

  private createBox(min = new ThreeRuntime.Vector2(), max = new ThreeRuntime.Vector2()): SelectionBox {
    return new ThreeRuntime.Box2(min, max);
  }
}
