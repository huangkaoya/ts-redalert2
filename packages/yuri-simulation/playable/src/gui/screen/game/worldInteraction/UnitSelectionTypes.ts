import type { EventLike } from '../../../../util/event';

export interface UnitSelectionUpdate<Unit = unknown> {
  selection: Unit[];
  queryType?: number;
  veteranLevel?: number;
  healthLevel?: number;
}

export interface UnitSelectionHandler<Unit = unknown> {
  onUserSelectionChange: EventLike<UnitSelectionUpdate<Unit>>;
  onUserSelectionUpdate: EventLike<UnitSelectionUpdate<Unit>>;
  getSelectedUnits(): Unit[];
}

export interface UnitSelectionRules {
  selectable: boolean;
  isSelectableCombatant: boolean;
  harvester: boolean;
  isLightpost: boolean;
  tickTank?: boolean;
}

export interface UnitSelectionObject {
  id: number;
  name: string;
  owner: UnitSelectionPlayer;
  rules: UnitSelectionRules;
  tile: {
    rx: number;
    ry: number;
    z: number;
    dx: number;
    dy: number;
  };
  position: {
    subCell: number;
    worldPosition: ThreeVector3Like;
    onPositionChange: EventLike<{ tileChanged: boolean }>;
  };
  attackTrait: unknown;
  healthTrait: { level: number };
  veteranLevel: number;
  isDestroyed: boolean;
  isCrashing: boolean;
  isSpawned: boolean;
  limboData: unknown;
  zone: import('../../../../game/gameobject/unit/ZoneType').ZoneType;
  isTechno(): this is this & import('../../../../engine/RenderableManagerTypes').RenderableTechno;
  isUnit(): boolean;
  isBuilding(): boolean;
}

export interface UnitSelectionPlayer {
  getOwnedObjects(): UnitSelectionObject[];
  getPlayerControlledObjects(): UnitSelectionObject[];
  isControlledBy(controller: UnitSelectionPlayer | undefined): boolean;
}

export interface UnitSelectionModel<Unit> {
  getSelectedUnits(): Unit[];
  addToSelection(unit: Unit): void;
  removeFromSelection(units: Iterable<Unit>): void;
  deselectAll(): void;
  isSelected(unit: Unit): boolean;
  createGroup(groupNum: number): void;
  getGroupUnits(groupNum: number): Unit[];
  addGroupToSelection(groupNum: number): void;
  selectGroup(groupNum: number): void;
  getHash(): number;
}

export type SingleUnitSelectionHandler<Unit> = UnitSelectionHandler<Unit> & {
  selectSingleUnit(unit: Unit): void;
  getHash(): number;
};

export type InteractiveUnitSelectionHandler<Unit> = UnitSelectionHandler<Unit> & {
  selectByType(): void;
  selectSingleUnit(unit: Unit): void;
  toggleSelection(unit: Unit): void;
};

export type CombatantUnitSelectionHandler<Unit> = InteractiveUnitSelectionHandler<Unit> & {
  addGroupToSelection(groupNum: number): void;
  createGroup(groupNum: number): void;
  getGroupUnits(groupNum: number): Unit[];
  selectByHealth(): void;
  selectByVeterancy(): void;
  selectCombatants(): void;
  selectGroup(groupNum: number): void;
};

export type SelectByTypeSelectionHandler = Pick<UnitSelectionHandler, 'onUserSelectionUpdate'> & {
  selectByType(): void;
};
