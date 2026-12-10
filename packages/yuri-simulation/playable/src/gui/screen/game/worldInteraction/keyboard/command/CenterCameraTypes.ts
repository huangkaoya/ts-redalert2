import type { MapTilePosition } from '../../../../../../game/map/TileTypes';
import type { CameraPanValue } from '../../../../../../engine/renderable/CameraPan';
import type { MapPanningHelperLike } from '../../../../../../engine/util/MapPanningHelper';
import type { ObjectType } from '../../../../../../engine/type/ObjectType';
import type { UnitSelectionHandler } from '../../UnitSelectionTypes';

export type { MapTilePosition };
export type CenterableUnit = { tile: MapTilePosition };
export type { CameraPanValue };
export type CameraPanController = { setPan(pan: CameraPanValue): void };
export type MapPanningHelper = MapPanningHelperLike;
export type CenterViewSelectionHandler = Pick<UnitSelectionHandler<CenterableUnit>, 'getSelectedUnits'>;
export type CenterGroupSelectionHandler = CenterViewSelectionHandler & {
  selectGroup(groupNum: number): void;
  getGroupUnits(groupNum: number): CenterableUnit[];
};
export type CenterBaseFactory = { centerTile: MapTilePosition };
export type CenterBaseUnit = CenterableUnit & { name: string };
export type CenterBaseRules = { general: { baseUnit: readonly string[] } };
export type CenterBasePlayer = {
  production: { getPrimaryFactory(factoryType: number): CenterBaseFactory | undefined };
  getOwnedObjectsByType(type: ObjectType): CenterBaseUnit[];
};
export type SelectPlayerRef = { value: CenterBasePlayer | undefined };
export type SelectPlayerGame = {
  rules: CenterBaseRules;
  getCombatants(): CenterBasePlayer[];
};
export type SelectGroupSelectionHandler = CenterViewSelectionHandler & {
  selectGroup(groupNum: number): void;
};
export type TargetLinesController = { forceShow(): void };
