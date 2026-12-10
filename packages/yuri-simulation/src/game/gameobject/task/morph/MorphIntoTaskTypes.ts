import type { ObjectType } from '../../../../engine/type/ObjectType';
import type { MapTilePosition } from '../../../map/TileTypes';
import type { BuildStatus } from '../../Building';
import type { ArmedGameRules } from '../../trait/ArmedTrait';
import type { TntChargeState } from '../../trait/TntChargeTrait';
import type { VeteranAbilityGame, VeteranObject, VeteranTransferSource } from '../../trait/VeteranTrait';
import type { VeteranLevel } from '../../unit/VeteranLevel';
import type { TaskTarget } from '../system/Task';
import type { PackBuildingGame } from './PackBuildingTaskTypes';

/** Unique tile identity for morph placement / spawn. */
export type MorphIntoTile = MapTilePosition;

/** Rules names used by deploy / undeploy morph subclasses. */
export interface MorphObjectRules {
  deploysInto?: string;
  undeploysInto?: string;
}

/** Veteran identity copied across DeploysInto / UndeploysInto. */
export interface MorphVeteranTrait extends VeteranTransferSource {
  setVeteranLevel(level: VeteranLevel): void;
  applyVeteranAbilities(object: VeteranObject, game: VeteranAbilityGame): void;
  transferFrom(source: VeteranTransferSource, game: VeteranAbilityGame): void;
}

/** Ivan bomb identity copied across DeploysInto / UndeploysInto. */
export interface MorphTntChargeTrait {
  hasCharge(): boolean;
  adoptCharge(state: TntChargeState): void;
  transferTo(destination: MorphTntChargeTrait): void;
}

/** Rules object returned by `game.rules.getObject` for morph targets. */
export interface MorphIntoObject {
  name: string;
  type: ObjectType;
  primary: string | undefined;
  constructionYard?: boolean;
}

/**
 * Morph source / replacement unit or building.
 * DeployInto / UndeployInto override `onStart` against this same target surface.
 */
export interface MorphIntoTarget extends TaskTarget {
  name: string;
  art: { foundationCenter: { x: number; y: number } };
  buildStatus: BuildStatus;
  dispose(): void;
  direction: number;
  healthTrait: { health: number };
  isBuilding(): boolean;
  isVehicle(): boolean;
  mindControllableTrait?: { getController(): object | undefined };
  owner: unknown;
  parasiteableTrait?: { beingBoarded: boolean; isInfested(): boolean };
  purchaseValue: unknown;
  replacedBy: MorphIntoTarget | undefined;
  rules: MorphObjectRules;
  tile: MorphIntoTile;
  tntChargeTrait?: MorphTntChargeTrait;
  veteranTrait?: MorphVeteranTrait;
  slaveMinerTrait?: {
    transferFrom(
      other: NonNullable<MorphIntoTarget['slaveMinerTrait']>,
      newMaster?: MorphIntoTarget,
    ): void;
  };
  unitOrderTrait: {
    addTask(task: unknown): void;
    getTasks(): unknown[];
  };
}

/**
 * Game facet for {@link MorphIntoTask}.
 * Extends {@link PackBuildingGame} so pack-child construction is first-class.
 * Includes `rules.getObject` for DeployInto / UndeployInto subclasses.
 */
export interface MorphIntoGame extends PackBuildingGame {
  addObjectTrait(object: VeteranObject, trait: object): void;
  createUnitForPlayer(object: MorphIntoObject, owner: unknown): MorphIntoTarget;
  events: { dispatch(event: unknown): void };
  getConstructionWorker(owner: unknown): {
    canPlaceAt(
      name: string,
      tile: MorphIntoTile,
      options: { ignoreAdjacent?: boolean; ignoreObjects?: MorphIntoTarget[]; ignoreShroud?: boolean },
    ): boolean;
    placeAt(name: string, tile: MorphIntoTile): MorphIntoTarget[];
  };
  getUnitSelection(): {
    addToSelection(object: MorphIntoTarget): void;
    addUnitsToGroup(group: number, objects: MorphIntoTarget[], append: boolean): void;
    getOrCreateSelectionModel(object: MorphIntoTarget): { getControlGroupNumber(): number | undefined };
    isSelected(object: MorphIntoTarget): boolean;
  };
  map: { tiles: { getByMapCoords(rx: number, ry: number): MorphIntoTile | undefined } };
  rules: Omit<PackBuildingGame['rules'] & ArmedGameRules, 'getObject' | 'general'> & {
    getObject(name: string, type: ObjectType): MorphIntoObject;
    general: PackBuildingGame['rules']['general'] & ArmedGameRules['general'] & { cloakDelay: number };
  };
  spawnObject(object: MorphIntoTarget, tile: MorphIntoTile): void;
  unspawnObject(object: MorphIntoTarget): void;
}
