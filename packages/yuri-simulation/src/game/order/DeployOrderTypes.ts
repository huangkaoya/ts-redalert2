import type { StanceType } from '../gameobject/infantry/StanceType';
import type { DeploymentAnimation } from '../art/prepareBattleDeploymentAnimations';
import type { DeployerTrait } from '../gameobject/trait/DeployerTrait';
import type { EvacGame, EvacTile, EvacTransport } from '../gameobject/task/EvacuateTransportTaskTypes';
import type { TickTankObject, TickTankRules } from '../gameobject/tickTank';
import type { RangeGameObject, RangeRules, RangeTileOccupation, RangeWeapon } from '../gameobject/unit/RangeHelper';
import type { ShroudTile } from '../map/MapShroud';
import type { Weapon, WeaponGame } from '../Weapon';
import type { WeaponTargetingGame, WeaponTargetingTile } from '../WeaponTargeting';
import type { LandDeploymentMap } from './LandDeployment';
import type {
  MorphIntoGame,
  MorphIntoTarget,
  MorphIntoTile,
  MorphObjectRules,
} from '../gameobject/task/morph/MorphIntoTaskTypes';

/**
 * Deploy order source object.
 * Extends evacuate-transport + morph target facets used by process() branches.
 */
export interface DeployObject extends MorphIntoTarget, TickTankObject, RangeGameObject {
  tile: MorphIntoTile & EvacTile & ShroudTile & WeaponTargetingTile;
  onBridge: boolean;
  stance: StanceType;
  rules: MorphObjectRules & RangeGameObject['rules'] &
    TickTankRules & {
      factory?: boolean;
      gunner?: boolean;
      infantryAbsorb?: boolean;
      unitAbsorb?: boolean;
      speedType?: unknown;
      bunkerable?: boolean;
      deployToLand?: boolean;
      deployingAnim?: string;
      firesPrimaryOnDeploy?: boolean;
    };
  owner: {
    production?: {
      isPrimaryFactory(object: DeployObject): boolean;
      setPrimaryFactory(object: DeployObject): void;
    };
  };
  deployerTrait?: Pick<InstanceType<typeof DeployerTrait>, 'setDeployed' | 'toggleDeployed' | 'isDeployed' | 'landDeploymentFrame'>;
  ammo?: number;
  attackTrait?: { isDisabled(): boolean };
  primaryWeapon?: RangeWeapon & Pick<Weapon, 'fire' | 'getCooldownTicks' | 'rules' | 'targeting'>;
  transportTrait?: EvacTransport['transportTrait'];
  parasiteableTrait?: { isInfested(): boolean; beingBoarded: boolean };
  moveTrait?: { currentWaypoint?: { onBridge: boolean; tile: MorphIntoTile } };
  dockableTrait?: {
    dock?: {
      name?: string;
      rules?: { bunker?: boolean };
      dockTrait?: { undockUnit(unit: object): void };
      tile?: MorphIntoTile & EvacTile;
      getFoundation?(): { width: number; height: number };
    };
  };
  garrisonTrait?: { units: unknown[]; evacuate(game: DeployGame, force: boolean): void };
  isInfantry(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
  isBuilding(): boolean;
  isTerrain(): boolean;
  direction: number;
}

/**
 * Deploy order game: morph placement + evacuate transport.
 * Type intersection merges map facets without redeclaring getConstructionWorker.
 */
export type DeployGame = MorphIntoGame &
  EvacGame & WeaponGame & WeaponTargetingGame & { rules: RangeRules } & {
    deploymentAnimations?: ReadonlyMap<string, DeploymentAnimation>;
    map: MorphIntoGame['map'] & EvacGame['map'] & LandDeploymentMap<DeployObject['tile']> & {
      tileOccupation: RangeTileOccupation;
    };
  };

export type DeployOrderTarget = { obj?: DeployObject };
