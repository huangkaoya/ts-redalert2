import { Engine } from '../engine/Engine';
import { ObjectType } from '../engine/type/ObjectType';
import { canAbsorbScriptCommandHouse, isCampaignSessionFromGameOpts, requireHouseAiFamily } from './ai/AiControlPolicy';
import type { NativeSkirmishThreat } from './ai/NativeSkirmishThreat';
import { CampaignHouseStrategy } from './ai/CampaignHouseStrategy';
import { nativeEngineerCandidate } from './ai/NativeEngineerTarget';
import { readNativeScalar } from './ai/NativeHouseDifficulty';
import type { NativePathThreat } from './map/NativeThreatPath';
import { NativeBaseDefenseSelection, nativeBaseDefenseScore } from './ai/NativeBaseDefenseResponse';
import { nativeBuildingTargetScore, nativeGatherSeed, nativeRetreatDestination, nativeRetreatNearby,
  nativeTeamDistance, nativeTeamUnderStrength } from './ai/NativeTeamThreatTargets';
import { nativeDifficultyValue } from './ai/NativeSkirmishBasePlan';
import { NativeSkirmishHouseAi } from './ai/NativeSkirmishHouseAi';
import { findNativeHousePassableCell, nativeHouseReturnSeed, projectNativeHouseBuildings } from './ai/NativeHouseGeometry';
import { SpeedType } from './type/SpeedType';
import { chooseNativeUnit, type NativeUnitNeed } from './ai/NativeSkirmishUnitChoice';
import type { ScenarioScriptAction, ScenarioScriptType, ScenarioTeamType } from '../data/MapFile';
import type { TechnoMapObject } from '../data/mapObjects';
import { ScenarioMissionType } from '../data/map/team/ScenarioMissionType';
import { ScenarioScriptActionType } from '../data/map/team/ScenarioScriptActionType';
import {
  compareScenarioAiTriggerValue,
  ScenarioAiTriggerConditionType,
  type ScenarioAiTriggerType,
} from '../data/map/team/ScenarioAiTriggerType';
import { combineScenarioAiTeamZones, getScenarioAiTeamZoneGraph } from '../data/map/team/ScenarioAiTeamZone';
import {
  ScenarioUnloadPolicy,
  scenarioUnloadKeepsTransports,
  scenarioUnloadKeepsUnits,
} from '../data/map/team/ScenarioUnloadPolicy';
import { TriggerAnimEvent } from './event/TriggerAnimEvent';
import { TriggerEvaEvent } from './event/TriggerEvaEvent';
import { TriggerSoundFxEvent } from './event/TriggerSoundFxEvent';
import { EventType } from './event/EventType';
import type { ObjectDestroyEventPayload } from './event/ObjectDestroyEvent';
import type { ObjectOwnerChangeEventPayload } from './event/ObjectOwnerChangeEvent';
import type { ObjectUnspawnEventPayload } from './event/ObjectUnspawnEvent';
import type { FactoryProduceUnitEventPayload } from './event/FactoryProduceUnitEvent';
import { AttackMoveTask } from './gameobject/task/move/AttackMoveTask';
import { AttackTask } from './gameobject/task/AttackTask';
import { CallbackTask } from './gameobject/task/system/CallbackTask';
import { WaitTicksTask } from './gameobject/task/system/WaitTicksTask';
import { EvacuateTransportTask } from './gameobject/task/EvacuateTransportTask';
import type { EvacTransportedUnit } from './gameobject/task/EvacuateTransportTaskTypes';
import { EnterTransportTask } from './gameobject/task/EnterTransportTask';
import { EnterRecyclerTask } from './gameobject/task/EnterRecyclerTask';
import { MoveTask } from './gameobject/task/move/MoveTask';
import { ScatterTask } from './gameobject/task/ScatterTask';
import { TurnTask } from './gameobject/task/TurnTask';
import { DeployIntoTask } from './gameobject/task/morph/DeployIntoTask';
import { LandDeploymentTask } from './order/DeployOrder';
import { CaptureBuildingTask } from './gameobject/task/CaptureBuildingTask';
import { RepairBuildingTask } from './gameobject/task/RepairBuildingTask';
import { GarrisonBuildingTask } from './gameobject/task/GarrisonBuildingTask';
import { canGarrisonBuilding } from './garrison/GarrisonAdmission';
import { PlantC4Task } from './gameobject/task/PlantC4Task';
import { InfiltrateBuildingTask } from './gameobject/task/InfiltrateBuildingTask';
import { VeteranLevel } from './gameobject/unit/VeteranLevel';
import { BuildStatus } from './gameobject/BuildStatus';
import { NotifyTick } from './trait/interface/NotifyTick';
import type { GameMap } from './GameMap';
import type { Game } from './Game';
import { Coords } from './Coords';
import { Warhead, type WarheadGame, type WarheadTarget } from './Warhead';
import { ParadropEffect } from './superweapon/ParadropEffect';
import { SuperWeaponsTrait } from './trait/SuperWeaponsTrait';
import type { CampaignDifficulty, ScenarioMovieMode } from './campaign/CampaignMission';
import type { ChronoScreenFrame } from '../engine/gfx/ChronoScreenEffect';
import { SuperWeaponStatus } from './SuperWeapon';
import { SuperWeaponType } from './type/SuperWeaponType';
import { SideType } from './SideType';
import { GameSpeed } from './GameSpeed';
import { findNearbyPassableCell, readNearbyCellBridge, type NearbyCellBridgeObject } from './map/tileFinder/NativeNearbyCell';
import { RadialTileFinder } from './map/tileFinder/RadialTileFinder';
import { QueueStatus } from './player/production/ProductionQueue';
import type { NativeMobileObjectType, NativeMobileProductionChoice, Production } from './player/production/Production';
import { FactoryType } from './rules/TechnoRules';
import { MovementZone } from './type/MovementZone';
import { LocomotorType } from './type/LocomotorType';
import { canReachNativeMovementZone, nativeNoBridgeRecord } from './map/NativeMovementZones';
import { RangeHelper } from './gameobject/unit/RangeHelper';
import { LosHelper } from './gameobject/unit/LosHelper';
import { MoveToDockTask } from './gameobject/task/MoveToDockTask';
import type { AirportBuilding } from './gameobject/trait/AirportBoundTrait';
import { MoveState } from './gameobject/trait/MoveTrait';
import { TileDirection } from './map/TileCollection';
import { ZoneType } from './gameobject/unit/ZoneType';
import { nativeCellSpread } from './map/NativeCellSpread';
import { fnv32a } from '../util/math';

type ScenarioGame = InstanceType<typeof Game>;
type ScenarioPlayer = ReturnType<ScenarioGame['getAllPlayers']>[number];
type ScenarioTarget = ReturnType<ScenarioPlayer['getOwnedObjects']>[number];
type ScenarioBuilding = ScenarioTarget;
type ScenarioBuildingEntry =
  | ScenarioScriptActionType.EnterGrinder
  | ScenarioScriptActionType.EnterTankBunker
  | ScenarioScriptActionType.EnterBioReactor
  | ScenarioScriptActionType.EnterBattleBunker
  | ScenarioScriptActionType.EnterNearestOccupiableBuilding;
interface ScenarioBuildingSeek {
  action: ScenarioBuildingEntry;
  enteredGarrison?: boolean;
}
type ScenarioTile = NonNullable<ReturnType<ScenarioGame['map']['tiles']['getByMapCoords']>>;
type NativeDefenseCoordinates = readonly [number, number, number];
interface ScenarioNativeDefenseMission {
  owner: ScenarioPlayer;
  rescue: boolean;
  returning: boolean;
  nextTick: number;
  archive?: ScenarioTarget;
  physicalPost?: NativeDefenseCoordinates;
  target?: ScenarioTarget;
  task?: AttackTask | MoveTask;
}
type ScenarioUnit = ReturnType<ScenarioGame['createUnitForPlayer']> & {
  id: number;
  direction: number;
  spinVelocity: number;
  isDestroyed: boolean;
  isPanicked?: boolean;
  isSpawned: boolean;
  /** Active trigger-delivered units reveal their route to scenario allies. */
  scenarioRevealsToAllies?: boolean;
  isUnit(): boolean;
  mindControllableTrait?: { isPermanentlyControlled(): boolean };
  owner: ScenarioPlayer;
  tile: ScenarioTile;
  deployerTrait?: { isDeployed(): boolean; setDeployed(deployed: boolean): void; toggleDeployed(): void };
  attackTrait?: {
    cancelOpportunityFire?(): void;
    canAcquireNativeGarrison?(unit: ScenarioUnit, target: ScenarioTarget, game: ScenarioGame): boolean;
    currentTarget?: { obj?: ScenarioTarget; tile?: { rx: number; ry: number } };
    getNativeHuntThreat?(unit: ScenarioUnit, target: ScenarioTarget, game: ScenarioGame, scanDistance?: number): number;
    selectWeaponVersus(
      unit: ScenarioUnit,
      target: unknown,
      game: ScenarioGame,
      force: boolean,
    ): { range?: number; rules?: { damage?: number }; warhead?: { rules?: { makesDisguise?: boolean; electricAssault?: boolean } } } | undefined;
  };
  guardMode: boolean;
  guardArea?: { tile: ScenarioTile; onBridge: boolean; holdGround?: boolean };
  onBridge: boolean;
  resetGuardModeToIdle(): void;
  idleActionTrait?: { doIdleAction(unit: ScenarioUnit, game: ScenarioGame): void };
  invulnerableTrait: { setActiveFor(duration: number, currentTick: number): void };
  warpedOutTrait?: { isActive(): boolean };
  moveTrait: {
    isDisabled(): boolean;
    currentWaypoint?: { tile: ScenarioTile; onBridge?: unknown };
    lastMoveResult: number;
    moveState: number;
    teleportUnitToTile(tile: ScenarioTile, bridge: undefined, chronoshift: boolean, preserveMovement: boolean, game: ScenarioGame): void;
  };
  transportTrait?: {
    loadQueue: ScenarioUnit[];
    addToLoadQueue(unit: ScenarioUnit): number;
    getMaxCapacity(): number;
    removeFromLoadQueue(unit: ScenarioUnit): void;
    unitFitsInside(unit: ScenarioUnit): boolean;
    unitIsFirstInLoadQueue(unit: ScenarioUnit): boolean;
    units: ScenarioUnit[];
  };
  unitOrderTrait: {
    orders?: readonly unknown[];
    addTask(task: unknown): void;
    addTaskToFront(task: unknown): void;
    cancelAllTasks(except?: MoveTask): void;
    clearOrders?(): void;
    getCurrentTask(): unknown;
    getTasks(): unknown[];
    isIdle(): boolean;
  };
  ammoTrait?: { ammo: number; maxAmmo: number };
  dockableTrait?: { dock?: unknown };
  drainPowerTrait?: { victim?: unknown };
  locomotorLiftTrait?: { isLifted(): boolean };
  airportBoundTrait?: {
    preferredAirport?: AirportBuilding;
    findAvailableAirport(unit: ScenarioUnit): AirportBuilding | undefined;
  };
  primaryWeapon?: { range?: number };
  secondaryWeapon?: { range?: number };
  isAircraft?(): boolean;
};

interface ScenarioTeamInstance {
  id: number;
  definition: ScenarioTeamType;
  /** Explicit for ai.ini's House=<none>; older test fixtures infer from members. */
  owner?: ScenarioPlayer;
  units: Set<ScenarioUnit>;
  stopped: boolean;
  scriptUnits: Set<ScenarioUnit>;
  aiTriggerId?: string;
  /** Created by House AI (AITrigger or Autocreate), so it consumes TotalAITeamCap. */
  aiAutomated: boolean;
  aiSucceeded: boolean;
  createdTick: number;
  nativeTaskForceSize?: number;
  nativeRosterSize?: number;
  defenseSuspendedUntil?: number;
  formingFromChangeTeam?: boolean;
  nativeRetreat?: { destination?: ScenarioTile; ordered: Set<ScenarioUnit> };
  nativeDamageRegroup?: { paused: Map<ScenarioUnit, { script: ScenarioScriptType; index: number }> };
  missionTarget?: ScenarioTarget;
  missionTargetAction?: string;
  scriptAttachment?: { script: ScenarioScriptType; cursor: number };
}

interface ScenarioTeamChronoshift {
  script: ScenarioScriptType;
  index: number;
  advanceAtTick?: number;
  transferCandidates?: ScenarioUnit[];
}

interface ScenarioRecruitmentRequest {
  definition: ScenarioTeamType;
  owner: ScenarioPlayer;
  remainingByName: Map<string, number>;
  aiTriggerId?: string;
  aiAutomated: boolean;
  /** The one live TeamClass this request is allowed to augment. */
  instanceId?: number;
  mode: 'augment-recruiter' | 'create-on-availability';
  pendingUnits: ScenarioUnit[];
  createdTick: number;
}

interface ScenarioPowerState {
  drain: number;
  power: number;
}

interface ScenarioBaseNode {
  name: string;
  rx: number;
  ry: number;
}

interface ScenarioBaseBuildingPlan {
  active?: ScenarioBaseNode;
  producer?: ScenarioBuilding;
  nodes: ScenarioBaseNode[];
}

type ScenarioAutoBaseCategory = 'barracks' | 'defense' | 'power' | 'radar' | 'refinery' | 'tech' | 'weapons';

interface ScenarioAutoBaseBuildingPlan {
  active?: { category: ScenarioAutoBaseCategory; name: string };
  nextPlacementTick: number;
  placements: number;
}

type ScenarioTargetPreference = 'farthest' | 'greatest-threat' | 'least-threat' | 'nearest' | 'hunt-threat';
const buildingTargetModes: readonly ScenarioTargetPreference[] = ['least-threat', 'greatest-threat', 'nearest', 'farthest'];

interface ScenarioBuildingTargetSelector {
  filter: (target: ScenarioTarget) => boolean;
  preference: ScenarioTargetPreference;
}

interface ScenarioGuardAreaWait {
  deadlineTick: number;
  index: number;
  instance: ScenarioTeamInstance;
  script: ScenarioScriptType;
  unit: ScenarioUnit;
}

interface ScenarioPendingAircraftAttack {
  actionIndex: number;
  airport?: AirportBuilding;
  airportId?: number;
  airportName?: string;
  dockQueued: boolean;
  instance: ScenarioTeamInstance;
  script: ScenarioScriptType;
  target: ScenarioTarget;
  targetDetached?: boolean;
  unit: ScenarioUnit;
}

interface ScenarioInitialUnitMetadata {
  aiRecruitable: boolean;
  group: number;
  recruitable: boolean;
  mission?: string;
}

interface ScenarioAutoDeployWait {
  deadlineTick: number;
  mission: 'area-guard' | 'guard';
  startTick: number;
  unit: ScenarioUnit;
}

/**
 * TeamClass TMission_Attack: one shared MissionTarget, retargeted in place
 * when it dies, StepCompleted only when the quarry is empty.
 */
interface ScenarioQuarryMission {
  actionIndex: number;
  actionType: ScenarioScriptActionType;
  allowAlliedBridgeRepair: boolean;
  allowPassiveGarrison?: boolean;
  filter: (target: ScenarioTarget) => boolean;
  includeInsignificant: boolean;
  includeNeutral: boolean;
  nativeBuildingTarget?: { onlyRival: boolean };
  nativeQuarry?: { onlyRival: boolean };
  instance: ScenarioTeamInstance;
  missionTarget?: ScenarioTarget;
  preference: ScenarioTargetPreference;
  script: ScenarioScriptType;
}

interface ScenarioTeamWideScriptState {
  actionKey: string;
  completed: Set<number>;
  continuationQueued: boolean;
  dispatched: Set<number>;
  nextIndex: number;
  script: ScenarioScriptType;
  onAdvance?: () => void;
  nativeMovement?: ScenarioNativeTeamMovement;
}

interface ScenarioNativeTeamMovement {
  destination: ScenarioTile;
  building?: ScenarioBuilding;
  moves: Map<ScenarioUnit, MoveTask>;
}

interface ScenarioDamageEvent {
  attacker?: { obj?: ScenarioTarget; player?: ScenarioPlayer };
  currentHealth?: number;
  damageHitPoints?: number;
  prevHealth?: number;
  target?: ScenarioTarget;
  type: EventType;
}

type IronCurtainTeamResult = 'fired' | 'skipped' | 'waiting';
type ScenarioSuperCharge = {
  chargeTicks?: number;
  fullRechargeTicks?: number;
  rechargeTicks?: number;
  status: SuperWeaponStatus;
};

/**
 * How a ScriptType line hands control to the next line.
 *
 * `after-queued-tasks`: this line already queued a mission (AttackTask,
 * Scatter, …). Resume when that queue drains. Do not insert an extra tick.
 *
 * `next-scenario-tick`: RA2 script control flow. The same line or a jump must
 * not re-enter inside TaskRunner's current drain. JumpToLine and load
 * barriers use this. Persistent Attack quarry is a Team mission, not a
 * script-line replay.
 *
 * `executeScriptAction` returning undefined means this line owns the unit
 * (team-wide move, GuardArea timer, unload) and will re-enter itself.
 */
type ScriptContinuation = {
  script: ScenarioScriptType;
  index: number;
  when: 'after-queued-tasks' | 'next-scenario-tick';
};

export interface ScenarioCampaignUi {
  centerCameraAtWaypoint(waypoint: number): void;
  centerViewOnTeam(units: readonly ScenarioUnit[], speed: number): void;
  flashCameo(objectIndex: number, duration: number): void;
  flashTeam(units: readonly ScenarioUnit[], duration: number): void;
  moveCameraToWaypoint(waypoint: number, speed: number): void;
  playMovie(movieIndex: number, mode: ScenarioMovieMode): void;
  playMusic(theme: string): void;
  setInputEnabled(enabled: boolean): void;
  setSidebarTab(tab: number): void;
}

/** Executes the TeamType and campaign-control opcodes used by all RA2 1.006 campaign maps. */
export class ScenarioTeamRuntime {
  private readonly assignedUnits = new WeakSet<object>();
  private readonly memberInstanceByUnit = new WeakMap<ScenarioUnit, ScenarioTeamInstance>();
  private readonly teamGroupByUnit = new WeakMap<ScenarioUnit, number>();
  private readonly teamTagByUnit = new WeakMap<ScenarioUnit, string>();
  private readonly initialHoldUnits = new WeakSet<ScenarioUnit>();
  private readonly initialUnitMetadata = new WeakMap<ScenarioUnit, ScenarioInitialUnitMetadata>();
  private readonly teamRecruitability = new WeakMap<ScenarioUnit, boolean>();
  private readonly pendingAiGuardAutoDeployments = new Map<ScenarioUnit, ScenarioAutoDeployWait>();
  /** Units whose current deployed stance was entered by the campaign Guard scheduler, not an authored Deploy action. */
  private readonly aiGuardAutoDeployedUnits = new WeakSet<ScenarioUnit>();
  private readonly aiGuardAutoDeployments: Array<Record<string, unknown>> = [];
  private readonly instances = new Map<number, ScenarioTeamInstance>();
  private readonly instancesByDefinition = new Map<string, Set<number>>();
  private readonly productionHouses = new Set<number>();
  private readonly aiTriggerHouses = new Set<number>();
  private readonly autocreateHouses = new Set<number>();
  private readonly warnedInvalidTeamHouses = new Set<string>();
  private readonly stoppedAiTriggerHouses = new Set<number>();
  private readonly aiTriggerRecords = new Map<string, { weight: number; attempts: number; successes: number }>();
  private readonly aiTriggerTechThresholds = new Map<string, { campaign: number; multiplayer: number }>();
  private readonly aiTriggerRatios = new Map<ScenarioPlayer, number>();
  private readonly stoppedLobbyAiTriggerHouses = new Set<ScenarioPlayer>();
  private readonly aiTriggerSelections: Array<Record<string, unknown>> = [];
  private readonly productionHistory: Array<Record<string, unknown>> = [];
  private readonly reinforcementHistory: Array<Record<string, unknown>> = [];
  private readonly nextAiTriggerTickByHouse = new Map<ScenarioPlayer, number>();
  private readonly preferredTargets = new Map<number, number>();
  private readonly preferredTargetCells = new Map<ScenarioPlayer, ScenarioTile>();
  private readonly alternateBaseCenters = new Map<ScenarioPlayer, ScenarioTile>();
  private readonly scenarioAngerByHouse = new Map<number, Map<number, number>>();
  private readonly teamRatios = new Map<number, { aircraft?: number; infantry?: number; units?: number }>();
  private readonly activeParticleSystems = new Map<string, { animation: string; tile: ScenarioTile; waypoint: number }>();
  private readonly transportOrigins = new WeakMap<ScenarioUnit, ScenarioTile>();
  /** Authored source waypoint for a reinforcement which materialized outside LocalSize. */
  private readonly recentlyUnloadedUnits = new WeakSet<ScenarioUnit>();
  private readonly unloadingInstances = new Map<number, number>();
  private readonly pendingTeamRemoval = new WeakMap<ScenarioUnit, number>();
  private readonly huntingUnits = new Set<ScenarioUnit>();
  private readonly waypointEngineerTargets = new WeakMap<ScenarioUnit, ScenarioTarget>();
  private readonly pendingEngineerHunts = new Set<ScenarioUnit>();
  private readonly vehicleFactoryPosts = new WeakMap<object, { move?: MoveTask; guard: CallbackTask<ScenarioUnit> }>();
  private readonly baseDefenseCooldowns = new Map<ScenarioTarget, number>();
  private readonly nativeDefenseMissions = new Map<ScenarioUnit, ScenarioNativeDefenseMission>();
  private readonly quarryMissions = new Map<number, ScenarioQuarryMission>();
  private readonly buildingEntrySeeks = new Map<ScenarioUnit, ScenarioBuildingSeek>();
  private readonly scriptTargets = new Map<number, {
    approachRx?: number;
    approachRy?: number;
    id?: number;
    name: string;
    owner?: string;
    rx: number;
    ry: number;
  }>();
  private readonly scriptProgress = new Map<number, {
    actionIndex: number;
    actionParameter: number;
    actionType: ScenarioScriptActionType;
    scriptId: string;
  }>();
  private readonly pendingScriptSteps = new WeakMap<ScenarioUnit, { script: ScenarioScriptType; index: number }>();
  private readonly teamChronoshifts = new Map<ScenarioTeamInstance, ScenarioTeamChronoshift>();
  private readonly guardAreaWaits = new Map<ScenarioUnit, ScenarioGuardAreaWait>();
  private readonly pendingAircraftAttacks = new Map<ScenarioUnit, ScenarioPendingAircraftAttack>();
  private readonly aircraftAttackHistory: Array<Record<string, unknown>> = [];
  private readonly ironCurtainAttempts: Array<Record<string, unknown>> = [];
  private readonly strategicSuperWeaponActivations: Array<Record<string, unknown>> = [];
  private readonly landingAlignments: Array<Record<string, unknown>> = [];
  private readonly mapEdgeTransitions: Array<Record<string, unknown>> = [];
  private readonly shroudEscapeTransitions: Array<Record<string, unknown>> = [];
  /** Completed whole-TeamClass waypoint legs, retained for focused campaign QA. */
  private readonly teamMovementBarriers: Array<Record<string, unknown>> = [];
  /** Dispatch/barrier state for TeamClass-wide ScriptType missions. */
  private readonly teamWideScriptStates = new WeakMap<ScenarioTeamInstance, Map<string, ScenarioTeamWideScriptState>>();
  private readonly baseBuildingPlans = new Map<number, ScenarioBaseBuildingPlan>();
  private readonly autoBaseBuildingHouses = new Set<number>();
  private readonly autoBaseBuildingPlans = new Map<number, ScenarioAutoBaseBuildingPlan>();
  private readonly recruitmentRequests: ScenarioRecruitmentRequest[] = [];
  private nextInstanceId = 1;
  private lastAutocreateTick = -1;
  private ionStormEndTick: number | undefined;
  private ui?: ScenarioCampaignUi;
  private chronoScreen?: { startTick: number; duration: number };
  /** Scenario action 46/47. Distinct from the game-menu disable, which must not clear it. */
  private inputLocked = false;
  private readonly unsubscribeObjectDestroy: () => void;
  private readonly unsubscribeObjectOwnerChange: () => void;
  private readonly unsubscribeObjectUnspawn: () => void;
  private readonly unsubscribeFactoryProduce: () => void;
  private readonly unsubscribeInflictDamage: () => void;

  constructor(
    private readonly game: ScenarioGame,
    private readonly map: InstanceType<typeof GameMap>,
    private readonly nativeThreat?: NativeSkirmishThreat,
  ) {
    this.installAiTriggerTechThresholds();
    this.unsubscribeObjectDestroy = this.game.events.subscribe(EventType.ObjectDestroy, (event) => {
      const destruction = event as ObjectDestroyEventPayload<object, { obj?: ScenarioTarget; player?: ScenarioPlayer }>;
      this.handleObjectDestroyed(destruction.target);
    });
    this.unsubscribeObjectOwnerChange = this.game.events.subscribe(EventType.ObjectOwnerChange, (event) => {
      const { target } = event as ObjectOwnerChangeEventPayload<ScenarioTarget>;
      this.abandonBaseConstructionByProducer(target);
      this.cancelVehicleFactoryPost(target);
      this.detachCombatTarget(target);
    });
    this.unsubscribeObjectUnspawn = this.game.events.subscribe(EventType.ObjectUnspawn, (event) => {
      this.abandonBaseConstructionByProducer((event as ObjectUnspawnEventPayload<object>).gameObject);
    });
    this.unsubscribeFactoryProduce = this.game.events.subscribe(EventType.FactoryProduceUnit, (event) => {
      const unit = (event as FactoryProduceUnitEventPayload<object>).target;
      if (this.isScenarioUnit(unit)) this.recordProducedUnit(unit);
    });
    this.unsubscribeInflictDamage = this.game.events.subscribe(EventType.InflictDamage, (event) => {
      const damage = event as ScenarioDamageEvent;
      const maxHitPoints = damage.target?.healthTrait?.maxHitPoints;
      const actualDamage = Number.isFinite(maxHitPoints) && Number.isFinite(damage.prevHealth) &&
        Number.isFinite(damage.currentHealth)
        ? Math.max(0, Math.round(
          ((damage.prevHealth ?? 0) - (damage.currentHealth ?? 0)) * (maxHitPoints ?? 0) / 100,
        ))
        : (damage.damageHitPoints ?? 0);
      if (this.nativeThreat && damage.target?.owner?.aiTriggerDifficulty) {
        if (damage.attacker?.obj && (damage.damageHitPoints ?? 0) > 0) {
          this.nativeThreat.recordDamage(damage.target, damage.attacker.obj, damage.damageHitPoints!);
        }
      } else {
        this.recordScenarioHostility(damage.target, damage.attacker, actualDamage);
      }
      if (actualDamage > 0 && damage.currentHealth !== 0) {
        this.queueDamagedGuardEngineer(damage.target);
        this.reportTeamDamage(damage.target, damage.attacker?.obj);
        const victim = damage.target;
        if (victim?.owner?.aiTriggerDifficulty && !victim.isBuilding?.() &&
          victim.rules?.ini?.getBool?.('ToProtect') && damage.attacker?.obj &&
          this.sameNativeDamageBand(damage.prevHealth, damage.currentHealth)) {
          this.respondToNativeBaseAttack(victim, damage.attacker.obj);
        }
      }
    });
  }

  dispose(): void {
    this.unsubscribeObjectDestroy();
    this.unsubscribeObjectOwnerChange();
    this.unsubscribeObjectUnspawn();
    this.unsubscribeFactoryProduce();
    this.unsubscribeInflictDamage();
    this.nativeDefenseMissions.clear();
    this.teamChronoshifts.clear();
  }

  beforeNativeDamage(value: object, attacker: unknown): void {
    const victim = value as ScenarioTarget;
    const source = (attacker as ScenarioDamageEvent['attacker'])?.obj;
    if (!this.nativeThreat || !victim.owner?.aiTriggerDifficulty || !victim.isBuilding() || !source ||
      (source === victim && !victim.rules.ini?.getBool('DamageSelf'))) return;
    if (victim.rules.undeploysInto) {
      const foundation = victim.getFoundation();
      if (foundation.width === 1 && foundation.height === 1) return;
    }
    // BuildingClass::ReceiveDamage 0x00442230 calls the responder before
    // committing the hit, even when the packet does zero or lethal damage.
    this.game.traits.find(NativeSkirmishHouseAi)?.noteBuildingAttack(victim.owner, source.owner);
    this.respondToNativeBaseAttack(victim, source);
  }

  private sameNativeDamageBand(before: number | undefined, after: number | undefined): boolean {
    if (before === undefined || after === undefined || !after || !this.game.rules.audioVisual) return false;
    const { conditionRed, conditionYellow } = this.game.rules.audioVisual;
    const band = (health: number) => health <= conditionRed * 100 ? 2 : health <= conditionYellow * 100 ? 1 : 0;
    return band(before) === band(after);
  }

  private respondToNativeBaseAttack(victim: ScenarioTarget, attacker: ScenarioTarget): void {
    const spatial = this.nativeThreat?.spatial;
    const owner = victim.owner;
    const frame = this.game.currentTick;
    if (!spatial || !owner.aiTriggerDifficulty || owner.scenarioPlayerControl ||
      !attacker.isSpawned || attacker.isDestroyed || !(attacker.isVehicle() || attacker.isInfantry()) ||
      victim.rules.insignificant || this.game.alliances.areAllied(owner, attacker.owner) ||
      frame < (this.baseDefenseCooldowns.get(attacker) ?? -1)) return;
    const general = this.game.rules.ini.getSection('General');
    const factor = this.game.rules.ini.getSection('AI')?.getNumber('ComputerBaseDefenseResponse', 3) ?? 3;
    const response = new NativeBaseDefenseSelection<ScenarioUnit>(Math.imul(spatial.getThreatPosed(attacker), factor));
    const suspendPriority = general?.getNumber('SuspendPriority', 1) ?? 1;
    const suspendUntil = frame + Math.trunc((general?.getNumber('SuspendDelay', 2) ?? 2) * 900);
    for (const team of this.instances.values()) {
      if (team.owner !== owner || team.definition.priority >= suspendPriority) continue;
      for (const member of [...team.units].reverse()) {
        this.detachTeamMember(team, member);
        if (!member.isSpawned || member.isDestroyed) continue;
        member.unitOrderTrait.cancelAllTasks();
        member.unitOrderTrait.clearOrders?.();
        member.resetGuardModeToIdle();
      }
      team.defenseSuspendedUntil = suspendUntil;
    }
    const units = owner.getOwnedObjects().filter(this.isScenarioUnit);
    const coord = (object: ScenarioTarget) => {
      const { x, y, z } = object.position.worldPosition;
      return [x, z, y] as const;
    };
    const source = coord(attacker);
    for (const unit of units.sort((a, b) => Number(b.isInfantry()) - Number(a.isInfantry()) || a.id - b.id)) {
      if (response.budget <= 0) break;
      if (!(unit.isInfantry() || unit.isVehicle()) || !unit.isSpawned || unit.isDestroyed ||
        this.initialUnitMetadata.get(unit)?.recruitable === false || this.teamRecruitability.get(unit) === false ||
        unit.rules.resourceGatherer || unit.dockableTrait?.dock || !unit.primaryWeapon) continue;
      const team = this.memberInstanceByUnit.get(unit);
      if (team && !team.definition.isBaseDefense) continue;
      if (!unit.primaryWeapon.targeting.canTarget(attacker, attacker.tile, this.game, false, false) ||
        !this.canReachNativeDefenseAnchor(unit, victim)) continue;
      const task = unit.unitOrderTrait.getCurrentTask();
      const target = unit.attackTrait?.currentTarget?.obj ?? (task instanceof AttackTask ? task.target.obj : undefined);
      const score = nativeBaseDefenseScore({
        attacker: source, current: coord(unit), range: Math.trunc((unit.primaryWeapon.range ?? 0) * 256),
        speed: Math.trunc(Math.min(100, Math.max(0, unit.rules.speed)) * 256 / 100),
        threat: spatial.getThreatPosed(unit),
        target: target === attacker ? 'attacker' : target?.primaryWeapon ? 'other-armed' : undefined,
      });
      response.consider(unit, score, unit.isInfantry());
    }
    let assigned = 0;
    if (response.budget > 0) for (const member of response.ranked()) {
      const rescue = this.game.generateRandomInt(0, 99) <= 65 &&
        !this.memberInstanceByUnit.get(member)?.definition.isBaseDefense;
      member.unitOrderTrait.cancelAllTasks();
      member.unitOrderTrait.clearOrders?.();
      this.queueNativeDefenseMission(member, victim, attacker, rescue);
      assigned = (assigned + spatial.getThreatPosed(member)) | 0;
      if (assigned > response.budget) break;
    }
    if (assigned > response.budget) {
      this.baseDefenseCooldowns.set(attacker, frame + Math.trunc((general?.getNumber('BaseDefenseDelay', .25) ?? .25) * 900));
    }
  }

  private canReachNativeDefenseAnchor(unit: ScenarioUnit, victim: ScenarioTarget): boolean {
    const map = this.map;
    const head = this.getNativeDefenseHead(unit);
    const source = head?.tile ?? unit.tile;
    const destination = victim.isBuilding()
      ? (victim.rules.helipad || victim.rules.unitRepair) && victim.dockTrait?.numberOfDocks === 1
        ? victim.dockTrait.findDockTile(0) : victim.centerTile
      : this.getNativeDefenseHead(victim as ScenarioUnit)?.tile ?? victim.tile;
    return canReachNativeMovementZone(map.mapFile.fullSize, source, destination, unit.rules.movementZone,
      head ? !!head.onBridge : unit.onBridge, false, false,
      (cell) => map.isWithinBounds(map.tiles.getByMapCoords(cell.rx, cell.ry) ?? map.tiles.getPlaceholderTile(cell.rx, cell.ry)),
      (cell, zone, bridge) => map.getNativeMovementZoneId(cell, zone, bridge));
  }

  private getNativeDefenseHead(unit: ScenarioUnit): ScenarioUnit['moveTrait']['currentWaypoint'] {
    const locomotor = unit.rules.locomotor;
    if (locomotor === LocomotorType.Chrono || locomotor === LocomotorType.Aircraft || locomotor === LocomotorType.Missile) return;
    return unit.moveTrait?.currentWaypoint;
  }

  private queueNativeDefenseMission(
    member: ScenarioUnit, victim: ScenarioTarget, attacker: ScenarioTarget | undefined, rescue: boolean,
  ): void {
    if (member.isDestroyed || !member.isSpawned || member.owner !== victim.owner) return;
    this.prepareAiAutoDeployedUnitForAttack(member);
    const mission: ScenarioNativeDefenseMission = { owner: member.owner, rescue, returning: false,
      nextTick: this.game.currentTick, archive: victim, target: attacker };
    this.nativeDefenseMissions.set(member, mission);
    if (attacker) this.approachNativeDefenseTarget(member, mission, attacker);
  }

  private approachNativeDefenseTarget(member: ScenarioUnit, mission: ScenarioNativeDefenseMission, target: ScenarioTarget): boolean {
    if (!target.isSpawned || target.isDestroyed || target.owner === member.owner || this.game.alliances.areAllied(member.owner, target.owner)) return false;
    const destination = this.game.createTarget(target, target.tile);
    const weapon = member.attackTrait?.selectWeaponVersus(member, destination, this.game, false);
    if (!weapon) return false;
    const order = new AttackTask(this.game, destination, weapon);
    mission.task = order;
    member.unitOrderTrait.addTask(order);
    return true;
  }

  private runNativeDefenseMissions(): void {
    const frame = this.game.currentTick;
    for (const [member, mission] of this.nativeDefenseMissions) {
      if (member.isDestroyed || !member.isSpawned || member.owner !== mission.owner) {
        this.nativeDefenseMissions.delete(member);
        continue;
      }
      const tasks = member.unitOrderTrait.getTasks();
      const moving = mission.task !== undefined && tasks.includes(mission.task) && !mission.task.isCancelling();
      if (!moving && tasks.some((task) => task !== mission.task && !(task as { isCancelling?(): boolean }).isCancelling?.())) {
        // External orders and later Team missions replace Rescue. They must
        // not be followed by a delayed callback that restarts the response.
        this.nativeDefenseMissions.delete(member);
        continue;
      }
      if (frame < mission.nextTick) continue;
      if (mission.returning) {
        if (!moving) this.completeNativeDefenseMission(member, mission);
        else this.scheduleNativeRescueVisit(mission);
        continue;
      }

      const target = mission.target;
      if (target && target.isSpawned && !target.isDestroyed && target.owner !== member.owner &&
          !this.game.alliances.areAllied(member.owner, target.owner) &&
          (moving || this.approachNativeDefenseTarget(member, mission, target))) {
        if (mission.rescue) this.scheduleNativeRescueVisit(mission);
        continue;
      }
      if (moving) mission.task?.cancel();
      mission.task = undefined;
      mission.target = undefined;
      if (!mission.rescue) {
        this.completeNativeDefenseMission(member, mission);
        continue;
      }
      this.seekNativeRescueTarget(member, mission);
    }
  }

  private seekNativeRescueTarget(member: ScenarioUnit, mission: ScenarioNativeDefenseMission): void {
    if (mission.archive && (mission.archive.isDestroyed || !mission.archive.isSpawned)) mission.archive = undefined;
    const point = mission.archive ? this.nativeRescueObjectCoords(mission.archive) : mission.physicalPost ??= [
      member.tile.rx * 256 + 128, member.tile.ry * 256 + 128, (member.tile.z + (member.onBridge ? 4 : 0)) * 104,
    ];
    // Flat Hunt checks the scanner's physical movement zone, then ranks from
    // the archive. Rescue applies its leash only to that single winner.
    const movementZone = member.rules.movementZone;
    const sourceZone = this.map.getNativeMovementZoneId(member.tile, movementZone, true);
    const found = this.findEnemyTarget(member.owner, member, (candidate) => {
      const tile = candidate.isBuilding() ? candidate.centerTile : candidate.tile;
      if (sourceZone !== undefined && sourceZone !== nativeNoBridgeRecord &&
        this.map.getNativeMovementZoneId(tile, movementZone, !!candidate.onBridge) !== sourceZone) return false;
      return !!member.attackTrait?.selectWeaponVersus(member, this.game.createTarget(candidate, candidate.tile), this.game, false);
    }, false, undefined, 'hunt-threat', false, false, false, undefined, point);
    const guard = Math.trunc((member.rules.guardRange ?? 0) * 256);
    const range = Math.min(4096, Math.max(0, 2 * (guard ||
      Math.trunc(Math.max(member.primaryWeapon?.range ?? 0, member.secondaryWeapon?.range ?? 0) * 256))));
    if (found && 2 * nativeTeamDistance(point, this.nativeRescueObjectCoords(found)) < 3 * range) {
      mission.target = found;
      mission.nextTick = this.game.currentTick + 1;
      return;
    }
    mission.returning = true;
    const home = this.findNativeHouseReturnCell(member);
    mission.archive = undefined;
    mission.physicalPost = undefined;
    if (home && home !== member.tile) {
      mission.task = new MoveTask(this.game, home, false);
      member.unitOrderTrait.addTask(mission.task);
    }
    this.scheduleNativeRescueVisit(mission);
  }

  private nativeRescueObjectCoords(object: ScenarioTarget): NativeDefenseCoordinates {
    const { x, y, z } = object.position.worldPosition;
    return [Math.trunc(x), Math.trunc(z), Math.round(Coords.worldToTileHeight(y) * 104)];
  }

  private scheduleNativeRescueVisit(mission: ScenarioNativeDefenseMission): void {
    const rule = this.game.rules.ini.getSection('Rescue');
    const frames = Math.trunc(readNativeScalar(rule, 'Rate', .016) * 900);
    mission.nextTick = this.game.currentTick + Math.max(1, frames + this.game.generateRandomInt(0, 2));
  }

  queueInfantryFactoryPost(object: object, producerHasFactory: boolean): void {
    if (!this.isScenarioUnit(object)) return;
    const unit = object as ScenarioUnit;
    if (!unit.isInfantry() || unit.owner.aiFamily !== 'scenarioScript' || unit.owner.scenarioPlayerControl) return;
    // Exit_Object queues the computer's Area Guard mission and sends the
    // infantry to the producer House's ordinary return cell (0x444D34).
    const post = this.findNativeHouseReturnCell(unit);
    if (producerHasFactory && post && post !== unit.tile) {
      unit.unitOrderTrait.addTask(new MoveTask(this.game, post, false));
    }
    this.assignMission(unit, ScenarioMissionType.AreaGuard);
  }

  queueVehicleFactoryPost(object: object): 'queued' | 'noDestination' | undefined {
    if (!this.isScenarioUnit(object)) return;
    const unit = object as ScenarioUnit;
    if (!unit.isVehicle() || unit.owner.aiFamily !== 'scenarioScript' || unit.owner.scenarioPlayerControl ||
      unit.rules.harvester || unit.rules.ini?.getBool('Weeder') || unit.unitOrderTrait.orders?.length ||
      this.memberInstanceByUnit.has(unit) || this.huntingUnits.has(unit)) return;
    // UnitClass::PerCellProcess, 0x73AA0D. A still-forming team has no script
    // destination yet and the unit takes the House post while it waits.
    const post = this.findNativeHouseReturnCell(unit);
    if (!post) return 'noDestination';
    const move = post === unit.tile ? undefined : new MoveTask(this.game, post, false);
    const guard = new CallbackTask<ScenarioUnit>((target) => {
      this.vehicleFactoryPosts.delete(target);
      this.commenceScenarioAreaGuard(target);
    });
    if (move) unit.unitOrderTrait.addTask(move);
    unit.unitOrderTrait.addTask(guard);
    this.vehicleFactoryPosts.set(unit, { move, guard });
    return 'queued';
  }

  private cancelVehicleFactoryPost(unit: object): void {
    const post = this.vehicleFactoryPosts.get(unit);
    if (!post) return;
    post.move?.cancel();
    post.guard.cancel();
    this.vehicleFactoryPosts.delete(unit);
  }

  private findNativeHouseReturnCell(member: ScenarioUnit): ScenarioTile | undefined {
    const map = this.game.map;
    const alternate = this.alternateBaseCenters.get(member.owner);
    const { primary, radius } = this.nativeThreat?.getBaseProjection(member.owner) ??
      projectNativeHouseBuildings(map, member.owner, alternate, this.game.currentTick);
    const base = this.nativeThreat?.getBaseCenter(member.owner) ?? alternate ?? primary;
    const { width, height } = map.tiles.getMapSize();
    const gridSide = Math.max(512, 2 ** Math.ceil(Math.log2(width + height + 1)));
    const seed = nativeHouseReturnSeed(base, radius, gridSide, (min, max) => this.game.generateRandomInt(min, max));
    const tile = map.tiles.getByMapCoords(seed.rx, seed.ry) ?? map.tiles.getPlaceholderTile(seed.rx, seed.ry);
    const origin = map.isWithinBounds(tile) ? tile : this.map.clampWithinBounds(tile);
    const zones = map.getMapNativeMovementZones();
    const zone = zones.getZoneId(member.tile, MovementZone.Normal, false);
    if (zone === undefined) return;
    const destination = findNativeHousePassableCell(map, origin, 1, this.game.currentTick, SpeedType.Track,
      zone === 0xffff || zone === 0xffffffff ? undefined : (candidate) =>
        zones.getZoneId(candidate, MovementZone.Normal, false) === zone);
    return destination && (destination.rx || destination.ry) ? destination : undefined;
  }

  private completeNativeDefenseMission(member: ScenarioUnit, mission: ScenarioNativeDefenseMission): void {
    this.nativeDefenseMissions.delete(member);
    const post = mission.archive;
    if (!mission.rescue && post?.isSpawned && !post.isDestroyed) {
      member.guardMode = true;
      member.guardArea = { tile: post.isBuilding() ? post.centerTile : post.tile, onBridge: !!post.onBridge };
      this.scheduleAiGuardAutoDeployment(member, 'area-guard');
    } else this.assignMission(member, ScenarioMissionType.AreaGuard);
    if (mission.rescue) this.game.generateRandomInt(0, 2); // cadence epilogue belongs to the commenced Area Guard
  }

  getHash(): number {
    const lobbyHouses = this.game.getAllPlayers().filter((player) => player.aiTriggerDifficulty);
    if (!lobbyHouses.length) return 0;
    return fnv32a([
      ...lobbyHouses.flatMap((player) => [this.nextAiTriggerTickByHouse.get(player) ?? -1,
        this.aiTriggerRatios.get(player) ?? 100, Number(this.stoppedLobbyAiTriggerHouses.has(player))]),
      ...[...this.aiTriggerRecords].flatMap(([id, record]) => [
        fnv32a(Array.from(id, (character) => character.charCodeAt(0))), record.attempts, record.successes,
        ...new Uint8Array(new Float64Array([record.weight]).buffer),
      ]),
      ...[...this.instances.values()].flatMap((team) => [team.id, Number(team.aiSucceeded), team.createdTick,
        ...[...team.units].flatMap((unit) => [unit.id, this.getUnitGroup(unit), Number(this.teamRecruitability.get(unit))]),
        Number(!!team.nativeDamageRegroup), Number(!!team.formingFromChangeTeam),
        team.defenseSuspendedUntil ?? -1,
        ...[...(team.nativeDamageRegroup?.paused ?? [])].flatMap(([unit, step]) => [unit.id, step.index]),
        ...(team.nativeRetreat ? [team.nativeRetreat.destination?.rx ?? -1, team.nativeRetreat.destination?.ry ?? -1,
          ...[...team.nativeRetreat.ordered].map((unit) => unit.id)] : [])]),
      ...this.recruitmentRequests.flatMap((request) => [request.createdTick, ...request.pendingUnits.map((unit) => unit.id)]),
      ...[...this.teamChronoshifts].flatMap(([team, step]) => [team.id,
        fnv32a(Array.from(step.script.id, (character) => character.charCodeAt(0))), step.index, step.advanceAtTick ?? -1,
        ...(step.transferCandidates ?? []).map((unit) => unit.id)]),
      ...[...this.instances.values()].flatMap(instance =>
        [...this.teamWideScriptStates.get(instance)?.values() ?? []].flatMap(state => state.nativeMovement
          ? [instance.id, state.nextIndex, state.nativeMovement.destination.rx, state.nativeMovement.destination.ry,
            state.nativeMovement.building?.id ?? -1, ...state.dispatched, -1]
          : [])),
      ...[...this.baseDefenseCooldowns].flatMap(([attacker, until]) => [attacker.id, until]),
      ...[...this.nativeDefenseMissions].flatMap(([unit, mission]) => [unit.id, Number(mission.rescue), Number(mission.returning),
        mission.nextTick, mission.archive?.id ?? -1, mission.target?.id ?? -1, ...(mission.physicalPost ?? [0, 0, 0])]),
    ]);
  }

  bindUi(ui: ScenarioCampaignUi): void {
    this.ui = ui;
    this.ui.setInputEnabled(!this.isInputLocked());
  }

  isInputLocked(): boolean {
    return this.inputLocked || this.chronoScreen !== undefined;
  }

  initializeMapUnit(
    value: object,
    mapObject: Pick<TechnoMapObject, 'aiRecruitable' | 'group' | 'mission' | 'recruitable'>,
  ): void {
    if (!this.isScenarioUnit(value)) return;
    const unit = value as ScenarioUnit;
    const mission = mapObject.mission?.replace(/[ _-]/g, '').toLowerCase();
    this.initialUnitMetadata.set(unit, {
      aiRecruitable: mapObject.aiRecruitable !== false,
      group: mapObject.group ?? -1,
      recruitable: mapObject.recruitable !== false,
      mission,
    });
    switch (mission) {
      case 'sleep':
      case 'harmless':
      case 'wait':
      case 'stop':
        // These missions are persistent until a TeamType or player order
        // replaces them. A 15-tick wait made sleeping harvesters start mining
        // by themselves and woke scripted V3s before their trigger.
        unit.unitOrderTrait.addTask(new WaitTicksTask(Number.MAX_SAFE_INTEGER));
        this.initialHoldUnits.add(unit);
        break;
      case 'guard':
        unit.guardMode = true;
        unit.guardArea = { tile: unit.tile, onBridge: unit.onBridge, holdGround: true };
        this.scheduleAiGuardAutoDeployment(unit, 'guard');
        break;
      case 'areaguard':
        unit.guardMode = true;
        unit.guardArea = { tile: unit.tile, onBridge: unit.onBridge };
        this.scheduleAiGuardAutoDeployment(unit, 'area-guard');
        break;
      default:
        break;
    }
  }

  wakeAttachedUnits(targets: readonly object[]): void {
    for (const target of targets) {
      if (!this.isScenarioUnit(target)) continue;
      const unit = target as ScenarioUnit;
      if (!unit.isUnit() || !unit.isSpawned || unit.isDestroyed || !this.initialHoldUnits.has(unit)) continue;
      const mission = this.initialUnitMetadata.get(unit)?.mission;
      if (mission !== 'sleep' && mission !== 'harmless') continue;
      this.initialHoldUnits.delete(unit);
      const task = unit.unitOrderTrait.getCurrentTask();
      if (!(task instanceof WaitTicksTask) || task.ticks < Number.MAX_SAFE_INTEGER / 2) continue;
      unit.unitOrderTrait.cancelAllTasks();
      unit.guardMode = true;
      unit.guardArea = { tile: unit.tile, onBridge: unit.onBridge, holdGround: true };
      this.scheduleAiGuardAutoDeployment(unit, 'guard');
    }
  }

  /** Deterministic, read-only diagnostics used by the campaign browser E2E. */
  getDebugState(): Record<string, unknown> {
    const difficulty = this.game.gameOpts?.campaignDifficulty ?? 'easy';
    return {
      activeTeams: [...this.instances.values()].map((instance) => ({
        id: instance.id,
        teamId: instance.definition.id,
        aiTriggerId: instance.aiTriggerId,
        owner: instance.owner?.scenarioHouseName ?? instance.owner?.country?.name ??
          [...instance.units][0]?.owner?.scenarioHouseName ?? [...instance.units][0]?.owner?.country?.name,
        name: this.map.mapFile.getSection(instance.definition.id)?.getString('Name') ?? instance.definition.id,
        max: Math.max(1, instance.definition.max || 1),
        ...(instance.formingFromChangeTeam ? { forming: true } : {}),
        ...(instance.nativeDamageRegroup ? { regrouping: true } : {}),
        ...(instance.definition.reinforce === undefined ? {} : { reinforce: instance.definition.reinforce }),
        ...(instance.nativeRetreat ? { retreating: true, retreatDestination: instance.nativeRetreat.destination &&
          [instance.nativeRetreat.destination.rx, instance.nativeRetreat.destination.ry] } : {}),
        ...(instance.definition.waypoint === undefined ? {} : { waypoint: instance.definition.waypoint }),
        units: [...instance.units].map((unit) => unit.name),
        memberIds: [...instance.units].map((unit) => unit.id),
        scriptUnits: [...instance.scriptUnits].map((unit) => ({
          id: unit.id, name: unit.name, rx: unit.tile?.rx, ry: unit.tile?.ry,
        })),
        unloading: this.unloadingInstances.get(instance.id) ?? 0,
      })),
      huntingUnits: [...this.huntingUnits]
        .filter((unit) => unit.isSpawned && !unit.isDestroyed)
        .map((unit) => ({ id: unit.id, name: unit.name, owner: unit.owner.scenarioHouseName ?? unit.owner.country?.name })),
      quarryMissions: [...this.quarryMissions.values()].map((mission) => ({
        instanceId: mission.instance.id,
        teamId: mission.instance.definition?.id,
        scriptId: mission.script.id,
        actionIndex: mission.actionIndex,
        actionType: mission.actionType,
        targetId: mission.missionTarget?.id,
        targetName: mission.missionTarget?.name,
        targetDestroyed: mission.missionTarget?.isDestroyed,
      })),
      scriptTargets: [...this.scriptTargets].map(([unitId, target]) => ({ unitId, ...target })),
      scriptProgress: [...this.scriptProgress].map(([unitId, progress]) => ({ unitId, ...progress })),
      teamMovementBarriers: this.teamMovementBarriers,
      guardAreaWaits: [...this.guardAreaWaits.values()].map(({ deadlineTick, index, instance, script, unit }) => ({
        unitId: unit.id,
        teamId: instance.definition.id,
        scriptId: script.id,
        actionIndex: index,
        deadlineTick,
      })),
      pendingAircraftAttacks: [...this.pendingAircraftAttacks.values()].map(({
        actionIndex, airportId, airportName, dockQueued, instance, script, target, unit,
      }) => ({
        unitId: unit.id,
        teamId: instance.definition.id,
        scriptId: script.id,
        actionIndex,
        airportId,
        airportName,
        dockQueued,
        targetId: target.id,
        targetName: target.name,
        targetDestroyed: target.isDestroyed,
        targetSpawned: target.isSpawned,
        unitIdle: unit.unitOrderTrait.isIdle(),
        unitMoveState: unit.moveTrait.moveState,
        ammo: unit.ammoTrait?.ammo,
        maxAmmo: unit.ammoTrait?.maxAmmo,
      })),
      aircraftAttackHistory: this.aircraftAttackHistory,
      aiGuardAutoDeployments: this.aiGuardAutoDeployments,
      pendingAiGuardAutoDeployments: [...this.pendingAiGuardAutoDeployments.values()].map((pending) => ({
        deadlineTick: pending.deadlineTick,
        mission: pending.mission,
        owner: pending.unit.owner.scenarioHouseName ?? pending.unit.owner.country?.name,
        startTick: pending.startTick,
        unitId: pending.unit.id,
        unitName: pending.unit.name,
      })),
      ironCurtainAttempts: this.ironCurtainAttempts,
      strategicSuperWeaponActivations: this.strategicSuperWeaponActivations,
      scenarioEnemyHouses: [...this.scenarioAngerByHouse].flatMap(([ownerId, enemies]) =>
        [...enemies].map(([enemyId, anger]) => ({
          anger,
          enemyId,
          enemy: this.findPlayerByHouseId(enemyId)?.scenarioHouseName ??
            this.findPlayerByHouseId(enemyId)?.country?.name,
          ownerId,
          owner: this.findPlayerByHouseId(ownerId)?.scenarioHouseName ??
            this.findPlayerByHouseId(ownerId)?.country?.name,
        }))),
      aiTriggerSelections: this.aiTriggerSelections,
      productionHistory: this.productionHistory,
      reinforcementHistory: this.reinforcementHistory,
      aiTeamPolicy: {
        difficulty,
        delayTicks: this.getAiTeamDelayTicks(difficulty),
        totalCap: this.getTotalAiTeamCap(difficulty),
        houses: (this.game.getAllPlayers?.() ?? []).flatMap((owner) => {
          const houseId = this.getCanonicalHouseId(owner);
          return houseId === undefined ? [] : [{
            houseId,
            owner: owner.scenarioHouseName ?? owner.country?.name,
            reserved: this.getReservedAiTeamCount(owner),
            difficulty: owner.aiTriggerDifficulty ?? difficulty,
            nextTick: this.nextAiTriggerTickByHouse.get(owner),
          }];
        }),
      },
      enabledAiTriggerCount: this.map.getScenarioAiTriggers
        ? [...this.map.getScenarioAiTriggers()].filter((trigger) => trigger.enabled).length
        : 0,
      landingAlignments: this.landingAlignments,
      mapEdgeTransitions: this.mapEdgeTransitions,
      shroudEscapeTransitions: this.shroudEscapeTransitions,
      baseBuildingPlans: [...this.baseBuildingPlans].map(([houseId, plan]) => ({
        houseId,
        active: plan.active,
        producerId: plan.producer?.id,
        nodes: plan.nodes.map((node) => ({ ...node, present: this.hasBaseNode(this.findPlayerByHouseId(houseId), node) })),
      })),
      autoBaseBuildingHouseIds: [...this.autoBaseBuildingHouses].sort((left, right) => left - right),
      autoBaseBuildingPlans: [...this.autoBaseBuildingPlans].map(([houseId, plan]) => ({
        houseId,
        active: plan.active,
        enabled: this.autoBaseBuildingHouses.has(houseId),
        placements: plan.placements,
      })),
      recruitmentRequests: this.recruitmentRequests.map((request) => ({
        teamId: request.definition.id,
        owner: request.owner.scenarioHouseName ?? request.owner.country?.name,
        mode: request.mode,
        max: Math.max(1, request.definition.max || 1),
        ...(request.definition.reinforce === undefined ? {} : { reinforce: request.definition.reinforce }),
        ...(request.definition.waypoint === undefined ? {} : { waypoint: request.definition.waypoint }),
        ...(request.aiTriggerId === undefined ? {} : { aiTriggerId: request.aiTriggerId }),
        remaining: Object.fromEntries(request.remainingByName),
        ...(request.instanceId === undefined ? {} : { instanceId: request.instanceId }),
      })),
      aiTriggerHouseIds: [...this.aiTriggerHouses].sort((left, right) => left - right),
      productionHouseIds: [...this.productionHouses].sort((left, right) => left - right),
      autocreateHouseIds: [...this.autocreateHouses].sort((left, right) => left - right),
      stoppedAiTriggerHouseIds: [...this.stoppedAiTriggerHouses].sort((left, right) => left - right),
    };
  }

  createTeam(
    teamId: string,
    targets: Iterable<object>,
    aiTriggerId?: string,
    deferIfUnavailable = false,
  ): boolean {
    const definition = this.getTeam(teamId);
    if (!definition) {
      console.warn(`Scenario team "${teamId}" was not found`);
      return false;
    }
    const owner = this.resolveTeamHouse(definition);
    if (!owner) return false;
    return this.createTeamForOwner(definition, owner, targets, aiTriggerId, deferIfUnavailable);
  }

  private createTeamForOwner(
    definition: ScenarioTeamType,
    owner: ScenarioPlayer,
    targets: Iterable<object>,
    aiTriggerId?: string,
    deferIfUnavailable = false,
    aiAutomated = aiTriggerId !== undefined,
  ): boolean {
    const units = this.recruitUnits(definition, owner, targets, undefined, aiTriggerId);
    // TriggerAction CreateTeam is a pending TeamClass request in RA2, not a
    // one-tick best-effort lookup. It can reserve the members that already
    // exist and keep recruiting the missing TaskForce before the ScriptType is
    // activated. ALL03 creates its Engineer/IFV team while a lower-priority
    // flash TeamClass still owns the IFV; starting the engineer alone loses
    // the later transport hand-off. ALL05 similarly creates three one-spy
    // teams while the spies are still leaving their helicopter.
    const missingTaskForce = this.getMissingTaskForceCounts(definition, units);
    if (
      deferIfUnavailable && missingTaskForce.size &&
      (!units.length || this.requiresCompleteFormation(definition, owner))
    ) {
      if (!this.hasDeferredCreateCapacity(definition, owner, aiTriggerId)) return false;
      this.reserveRecruitedUnits(definition, units);
      this.addRecruitmentRequest(definition, owner, units, aiTriggerId, 'create-on-availability', undefined, aiAutomated);
      return true;
    }
    this.reserveRecruitedUnits(definition, units);
    if (definition.recruiter) {
      // An AI trigger is allowed to request a Full=no Recruiter before any of
      // its TaskForce exists.  That is still one pending TeamClass and must
      // occupy TeamType.Max.  Treating it as an unbound augment request let a
      // repeating trigger stack identical requests; each newly produced dog
      // or conscript was then stolen by the newest request and launched as a
      // one-unit team.
      if (!units.length) {
        if (!this.hasDeferredCreateCapacity(definition, owner, aiTriggerId)) return false;
        this.addRecruitmentRequest(definition, owner, [], aiTriggerId, 'create-on-availability', undefined, aiAutomated);
        return true;
      }
      const instanceId = this.nextInstanceId;
      const started = this.startInstance(definition, units, aiTriggerId, owner, aiAutomated);
      if (!started) return false;
      this.addRecruitmentRequest(
        definition,
        owner,
        units,
        aiTriggerId,
        'augment-recruiter',
        instanceId,
        aiAutomated,
      );
      return true;
    }
    return this.startInstance(definition, units, aiTriggerId, owner, aiAutomated);
  }

  reinforceTeam(
    teamId: string,
    waypoint?: number,
    chrono = false,
    aiTriggerId?: string,
    ownerOverride?: ScenarioPlayer,
  ): boolean {
    const definition = this.getTeam(teamId);
    if (!definition) {
      console.warn(`Scenario team "${teamId}" was not found`);
      return false;
    }
    const owner = ownerOverride ?? this.resolveTeamHouse(definition);
    if (!owner) return false;
    const resolvedWaypoint = waypoint ?? definition.waypoint ?? 0;
    const tile = this.map.getTileAtWaypoint(resolvedWaypoint);
    if (!tile) throw new Error(`Scenario team "${teamId}" has an invalid reinforcement waypoint ${resolvedWaypoint}`);
    const transportTile = definition.useTransportOrigin && definition.transportWaypoint !== undefined
      ? this.map.getTileAtWaypoint(definition.transportWaypoint)
      : undefined;
    if (!chrono && definition.droppod && this.isInfantryOnlyTaskForce(definition)) {
      this.reinforceByParadrop(definition, owner, tile, transportTile, aiTriggerId);
      return true;
    }
    const units = this.spawnTaskForce(definition, owner, tile, !chrono);
    if (!units.length) return false;
    this.reinforcementHistory.push({
      tick: this.game.currentTick,
      teamId: definition.id,
      aiTriggerId,
      chrono,
      owner: owner.scenarioHouseName ?? owner.country?.name,
      waypoint: resolvedWaypoint,
      rx: tile.rx,
      ry: tile.ry,
      units: units.map((unit) => ({ id: unit.id, name: unit.name })),
    });
    if (this.reinforcementHistory.length > 500) this.reinforcementHistory.shift();
    if (chrono) {
      for (const unit of units) {
        if (unit.isSpawned) unit.moveTrait.teleportUnitToTile(tile, undefined, true, false, this.game);
      }
    }
    return this.startInstance(definition, units, aiTriggerId, owner);
  }

  destroyTeam(teamId: string): void {
    for (const id of [...(this.instancesByDefinition.get(teamId) ?? [])]) this.releaseInstance(id, true);
    for (let index = this.recruitmentRequests.length - 1; index >= 0; index--) {
      const request = this.recruitmentRequests[index];
      if (request.mode === 'create-on-availability' && request.definition.id === teamId) this.removePendingAiTriggerTeam(index);
    }
  }

  allToHunt(houseId: number): void {
    const owner = this.findPlayerByHouseId(houseId);
    if (!owner) return;
    // HouseClass::All_To_Hunt walks TechnoClass::Array backwards and
    // removes each on-map Foot from its TeamClass before queuing Hunt.
    const units = owner.getOwnedObjects().filter(this.isScenarioUnit).sort((left, right) => right.id - left.id);
    for (const unit of units) {
      if (unit.owner !== owner || !unit.isUnit() || !unit.isSpawned || unit.isDestroyed) continue;
      // HouseClass::All_To_Hunt at 0x0050144B takes this branch only for
      // permanently Dominated Insignificant objects of a computer House.
      if (owner.isAi && unit.rules.insignificant && unit.mindControllableTrait?.isPermanentlyControlled()) {
        const rules = this.game.rules as ScenarioGame['rules'] & { combatDamage?: { c4Warhead?: string } };
        const c4 = rules.combatDamage?.c4Warhead;
        if (c4) {
          const { strength } = unit.rules as ScenarioUnit['rules'] & { strength: number };
          new Warhead(rules.getWarhead(c4)).inflictDamage(
            strength, unit as unknown as WarheadTarget, undefined, this.game as unknown as WarheadGame, true,
          );
        }
        continue;
      }
      this.releaseUnitForLocomotorOverride(unit);
      unit.unitOrderTrait.cancelAllTasks();
      unit.unitOrderTrait.clearOrders?.();
      this.queueHunt(unit, owner);
    }
  }

  releaseUnitForLocomotorOverride(object: object): void {
    if (!this.isScenarioUnit(object)) return;
    this.detachUnitFromTeam(object);
  }

  releaseUnitForNewOwner(object: object, receivingHouse?: Pick<ScenarioPlayer, 'scenarioPlayerControl'>): void {
    if (!this.isScenarioUnit(object)) return;
    // RA2 CaptureUnit changes House at 0x468089 before removing the Team member at 0x4680C4.
    // Apply the receiving House's Tag policy while clearing the old team's orders before owner notification.
    this.detachUnitFromTeam(object, receivingHouse);
    this.clearUnitScriptMission(object);
    this.pendingEngineerHunts.delete(object);
    this.nativeDefenseMissions.delete(object);
    this.pendingAiGuardAutoDeployments.delete(object);
    this.initialHoldUnits.delete(object);
    this.teamGroupByUnit.delete(object);
    this.teamRecruitability.delete(object);
  }

  private detachUnitFromTeam(unit: ScenarioUnit, receivingHouse?: Pick<ScenarioPlayer, 'scenarioPlayerControl'>): void {
    const instance = this.memberInstanceByUnit.get(unit);
    if (instance) {
      this.detachTeamMember(instance, unit, receivingHouse);
      if (!instance.units.size && !instance.formingFromChangeTeam) this.releaseInstance(instance.id);
    } else {
      const request = this.findPendingTeamForUnit(unit);
      if (!request) return;
      request.pendingUnits.splice(request.pendingUnits.indexOf(unit), 1);
      request.remainingByName.set(unit.name, (request.remainingByName.get(unit.name) ?? 0) + 1);
      this.assignedUnits.delete(unit);
    }
  }

  queueAiHunt(object: object): void {
    if (!this.isScenarioUnit(object)) return;
    const unit = object as ScenarioUnit;
    if (!unit.isUnit() || !unit.isSpawned || unit.isDestroyed || unit.owner.scenarioPlayerControl) return;
    unit.unitOrderTrait.cancelAllTasks();
    this.queueHunt(unit, unit.owner);
  }

  orderNativeHouseHunt(owner: ScenarioPlayer): void {
    for (const team of this.instances.values()) if (team.owner === owner) this.releaseInstance(team.id);
    for (const request of this.recruitmentRequests) {
      if (request.owner !== owner || request.mode !== 'create-on-availability') continue;
      for (const unit of request.pendingUnits) this.assignedUnits.delete(unit);
      request.pendingUnits = [];
      request.remainingByName = this.getMissingTaskForceCounts(request.definition, []);
    }
    for (const unit of owner.getOwnedObjects().sort((a, b) => b.id - a.id)) {
      if (this.isScenarioUnit(unit) && !this.huntingUnits.has(unit)) this.queueAiHunt(unit);
    }
  }

  requestNativeHouseFireSale(owner: ScenarioPlayer): void {
    if (owner.aiTriggerDifficulty) this.game.traits.find(NativeSkirmishHouseAi)?.requestFireSale(owner);
    else this.game.traits.find(CampaignHouseStrategy)?.requestFireSale(owner);
  }

  isNativeHouseFireSale(owner: object): boolean {
    const player = owner as ScenarioPlayer;
    return this.game.traits.find(CampaignHouseStrategy)?.isLiquidating(player) ||
      this.game.traits.find(NativeSkirmishHouseAi)?.isLiquidating(player) || false;
  }

  productionBegins(houseId: number): void {
    if (!this.tryAbsorbScriptCommandHouse(this.productionHouses, houseId)) return;
    this.ensureBaseBuildingPlan(houseId);
  }

  /**
   * Action 13 opens Autocreate=yes TeamType recruitment through House factories.
   * This is not AITriggersBegin. Only scenarioScript houses enter the list;
   * engineVision lobby bots stay with BotManager even after this runtime is
   * attached to a skirmish session.
   */
  setAutocreate(houseId: number, enabled: boolean): void {
    if (!enabled) {
      this.autocreateHouses.delete(houseId);
      return;
    }
    this.tryAbsorbScriptCommandHouse(this.autocreateHouses, houseId);
  }

  /** Action 30 is HouseClass auto-base control, independent of production and TeamType AI. */
  setAutoBaseBuilding(houseName: string, enabled: boolean): void {
    const houseId = this.resolveScenarioHouseId(houseName);
    if (houseId === undefined) {
      console.warn(`Scenario auto-base action references unknown house "${houseName}"`);
      return;
    }
    if (enabled) {
      this.autoBaseBuildingHouses.add(houseId);
      if (!this.autoBaseBuildingPlans.has(houseId)) {
        this.autoBaseBuildingPlans.set(houseId, { nextPlacementTick: 0, placements: 0 });
      }
    } else this.autoBaseBuildingHouses.delete(houseId);
  }

  private ensureBaseBuildingPlan(houseId: number): void {
    if (this.baseBuildingPlans.has(houseId)) return;
    const owner = this.findPlayerByHouseId(houseId);
    const mapFile = this.map.mapFile;
    const section = owner?.scenarioHouseName && mapFile
      ? mapFile.getSection(owner.scenarioHouseName)
      : undefined;
    if (!owner || !section) return;
    const nodes: ScenarioBaseNode[] = [];
    const nodeCount = Math.max(0, section.getNumber('NodeCount'));
    for (let index = 0; index < nodeCount; index++) {
      const [name, rawRx, rawRy] = section.getArray(String(index).padStart(3, '0'));
      const rx = Number(rawRx);
      const ry = Number(rawRy);
      if (!name || !Number.isFinite(rx) || !Number.isFinite(ry)) continue;
      const objectName = name.toUpperCase();
      // Westwood campaign maps can retain stale BaseNode entries whose type is
      // still present in a numeric registry but has no rules section (SOV10's
      // GARADR is one such stock entry).  Native simply cannot build those
      // nodes; getBuilding() must not turn that inert map data into a fatal.
      if (this.game.rules?.hasObject && !this.game.rules.hasObject(objectName, ObjectType.Building)) {
        console.warn(`Scenario base node ${objectName} has no building rules; skipping it`);
        continue;
      }
      nodes.push({ name: objectName, rx, ry });
    }
    if (nodes.length) this.baseBuildingPlans.set(houseId, { nodes });
  }

  private runBaseBuildingPlans(): void {
    for (const [houseId, plan] of this.baseBuildingPlans) {
      const owner = this.findPlayerByHouseId(houseId);
      const production = owner?.production;
      if (!owner || !production) continue;

      if (plan.active) {
        const node = plan.active;
        if (!this.game.rules.hasObject(node.name, ObjectType.Building)) {
          console.warn(`Active scenario base node ${node.name} no longer has building rules; skipping it`);
          plan.active = undefined;
          plan.producer = undefined;
          continue;
        }
        const rules = this.game.rules.getBuilding(node.name);
        const queue = production.getQueueForObject(rules);
        const item = queue.getFirst();
        if (!item?.scriptedBaseNode || item.rules.name !== node.name) {
          plan.active = undefined;
          plan.producer = undefined;
          continue;
        }
        if (!plan.producer?.isSpawned || plan.producer.isDestroyed) {
          this.abandonBaseConstruction(owner, plan);
          continue;
        }
        if (queue.status !== QueueStatus.Ready) continue;
        if (!this.hasBaseNode(owner, node)) {
          const tile = this.map.tiles.getByMapCoords(node.rx, node.ry);
          if (!tile) {
            console.warn(`Scenario base node ${node.name} has invalid map coordinates ${node.rx},${node.ry}`);
            queue.shift(rules, 1);
            plan.active = undefined;
            plan.producer = undefined;
            continue;
          }
          const worker = this.game.getConstructionWorker(owner);
          if (!worker.canPlaceAt(node.name, tile, {
            normalizedTile: true,
            // BaseNode coordinates are an authored top-left footprint and do
            // not use human adjacency, LocalSize, or shroud restrictions.
            // They must still obey terrain and live-object occupation across
            // the complete foundation.  In particular, a ready ALL10 rebuild
            // must wait while an MCV/base/field unit occupies any node cell,
            // rather than materializing a second building on top of it.
            ignoreAdjacent: true,
            ignoreLocalBounds: true,
            ignoreShroud: true,
          })) continue;
          worker.placeAt(node.name, tile, true);
        }
        queue.shift(rules, 1);
        plan.active = undefined;
        plan.producer = undefined;
      }

      if (plan.active) continue;
      // House BaseNode is an authored production order, not the local sidebar.
      // TECH / factory / stolen-tech gates stay on isAvailableForProduction.
      const producer = this.findScriptedBaseFactory(owner);
      if (!producer) continue;
      const node = plan.nodes.find((candidate) =>
        !this.hasBaseNode(owner, candidate) &&
        this.game.rules.hasObject(candidate.name, ObjectType.Building));
      if (!node) continue;
      const rules = this.game.rules.getBuilding(node.name);
      const queue = production.getQueueForObject(rules);
      if (queue.currentSize) continue;
      queue.push(rules, 1, rules.cost, { scriptedBaseNode: true });
      if (queue.getFirst()?.rules.name === node.name) {
        plan.active = node;
        plan.producer = producer;
      }
    }
  }

  private abandonBaseConstructionByProducer(producer: object): void {
    for (const [houseId, plan] of this.baseBuildingPlans) {
      if (plan.producer === producer) this.abandonBaseConstruction(this.findPlayerByHouseId(houseId), plan);
    }
  }

  private abandonBaseConstruction(owner: ScenarioPlayer | undefined, plan: ScenarioBaseBuildingPlan): void {
    const node = plan.active;
    plan.active = undefined;
    plan.producer = undefined;
    if (!owner?.production || !node) return;
    // BuildingClass::Detach_All 0x44EC01 abandons the product held by
    // this producer, including a paid building still waiting for placement.
    const queue = owner.production.getQueueForObject(this.game.rules.getBuilding(node.name));
    const item = queue.getFirst();
    if (!item?.scriptedBaseNode || item.rules.name !== node.name) return;
    queue.shift(item.rules, 1);
    if (item.creditsSpent) owner.refundProductionCredits(item.creditsSpent);
  }

  /**
   * NodeCount=0 houses do not have a scripted BaseNode list. Auto Base
   * Building grows an existing construction-yard base from the skirmish [AI]
   * categories and ratios. It deliberately does not enable unit production or
   * AITrigger selection; those remain actions 3 and 74 respectively.
   */
  private runAutoBaseBuildingPlans(): void {
    for (const houseId of this.autoBaseBuildingHouses) {
      const owner = this.findPlayerByHouseId(houseId);
      const production = owner?.production;
      const plan = this.autoBaseBuildingPlans.get(houseId);
      if (!owner || !production || !plan || owner.defeated) continue;
      const buildings = [...owner.buildings].filter((building) =>
        building.isSpawned && !building.isDestroyed && !!building.tile);
      const anchors = buildings.filter((building) =>
        building.rules.constructionYard || building.rules.baseNormal);
      if (!anchors.some((building) => building.rules.constructionYard)) continue;

      if (plan.active) {
        const rules = this.game.rules.getBuilding(plan.active.name);
        const queue = production.getQueueForObject(rules);
        const item = queue.getFirst();
        if (!item || item.rules.name !== rules.name) {
          plan.active = undefined;
          continue;
        }
        if (queue.status !== QueueStatus.Ready || this.game.currentTick < plan.nextPlacementTick) continue;
        const worker = this.game.getConstructionWorker(owner);
        const tile = anchors
          .sort((left, right) => left.id - right.id)
          .map((anchor) => new RadialTileFinder(
            this.game.map.tiles,
            this.game.map.mapBounds,
            anchor.tile,
            anchor.getFoundation(),
            1,
            20,
            (candidate) => worker.canPlaceAt(rules.name, candidate, {
              normalizedTile: true,
              // Campaign AutoBaseBuilding can deliberately stage an AI base
              // outside LocalSize (ATHSE ALL10's Russian NACNST is at
              // 195,71). Native House AI still builds there and is not
              // limited by fog; ordinary player/skirmish placement keeps the
              // ConstructionWorker defaults.
              ignoreLocalBounds: true,
              ignoreShroud: true,
            }),
            false,
          ).getNextTile())
          .find((candidate): candidate is ScenarioTile => !!candidate);
        if (!tile) {
          // Native AI retries failed placements at PlacementDelay rather than
          // materializing a building or discarding the paid queue item.
          plan.nextPlacementTick = this.game.currentTick + 45;
          continue;
        }
        worker.placeAt(rules.name, tile, true);
        queue.shift(rules, 1);
        plan.active = undefined;
        plan.nextPlacementTick = this.game.currentTick + 45;
        plan.placements++;
        continue;
      }

      if (plan.active) continue;
      const candidate = this.selectAutoBaseBuilding(owner, buildings);
      if (!candidate) continue;
      const rules = this.game.rules.getBuilding(candidate.name);
      const queue = production.getQueueForObject(rules);
      // Never replace or merge an existing scenario/player queue. Auto-base
      // waits for the applicable skirmish queue to become free.
      if (queue.currentSize) continue;
      queue.push(rules, 1, rules.cost);
      if (queue.getFirst()?.rules.name === rules.name) plan.active = candidate;
    }
  }

  private selectAutoBaseBuilding(
    owner: ScenarioPlayer,
    buildings: ScenarioBuilding[],
  ): { category: ScenarioAutoBaseCategory; name: string } | undefined {
    const production = owner.production;
    if (!production) return undefined;
    const ai = this.game.rules.ai;
    const available = new Map(production.getAvailableObjects()
      .filter((rules) => rules.type === ObjectType.Building)
      .map((rules) => [rules.name.toUpperCase(), rules]));
    const namesByCategory: Record<ScenarioAutoBaseCategory, readonly string[]> = {
      barracks: ai.buildBarracks ?? [],
      defense: ai.buildDefense ?? [],
      power: ai.buildPower ?? [],
      radar: ai.buildRadar ?? [],
      refinery: ai.buildRefinery ?? [],
      tech: ai.buildTech ?? [],
      weapons: ai.buildWeapons ?? [],
    };
    const count = (category: ScenarioAutoBaseCategory) => {
      const names = new Set(namesByCategory[category].map((name) => name.toUpperCase()));
      return buildings.filter((building) => names.has(building.name.toUpperCase())).length;
    };
    const choose = (category: ScenarioAutoBaseCategory) => {
      const name = namesByCategory[category]
        .map((candidate) => candidate.toUpperCase())
        .find((candidate) => available.has(candidate));
      return name ? { category, name } : undefined;
    };

    // Restore the prerequisite spine before applying composition ratios.
    if (owner.powerTrait?.isLowPower() || count('power') === 0) {
      const power = choose('power');
      if (power) return power;
    }
    for (const category of ['refinery', 'barracks', 'weapons', 'radar', 'tech'] as const) {
      if (count(category) === 0) {
        const essential = choose(category);
        if (essential) return essential;
      }
    }

    const baseCount = Math.max(1, buildings.filter((building) => building.rules.baseNormal).length);
    const ratioCategories: Array<{
      category: 'barracks' | 'defense' | 'refinery' | 'weapons';
      limit: number;
      ratio: number;
    }> = [
      { category: 'refinery', ratio: ai.refineryRatio ?? 0.16, limit: ai.refineryLimit ?? 4 },
      { category: 'barracks', ratio: ai.barracksRatio ?? 0.16, limit: ai.barracksLimit ?? 2 },
      { category: 'weapons', ratio: ai.warRatio ?? 0.1, limit: ai.warLimit ?? 2 },
      { category: 'defense', ratio: ai.defenseRatio ?? 0.4, limit: ai.defenseLimit ?? 40 },
    ];
    return ratioCategories
      .map(({ category, limit, ratio }) => ({
        candidate: count(category) < limit ? choose(category) : undefined,
        deficit: ratio - count(category) / baseCount,
      }))
      .filter(({ candidate, deficit }) => !!candidate && deficit > 0)
      .sort((left, right) => right.deficit - left.deficit)[0]?.candidate;
  }

  private hasBaseNode(owner: ScenarioPlayer | undefined, node: ScenarioBaseNode): boolean {
    return !!owner?.getOwnedObjects(true).some((object) =>
      object.isBuilding() && object.name === node.name && object.isSpawned && !object.isDestroyed &&
      object.tile.rx === node.rx && object.tile.ry === node.ry);
  }

  private findScriptedBaseFactory(owner: ScenarioPlayer): ScenarioBuilding | undefined {
    return [...(owner.buildings ?? [])].find((building) => building.isSpawned && !building.isDestroyed &&
      building.buildStatus !== BuildStatus.BuildUp && building.buildStatus !== BuildStatus.BuildDown &&
      building.rules?.factory === FactoryType.BuildingType);
  }

  setAiTriggers(selector: number | string, enabled: boolean): void {
    const owner = typeof selector === 'number' ? this.findPlayerByHouseId(selector) : this.findPlayerByName(selector);
    if (owner?.aiTriggerDifficulty) {
      if (enabled) this.stoppedLobbyAiTriggerHouses.delete(owner);
      else this.stoppedLobbyAiTriggerHouses.add(owner);
      return;
    }
    const houseId = this.getCanonicalHouseId(owner);
    if (houseId === undefined) return;
    if (enabled) {
      if (!this.tryAbsorbScriptCommandHouse(this.aiTriggerHouses, houseId)) return;
      this.stoppedAiTriggerHouses.delete(houseId);
    } else {
      this.aiTriggerHouses.delete(houseId);
      this.stoppedAiTriggerHouses.add(houseId);
    }
  }

  setAiTriggerRatio(houseName: string | undefined, ratio: number): void {
    const owner = houseName ? this.findPlayerByName(houseName) : undefined;
    if (owner) this.aiTriggerRatios.set(owner, ratio | 0);
  }

  /** Deterministic source-AI entry point used only by the campaign E2E hook. */
  forceAiTrigger(triggerId: string, ownerName: string): boolean {
    const trigger = [...this.map.getScenarioAiTriggers()].find((candidate) => candidate.id === triggerId);
    const owner = this.findPlayerByName(ownerName);
    const definition = trigger && this.map.getScenarioTeam(trigger.primaryTeamId);
    if (!trigger || !owner || !definition || !this.teamOwnerMatches(definition, owner) ||
      !this.triggerOwnerMatches(trigger, owner)) return false;
    const reservedBefore = this.getReservedTeamCount(definition, owner);
    this.startAiTriggerTeam(trigger, owner, 'forced-e2e');
    return this.getReservedTeamCount(definition, owner) > reservedBefore;
  }

  setPreferredTarget(house: number | string, targetType: number): void {
    const houseId = this.resolveScenarioHouseId(house);
    if (houseId !== undefined) this.preferredTargets.set(houseId, targetType);
  }

  setPreferredTargetCell(houseName: string, waypoint: number | undefined): void {
    const house = this.findPlayerByName(houseName);
    if (!house) return;
    if (waypoint === undefined) this.preferredTargetCells.delete(house);
    else {
      const tile = this.map.getTileAtWaypoint(waypoint);
      if (tile && (tile.rx !== 0 || tile.ry !== 0)) this.preferredTargetCells.set(house, tile);
    }
  }

  setBaseCenterCell(houseName: string, waypoint: number): void {
    const house = this.findPlayerByName(houseName);
    const tile = this.map.getTileAtWaypoint(waypoint);
    if (house && tile && (tile.rx !== 0 || tile.ry !== 0)) {
      this.alternateBaseCenters.set(house, tile);
      this.nativeThreat?.setBaseCenter(house, tile);
    }
  }

  makeScenarioEnemies(first: ScenarioPlayer, second: ScenarioPlayer, reciprocal = false): void {
    if (first === second) return;
    this.adjustScenarioAnger(first, second, 1);
    // The native reverse call rescans the other House against its own index;
    // it does not add to a peer node. Campaign retains its existing behavior.
    if (reciprocal && !(this.nativeThreat && second.aiTriggerDifficulty)) this.adjustScenarioAnger(second, first, 1);
  }

  makeScenarioAllies(first: ScenarioPlayer, second: ScenarioPlayer): void {
    if (this.nativeThreat && first.aiTriggerDifficulty) {
      this.nativeThreat.clearAnger(first, second);
      return;
    }
    const firstId = this.getCanonicalHouseId(first);
    const secondId = this.getCanonicalHouseId(second);
    if (firstId === undefined || secondId === undefined) return;
    // House::MakeAlly clears only the caller's AngerNode/EnemyHouse. The
    // reverse relation belongs to the other House and needs its own action.
    this.clearScenarioAnger(firstId, secondId);
  }

  setTeamRatio(house: number | string, category: 'aircraft' | 'infantry' | 'units', ratio: number): void {
    const houseId = this.resolveScenarioHouseId(house);
    if (houseId === undefined) return;
    const ratios = this.teamRatios.get(houseId) ?? {};
    ratios[category] = ratio;
    this.teamRatios.set(houseId, ratios);
  }

  setIonStorm(active: boolean, duration = 0): void {
    this.game.mapLightingTrait.setLighting(active ? this.map.getIonLighting() : this.map.getLighting());
    this.ionStormEndTick = active && duration > 0 ? this.game.currentTick + duration : undefined;
  }

  createParticleSystem(systemIndex: number, waypoint: number): void {
    const tile = this.map.getTileAtWaypoint(waypoint);
    const animation = this.getParticleSystemAnimation(systemIndex);
    if (!tile || !animation) return;
    const key = `${systemIndex}:${waypoint}`;
    this.activeParticleSystems.set(key, { animation, tile, waypoint });
    this.game.events.dispatch(new TriggerAnimEvent(animation, tile, key));
  }

  removeParticleSystem(systemIndex: number, waypoint: number): void {
    for (const [key, active] of [...this.activeParticleSystems]) {
      if (active.waypoint !== waypoint || (systemIndex > 0 && key !== `${systemIndex}:${waypoint}`)) continue;
      this.game.events.dispatch(new TriggerAnimEvent(active.animation, active.tile, key, true));
      this.activeParticleSystems.delete(key);
    }
  }

  lockInput(locked: boolean): void {
    this.inputLocked = locked;
    this.ui?.setInputEnabled(!this.isInputLocked());
  }

  startChronoScreen(duration: number): void {
    if (duration <= 0) return;
    this.chronoScreen = { startTick: this.game.currentTick, duration };
    this.ui?.setInputEnabled(false);
    const sound = this.game.rules.ini.getSection('AudioVisual')?.getString('LetsDoTheTimeWarpOutAgain');
    if (sound) this.game.events.dispatch(new TriggerSoundFxEvent(sound));
  }

  getChronoScreenFrame(): ChronoScreenFrame | undefined {
    if (!this.chronoScreen) return;
    const { startTick, duration } = this.chronoScreen;
    const age = this.game.currentTick - startTick;
    if (age < duration) return { phase: 'source', step: age, duration };
    if (age < duration + 45) return { phase: 'white', step: duration, duration };
    if (age < duration * 2 + 45) return { phase: 'destination', step: duration * 2 + 45 - age, duration };
  }
  moveCameraToWaypoint(waypoint: number, speed: number): void { this.ui?.moveCameraToWaypoint(waypoint, speed); }
  centerCameraAtWaypoint(waypoint: number): void { this.ui?.centerCameraAtWaypoint(waypoint); }
  playMusic(theme: string): void { this.ui?.playMusic(theme); }
  playMovie(movieIndex: number, mode: ScenarioMovieMode): void { this.ui?.playMovie(movieIndex, mode); }
  setSidebarTab(tab: number): void { this.ui?.setSidebarTab(tab); }
  flashCameo(objectIndex: number, duration: number): void { this.ui?.flashCameo(objectIndex, duration); }

  flashTeam(teamId: string, duration: number): void {
    const units = this.getTeamUnits(teamId);
    this.ui?.flashTeam(units, duration);
  }

  [NotifyTick.onTick](game: ScenarioGame): void {
    if (this.chronoScreen && game.currentTick === this.chronoScreen.startTick + this.chronoScreen.duration + 45) {
      const sound = game.rules.ini.getSection('AudioVisual')?.getString('LetsDoTheTimeWarpInAgain');
      if (sound) game.events.dispatch(new TriggerSoundFxEvent(sound));
    }
    if (this.chronoScreen && !this.getChronoScreenFrame()) {
      this.chronoScreen = undefined;
      this.ui?.setInputEnabled(!this.isInputLocked());
    }
    if (this.ionStormEndTick !== undefined && game.currentTick >= this.ionStormEndTick) this.setIonStorm(false);
    this.updateHouseProductionActivation();
    this.runNativeTeamFormations();
    this.runNativeDamageRegroups();
    this.runAssignedMissions();
    this.runNativeDefenseMissions();
    this.runAiGuardAutoDeployments(game.currentTick);
    this.runStrategicSuperWeapons();
    this.runGuardAreaWaits(game.currentTick);
    this.runTeamChronoshifts();
    this.runPendingAircraftAttacks();
    this.runTeamWideScriptBarriers();
    this.runBaseBuildingPlans();
    this.runAutoBaseBuildingPlans();
    this.runHuntMissions();
    this.runQuarryMissions();
    this.runBuildingEntrySeeks();
    this.runRecruitmentRequests();
    this.runAiTriggers();
    if (game.currentTick === this.lastAutocreateTick || game.currentTick % 90 !== 0) return;
    this.lastAutocreateTick = game.currentTick;
    for (const instance of [...this.instances.values()]) {
      // A live TeamClass member can temporarily leave the map without dying:
      // terror drones are limboed while infesting a vehicle and passengers are
      // limboed while inside a transport.  Releasing the TeamClass in that
      // window cancels its bound Recruiter request, even though the remaining
      // units may already be in a factory queue.  Those units then emerge as
      // taskless production beside the factory (ALL06's two trailing DRONs).
      // Native TeamClass lifetime follows object survival, not map presence.
      if (instance.defenseSuspendedUntil === undefined && !instance.formingFromChangeTeam &&
        ![...instance.units].some((unit) => !unit.isDestroyed)) {
        this.releaseInstance(instance.id);
      }
    }
    // A campaign can start its AI before its base has rebuilt the barracks or
    // war factory (ALL10 does exactly this after each Soviet MCV deploys).
    // Pending TeamClasses must retry production when prerequisites appear and
    // whenever a bounded production queue has room again.
    this.queueOutstandingRecruitmentUnits();
    for (const definition of this.map.getScenarioTeams()) {
      if (!definition.autocreate) continue;
      // Standalone Autocreate requires a bound map House. House AI may
      // select the same unbound template through its own AIMD context.
      const owner = this.resolveTeamHouse(definition);
      if (!owner || !this.isAutocreateActive(owner)) continue;
      const difficulty = this.game.gameOpts.campaignDifficulty ?? 'easy';
      if (!this.hasAiTeamCapacity(owner, difficulty)) continue;
      const activeCount = this.getReservedTeamCount(definition, owner);
      const max = definition.max > 0 ? definition.max : 1;
      if (activeCount >= max) continue;
      // TeamType.Reinforce controls whether an already activated TeamClass
      // remains eligible for missing-member production. It is not a delivery
      // mode. Only an explicit scenario Reinforcement action may materialize
      // a TaskForce at a waypoint; Autocreate always recruits/builds members
      // through the owning House factories.
      this.queueMissingTeamUnits(definition, owner);
      this.createTeamForOwner(definition, owner, [], undefined, true, true);
      this.queueOutstandingRecruitmentUnits(owner);
    }
  }

  private recordProducedUnit(unit: ScenarioUnit): void {
    const tile = unit.tile;
    const factories = [...unit.owner.buildings].filter((building) =>
      building.isSpawned && !building.isDestroyed && !!building.tile && !!building.factoryTrait);
    const factory = tile ? factories.sort((left, right) => {
      const distance = (building: typeof left): number =>
        Math.hypot(building.tile.rx - tile.rx, building.tile.ry - tile.ry);
      return distance(left) - distance(right);
    })[0] : undefined;
    this.productionHistory.push({
      tick: this.game.currentTick,
      id: unit.id,
      name: unit.name,
      owner: unit.owner.scenarioHouseName ?? unit.owner.country?.name,
      rx: tile?.rx,
      ry: tile?.ry,
      factoryId: factory?.id,
      factoryName: factory?.name,
      factoryRx: factory?.tile.rx,
      factoryRy: factory?.tile.ry,
      factoryDistance: factory && tile
        ? Math.hypot(factory.tile.rx - tile.rx, factory.tile.ry - tile.ry)
        : undefined,
    });
    if (this.productionHistory.length > 500) this.productionHistory.shift();
  }

  private recordScenarioHostility(
    target: object | undefined,
    attacker: { obj?: ScenarioTarget; player?: ScenarioPlayer } | undefined,
    amount: number,
  ): void {
    if (!target || !('owner' in target) || !Number.isFinite(amount) || amount <= 0) return;
    const defender = (target as { owner?: ScenarioPlayer }).owner;
    const aggressor = attacker?.player ?? attacker?.obj?.owner;
    if (!defender || !aggressor || defender === aggressor ||
      this.game.alliances?.areAllied?.(defender, aggressor)) return;
    const techno = target as {
      healthTrait?: { maxHitPoints?: number };
      purchaseValue?: number;
      rules?: { cost?: number; strength?: number };
      value?: number;
    };
    const strength = Math.max(1, techno.healthTrait?.maxHitPoints ?? techno.rules?.strength ?? amount);
    const value = Math.max(0, techno.purchaseValue ?? techno.value ?? techno.rules?.cost ?? strength);
    this.adjustScenarioAnger(defender, aggressor, this.roundScenarioAnger(amount * value / strength));
  }

  private roundScenarioAnger(value: number): number {
    // RA2 converts the x87 result with the default nearest-even control word.
    const lower = Math.floor(value);
    const fraction = value - lower;
    if (fraction < 0.5) return lower;
    if (fraction > 0.5) return lower + 1;
    return lower % 2 === 0 ? lower : lower + 1;
  }

  private adjustScenarioAnger(owner: ScenarioPlayer, enemy: ScenarioPlayer, amount: number): void {
    if (this.nativeThreat && owner.aiTriggerDifficulty) {
      this.nativeThreat.addAnger(owner, enemy, amount);
      return;
    }
    const ownerId = this.getCanonicalHouseId(owner);
    const enemyId = this.getCanonicalHouseId(enemy);
    if (ownerId === undefined || enemyId === undefined || ownerId === enemyId || amount <= 0) return;
    const enemies = this.scenarioAngerByHouse.get(ownerId) ?? new Map<number, number>();
    enemies.set(enemyId, (enemies.get(enemyId) ?? 0) + amount);
    this.scenarioAngerByHouse.set(ownerId, enemies);
  }

  private clearScenarioAnger(ownerId: number, enemyId: number): void {
    const enemies = this.scenarioAngerByHouse.get(ownerId);
    if (!enemies) return;
    enemies.delete(enemyId);
    if (!enemies.size) this.scenarioAngerByHouse.delete(ownerId);
  }

  private runStrategicSuperWeapons(): void {
    const iqSection = this.game.rules?.ini?.getSection('IQ');
    const threshold = typeof iqSection?.getNumber === 'function'
      ? iqSection.getNumber('SuperWeapons', 4)
      : 4;
    const allPlayers = this.game.getAllPlayers?.() ?? [];
    for (const owner of allPlayers) {
      if (
        owner.scenarioPlayerControl || owner.isNeutral || owner.defeated ||
        (!owner.aiTriggerDifficulty && (owner.scenarioIq ?? 0) < threshold) || !owner.superWeaponsTrait
      ) continue;
      if (owner.aiTriggerDifficulty && this.nativeThreat && !this.nativeThreat.isStrategyTick(owner)) continue;
      const enemy = owner.aiTriggerDifficulty
        ? this.getAiTriggerEnemy(owner, allPlayers)
        : this.getScenarioEnemyHouse(owner);
      const preferredCell = this.preferredTargetCells.get(owner);
      const weapons = owner.superWeaponsTrait.getAll();
      if (owner.aiTriggerDifficulty && weapons.length > 1) {
        const names = [...(this.game.rules.ini.getSection('SuperWeaponTypes')?.entries.values() ?? [])];
        weapons.sort((left, right) => names.indexOf(left.name) - names.indexOf(right.name));
      }
      for (const superWeapon of weapons) {
        const type = superWeapon.rules.type;
        if (superWeapon.status !== SuperWeaponStatus.Ready) continue;
        let target: ScenarioTarget | undefined;
        let tile: ScenarioTile | undefined;
        switch (type) {
          case SuperWeaponType.MultiMissile:
          case SuperWeaponType.LightningStorm:
            if (!enemy || (type === SuperWeaponType.LightningStorm && this.isLightningStormActive())) continue;
            if (!preferredCell) target = this.selectStrategicSuperWeaponTarget(owner, enemy);
            tile = preferredCell ?? (owner.aiTriggerDifficulty && target?.isBuilding() ? target.centerTile : target?.tile);
            break;
          case SuperWeaponType.PsychicDominator:
          case SuperWeaponType.GeneticConverter:
            if (preferredCell || (type === SuperWeaponType.PsychicDominator && (!enemy ||
                this.game.traits.get(SuperWeaponsTrait).effects.some((effect) => effect.type === type)))) continue;
            tile = this.selectYuriSuperWeaponTarget(owner, type);
            break;
          case SuperWeaponType.ParaDrop:
          case SuperWeaponType.AmerParaDrop:
          case SuperWeaponType.SpyPlane:
          case SuperWeaponType.PsychicReveal:
            if (!owner.aiTriggerDifficulty) continue;
            tile = preferredCell ?? this.selectStrategicGroundRallyPoint(owner, enemy);
            break;
          default:
            continue;
        }
        if (!tile) continue;
        this.game.traits.get(SuperWeaponsTrait).activateSuperWeapon(type, owner, this.game, tile);
        // The ordinary activation path must consume a repeating weapon. If a
        // malformed fixture/weapon remained Ready, do not claim a launch.
        if (superWeapon.status === SuperWeaponStatus.Ready && !superWeapon.oneTimeOnly) continue;
        this.strategicSuperWeaponActivations.push({
          owner: owner.scenarioHouseName ?? owner.country?.name,
          targetId: target?.id,
          targetName: target?.name,
          targetOwner: target?.owner?.scenarioHouseName ?? target?.owner?.country?.name,
          targetRx: tile.rx,
          targetRy: tile.ry,
          tick: this.game.currentTick,
          type,
        });
        if (this.strategicSuperWeaponActivations.length > 100) {
          this.strategicSuperWeaponActivations.shift();
        }
      }
    }
  }

  private selectYuriSuperWeaponTarget(owner: ScenarioPlayer, type: SuperWeaponType): ScenarioTile | undefined {
    const mutator = type === SuperWeaponType.GeneticConverter;
    const native = !!owner.aiTriggerDifficulty;
    const spread = (mutator ? 9 : 37) + Number(native);
    const centres = this.game.getAllPlayers().flatMap((player) => player.getOwnedObjects())
      .filter((object) => object.isUnit() && object.isSpawned && !object.isDestroyed && (!mutator || object.isInfantry()))
      .sort((left, right) => right.id - left.id);
    const counts = new Map<string, number>();
    let best = 0;
    let selected: ScenarioTile | undefined;
    for (const centre of centres) {
      let score = 0;
      const bridge = mutator && !!centre.onBridge;
      for (let index = 0; index < spread; index++) {
        const [dx, dy] = nativeCellSpread[index];
        const tile = this.game.map.tiles.getByMapCoords(centre.tile.rx + dx, centre.tile.ry + dy);
        if (!tile) continue;
        const key = `${tile.rx},${tile.ry},${Number(bridge)}`;
        let count = counts.get(key);
        if (count === undefined) {
          const targets = native ? this.getNativeYuriDensityList(tile, bridge, mutator) :
            this.game.map.getGroundObjectsOnTile(tile).filter((object) => object.tile === tile);
          count = targets.filter((object) =>
            object.isUnit() && object.isSpawned && !object.isDestroyed && !!object.onBridge === bridge &&
            (native ? (object.tileElevation ?? 0) - (object.onBridge ? 4 : 0) < 2 : object.zone !== ZoneType.Air) &&
            object.owner !== owner && !this.game.alliances.areAllied(owner, object.owner) &&
            (mutator ? object.isInfantry() : !!object.mindControllableTrait && !object.rules.balloonHover &&
              !object.rules.immuneToPsionics && !object.invulnerableTrait.isActive())).length;
          counts.set(key, count);
        }
        score += count;
      }
      if (score > best) {
        best = score;
        selected = centre.tile;
      }
    }
    return selected && this.game.map.isWithinBounds(selected) ? selected : undefined;
  }

  private getNativeYuriDensityList(tile: ScenarioTile, bridge: boolean, mutator: boolean): ScenarioTarget[] {
    // Unlimbo inserts mobile objects at the head and appends structures. The
    // mutator starts at the first infantry; both arms stop at the first member
    // outside the relevant class after starting their walk. A Foot is linked
    // only to its own cell. Occupancy also stores its path reservations.
    const objects = (this.game.map.getObjectsOnTile(tile) as ScenarioTarget[]).filter((object) =>
      !!object.onBridge === bridge && (object.isBuilding() || (object.isUnit() ? object.tile === tile : object.isTerrain())));
    const list = objects.filter((object) => !object.isBuilding()).reverse().concat(objects.filter((object) => object.isBuilding()));
    const start = mutator ? list.findIndex((object) => object.isInfantry()) : 0;
    const accepts = (object: ScenarioTarget) => mutator ? object.isInfantry() : object.isUnit();
    if (start < 0) return [];
    const end = list.findIndex((object, index) => index >= start && !accepts(object));
    return list.slice(start, end < 0 ? undefined : end);
  }

  private getScenarioEnemyHouse(owner: ScenarioPlayer): ScenarioPlayer | undefined {
    const ownerId = this.getCanonicalHouseId(owner);
    if (ownerId === undefined) return undefined;
    const anger = this.scenarioAngerByHouse.get(ownerId);
    if (!anger?.size) return undefined;
    return [...anger]
      // AngerNodes keeps its first encountered House when values tie. Map
      // insertion order gives us the same stable tie instead of inventing a
      // CountryType-id priority.
      .sort((left, right) => right[1] - left[1])
      .map(([enemyId]) => this.findPlayerByHouseId(enemyId))
      .find((enemy): enemy is ScenarioPlayer =>
        !!enemy && !enemy.defeated && enemy !== owner && !this.game.alliances.areAllied(owner, enemy));
  }

  private selectStrategicSuperWeaponTarget(
    owner: ScenarioPlayer,
    enemy: ScenarioPlayer,
  ): ScenarioTarget | undefined {
    const ownerId = this.getCanonicalHouseId(owner);
    const preferred = ownerId === undefined ? 1 : (this.preferredTargets.get(ownerId) ?? 1);
    if (preferred === 1 && owner.aiTriggerDifficulty) {
      return this.selectNativeRallyTarget(enemy, owner.aiTriggerDifficulty);
    }
    const candidates = enemy.getOwnedObjects().filter((target) =>
      target.isSpawned && !target.isDestroyed && target.isTechno() &&
      target.zone !== ZoneType.Air &&
      target.rules.legalTarget !== false && (!target.isBuilding() || !target.rules.invisibleInGame));
    if (!candidates.length) return undefined;
    if (preferred === 1) {
      const scored = candidates.map((target) => ({ target, value: this.getStrategicTargetValue(target) }));
      const bestValue = Math.max(...scored.map(({ value }) => value));
      const best = scored.filter(({ value }) => value === bestValue).map(({ target }) => target);
      const index = best.length <= 1 ? 0 : this.game.prng.generateRandomInt(0, best.length - 1);
      return best[index];
    }
    // PreferredTarget != Anything is acquired by the first live TeamClass
    // leader belonging to this House. Without such a leader the native game
    // leaves the super weapon Ready and retries later.
    const leader = [...this.instances.values()]
      .filter((instance) => instance.owner === owner && !instance.stopped)
      .flatMap((instance) => [...instance.units])
      .find((unit) => unit.isSpawned && !unit.isDestroyed);
    if (!leader || preferred === 8) return undefined;
    const filter = this.createPreferredTargetFilter(preferred);
    const distance = (target: ScenarioTarget): number =>
      Math.hypot(target.tile.rx - leader.tile.rx, target.tile.ry - leader.tile.ry);
    const threat = (target: ScenarioTarget): number =>
      (target.rules.threatPosed ?? 0) + (target.rules.specialThreatValue ?? 0);
    // Non-Anything preferences ask the first TeamClass leader to acquire a
    // target of that category. Its native acquisition is threat-led with
    // distance as the tie break, not an unconditional nearest-object lookup.
    return candidates.filter(filter).sort((left, right) =>
      threat(right) - threat(left) || distance(left) - distance(right) || left.id - right.id)[0];
  }

  private selectStrategicGroundRallyPoint(owner: ScenarioPlayer, enemy?: ScenarioPlayer): ScenarioTile | undefined {
    const ownerId = this.getCanonicalHouseId(owner);
    const quarry = ownerId === undefined ? 1 : (this.preferredTargets.get(ownerId) ?? 1);
    if (quarry !== 1) {
      const target = enemy && this.selectStrategicSuperWeaponTarget(owner, enemy);
      return target?.isBuilding() ? target.centerTile : target?.tile;
    }
    const map = this.game.map;
    const seed = this.nativeThreat?.getBaseCenter(enemy ?? owner) ?? { rx: 0, ry: 0 };
    const nearby = findNativeHousePassableCell(map, seed, 5, this.game.currentTick);
    const tile = map.tiles.getByMapCoords((nearby?.rx ?? 0) + 2, (nearby?.ry ?? 0) + 2);
    return tile && map.isWithinBounds(tile) ? tile : undefined;
  }

  private selectNativeRallyTarget(enemy: ScenarioPlayer, difficulty: CampaignDifficulty): ScenarioTarget | undefined {
    const technos = this.game.getAllPlayers().flatMap((player) => player.getOwnedObjects(true))
      .filter((object) => object.isTechno())
      .sort((left, right) => left.id - right.id);
    let best = 0;
    let picks: ScenarioTarget[] = [];
    for (const target of technos) {
      const candidate = target.owner === enemy && !target.isDestroyed && target.isSpawned &&
        !target.limboData && target.zone !== ZoneType.Air;
      const tile = candidate && (target.isBuilding() ? target.centerTile : target.tile);
      let value = tile && this.map.isWithinBounds(tile) ? this.getStrategicTargetValue(target, difficulty) : 0;
      // AI_FindBestRallyTarget evaluates the cloak draw before the owner gate.
      const cloak = (target as ScenarioTarget & { cloakableTrait?: { isCloaked(): boolean } }).cloakableTrait;
      if (cloak?.isCloaked()) value = this.game.prng.generateRandomInt(0, best + 10);
      if (!candidate || value < best) continue;
      if (value > best) {
        best = value;
        picks = [];
      }
      picks.push(target);
    }
    const target = picks.length <= 1 ? picks[0] : picks[this.game.prng.generateRandomInt(0, picks.length - 1)];
    const tile = target?.isBuilding() ? target.centerTile : target?.tile;
    return tile && this.map.isWithinBounds(tile) ? target : undefined;
  }

  private createPreferredTargetFilter(preferred: number): (target: ScenarioTarget) => boolean {
    switch (preferred) {
      case 2: return (target) => target.isBuilding();
      case 3: return (target) => !!target.rules.harvester;
      case 4: return (target) => target.isInfantry();
      case 5: return (target) => target.isVehicle();
      case 6: return (target) => target.isBuilding() && !!target.rules.factory;
      case 7: return (target) => target.isBuilding() && !!target.rules.isBaseDefense;
      case 9: return (target) => target.isBuilding() && target.rules.power > 0;
      case 10: return (target) => target.isBuilding() && target.rules.maxNumberOccupants > 0;
      case 11: return (target) => target.isBuilding() && !!target.rules.needsEngineer;
      default: return () => false;
    }
  }

  private getStrategicTargetValue(target: ScenarioTarget, originalDifficulty?: CampaignDifficulty): number {
    const general = this.game.rules.ini.getSection('General');
    const difficulty = originalDifficulty ?? this.game.gameOpts?.campaignDifficulty ?? 'easy';
    const difficultyIndex = { hard: 0, medium: 1, easy: 2 }[difficulty];
    const configured = (key: string, fallback: number): number =>
      (typeof general?.getNumberArray === 'function'
        ? general.getNumberArray(key, /,\s*/, originalDifficulty ? [] : [fallback, fallback, fallback])[difficultyIndex]
        : undefined) ?? (originalDifficulty ? 0 : fallback);
    if (target.isVehicle()) {
      if (target.rules.harvester) return configured('AIIonCannonHarvesterValue', 1);
      const buildConst = new Set(
        originalDifficulty ? this.game.rules.ai.buildConst : typeof general?.getArray === 'function'
          ? general.getArray('BuildConst')
          : ['GACNST', 'NACNST', 'CACNST'],
      );
      if (target.rules.deploysInto && buildConst.has(target.rules.deploysInto)) {
        return configured('AIIonCannonMCVValue', 1);
      }
      if (target.rules.passengers > 0) return configured('AIIonCannonAPCValue', 1);
      return 2;
    }
    if (target.isBuilding()) {
      if (target.rules.constructionYard || target.rules.factory === 1) {
        return configured('AIIonCannonConYardValue', 10);
      }
      if (target.rules.factory === 3 && !target.rules.naval) {
        return configured('AIIonCannonWarFactoryValue', 100);
      }
      if (target.rules.power > 0) return configured('AIIonCannonPowerValue', 60);
      if (target.rules.isBaseDefense) return configured('AIIonCannonBaseDefenseValue', 35);
      if (target.rules.ini?.getBool?.('IsPlug')) return configured('AIIonCannonPlugValue', 40);
      if (target.rules.ini?.getBool?.('IsTemple')) return configured('AIIonCannonTempleValue', 40);
      if (originalDifficulty ? target.rules.ini?.getBool?.('HoverPad') : target.rules.helipad) {
        return configured('AIIonCannonHelipadValue', 20);
      }
      if (originalDifficulty && this.game.rules.ai.buildTech.includes(target.name)) {
        return configured('AIIonCannonTechCenterValue', 100);
      }
      return 4;
    }
    if (target.isInfantry()) {
      if (target.rules.engineer) return configured('AIIonCannonEngineerValue', 1);
      if (target.rules.ini?.getBool?.('VehicleThief')) return configured('AIIonCannonThiefValue', 1);
      return 2;
    }
    return 1;
  }

  private isLightningStormActive(): boolean {
    const trait = this.game.traits.get(SuperWeaponsTrait) as InstanceType<typeof SuperWeaponsTrait>;
    return trait.effects?.some((effect) => effect.type === SuperWeaponType.LightningStorm) ?? false;
  }

  private handleObjectDestroyed(object: object): void {
    this.baseDefenseCooldowns.delete(object as ScenarioTarget);
    this.nativeDefenseMissions.delete(object as ScenarioUnit);
    for (const [unit, pending] of [...this.pendingAircraftAttacks]) {
      if (unit === object) {
        this.pendingAircraftAttacks.delete(unit);
        continue;
      }
      if (pending.target === object) {
        this.continueAircraftPastLostTarget(unit, pending);
        continue;
      }
      if (pending.airport !== object && unit.airportBoundTrait?.preferredAirport !== object) continue;
      const replacement = this.findScenarioAircraftAirport(unit);
      if (!replacement) {
        this.continueAircraftPastUnavailableAirport(unit, pending);
        continue;
      }
      pending.airport = replacement;
      pending.airportId = replacement.id;
      pending.airportName = replacement.name;
      if (unit.airportBoundTrait) unit.airportBoundTrait.preferredAirport = replacement;
    }
    if (this.isScenarioUnit(object)) {
      const destroyedUnit = object as ScenarioUnit;
      for (const instance of this.instances.values()) {
        if (!instance.units.has(destroyedUnit)) continue;
        for (const state of this.teamWideScriptStates.get(instance)?.values() ?? []) {
          if (!state.dispatched.has(destroyedUnit.id)) continue;
          state.completed.add(destroyedUnit.id);
          this.advanceTeamWideScript(instance, state);
        }
      }
    }
  }

  private scheduleAiGuardAutoDeployment(
    unit: ScenarioUnit,
    mission: ScenarioAutoDeployWait['mission'],
  ): void {
    if (!this.canAiGuardAutoDeploy(unit)) {
      this.pendingAiGuardAutoDeployments.delete(unit);
      return;
    }
    const difficulty = this.game.gameOpts?.campaignDifficulty ?? 'easy';
    const delays = this.game.rules.general.aiAutoDeployFrameDelay ?? [15, 25, 100];
    const delay = Math.max(0, Math.floor(delays[{ hard: 0, medium: 1, easy: 2 }[difficulty]] ?? 100));
    this.pendingAiGuardAutoDeployments.set(unit, {
      deadlineTick: this.game.currentTick + delay,
      mission,
      startTick: this.game.currentTick,
      unit,
    });
  }

  private canAiGuardAutoDeploy(unit: ScenarioUnit): boolean {
    return unit.owner?.scenarioPlayerControl === false && unit.isInfantry?.() && !!unit.deployerTrait &&
      unit.rules.deployer === true && unit.rules.deployFire === true &&
      // An absent UndeployDelay parses as zero in this runtime and represents
      // the native INI default (-1): movement may explicitly undeploy it.
      (unit.rules.undeployDelay ?? 0) <= 0 && unit.rules.immuneToRadiation !== true;
  }

  private runAiGuardAutoDeployments(currentTick: number): void {
    for (const [unit, pending] of [...this.pendingAiGuardAutoDeployments]) {
      if (
        unit.isDestroyed || !unit.isSpawned || !unit.guardMode ||
        !this.canAiGuardAutoDeploy(unit)
      ) {
        this.pendingAiGuardAutoDeployments.delete(unit);
        continue;
      }
      // GAME.EXE uses `frame > missionStart + delay`; equality must retain
      // the standing sequence for one more frame.
      if (currentTick <= pending.deadlineTick) continue;
      // Guard/AreaGuard can temporarily chase or engage a target without
      // changing mission. Native auto-deploy keeps the original mission-start
      // deadline but waits until locomotion stops and an active target is on
      // the same cell. Do not reset the timer: once the unit settles it may
      // deploy immediately if the deadline has already elapsed.
      if (unit.moveTrait && unit.moveTrait.moveState !== MoveState.Idle) continue;
      const currentTargetTile = unit.attackTrait?.currentTarget?.tile;
      if (currentTargetTile && (
        currentTargetTile.rx !== unit.tile.rx || currentTargetTile.ry !== unit.tile.ry
      )) continue;
      this.pendingAiGuardAutoDeployments.delete(unit);
      if (unit.deployerTrait!.isDeployed()) continue;
      unit.deployerTrait!.setDeployed(true);
      this.aiGuardAutoDeployedUnits.add(unit);
      this.aiGuardAutoDeployments.push({
        deadlineTick: pending.deadlineTick,
        deployedTick: currentTick,
        mission: pending.mission,
        owner: unit.owner.scenarioHouseName ?? unit.owner.country?.name,
        rx: unit.tile?.rx,
        ry: unit.tile?.ry,
        startTick: pending.startTick,
        unitId: unit.id,
        unitName: unit.name,
      });
      if (this.aiGuardAutoDeployments.length > 200) this.aiGuardAutoDeployments.shift();
    }
  }

  private prepareAiAutoDeployedUnitForMove(unit: ScenarioUnit): void {
    this.clearScenarioGuardHoldPosition(unit);
    this.pendingAiGuardAutoDeployments.delete(unit);
    // Native Infantry Move mission emits the undeploy sequence for this exact
    // no-delay DeployFire class. Explicit movement opcodes may therefore pack
    // up a scripted deployer; attack acquisition below narrows this to units
    // which were eligible for automatic Guard deployment.
    if (unit.owner?.scenarioPlayerControl === false && unit.isInfantry?.() &&
      unit.deployerTrait?.isDeployed() && (unit.rules?.undeployDelay ?? 0) <= 0) {
      unit.deployerTrait.setDeployed(false);
    }
    this.aiGuardAutoDeployedUnits.delete(unit);
  }

  private prepareAiAutoDeployedUnitForAttack(unit: ScenarioUnit): void {
    this.clearScenarioGuardHoldPosition(unit);
    this.pendingAiGuardAutoDeployments.delete(unit);
    // Attack/Hunt only cancels the deployment that the preceding Guard
    // mission itself entered. An authored Deploy opcode is tactical state and
    // must not be silently undone merely because the infantry shares E1's
    // Deployer/DeployFire rules.
    if (!this.aiGuardAutoDeployedUnits.has(unit)) return;
    this.aiGuardAutoDeployedUnits.delete(unit);
    if (unit.deployerTrait?.isDeployed()) unit.deployerTrait.setDeployed(false);
  }

  private runGuardAreaWaits(currentTick: number): void {
    for (const [unit, wait] of [...this.guardAreaWaits]) {
      // A previous member from this TeamClass may already have released the
      // whole GuardArea cohort during this pass.
      if (this.guardAreaWaits.get(unit) !== wait) continue;
      if (
        wait.instance.stopped || !wait.instance.units.has(unit) ||
        unit.isDestroyed || !unit.isSpawned
      ) {
        this.guardAreaWaits.delete(unit);
        continue;
      }
      if (wait.instance.nativeDamageRegroup) continue;
      if (currentTick < wait.deadlineTick) continue;
      // GuardArea is one TeamClass mission, even though passengers reach it on
      // slightly different object ticks after parachuting or unloading.  If
      // the first member advanced independently, queueTeamWaypointMove would
      // correctly dispatch the whole group, but each later per-unit deadline
      // would then cancel that freshly queued move.  SOV01 exposed the exact
      // failure: only the first Conscript from each seven-man paradrop reached
      // the rendezvous while the other eighteen remained at their drop cells.
      // Release every live member waiting on this same script line atomically.
      const cohort = [...this.guardAreaWaits].filter(([, candidate]) =>
        candidate.instance === wait.instance && candidate.script === wait.script &&
        candidate.index === wait.index,
      );
      const members = cohort.flatMap(([member, candidate]) => {
        this.guardAreaWaits.delete(member);
        return !candidate.instance.stopped && candidate.instance.units.has(member) &&
          member.isSpawned && !member.isDestroyed ? [member] : [];
      });
      const nextIndex = wait.index + 1;
      if (nextIndex === wait.script.actions.length) {
        // End of script releases the team, leaving each member's Guard mission active.
        for (const member of members) this.finishUnitScript(wait.instance, member);
        continue;
      }
      for (const member of members) {
        member.resetGuardModeToIdle();
        // The Guard timer changes the TeamType mission immediately. If a
        // passive scan acquired a target, stop that temporary fight before the
        // shared next ScriptType line is appended.
        member.unitOrderTrait.cancelAllTasks();
      }
      for (const member of members) {
        this.queueScriptStep(wait.instance, member, wait.script, nextIndex);
      }
    }
  }

  /**
   * RA2 keeps an airport-bound aircraft's TeamType attack mission while it
   * returns to a dock and reloads.  A single sortie is therefore not the end
   * of a ScriptType attack line.  Keep the unit task queue empty while it is
   * out of ammo so WingedLocomotor can perform its native dock/reload cycle,
   * then replay the same script line until the selected target is gone.
   */
  private runPendingAircraftAttacks(): void {
    for (const [unit, pending] of [...this.pendingAircraftAttacks]) {
      const { actionIndex, instance, script, target } = pending;
      if (
        instance.stopped || !instance.units.has(unit) || unit.isDestroyed || !unit.isSpawned
      ) {
        this.pendingAircraftAttacks.delete(unit);
        continue;
      }
      if (instance.nativeDamageRegroup) continue;
      if (pending.targetDetached || !this.isQuarryTargetLive(target) || this.game.areFriendly(unit, target)) {
        this.continueAircraftPastLostTarget(unit, pending);
        continue;
      }
      if (!unit.unitOrderTrait.isIdle()) continue;
      const ammo = unit.ammoTrait;
      if (ammo && ammo.ammo < ammo.maxAmmo) {
        const airport = this.findScenarioAircraftAirport(unit, pending.airport);
        if (airport) {
          pending.airport = airport;
          pending.airportId = airport.id;
          pending.airportName = airport.name;
        }
        if (!airport) {
          this.continueAircraftPastUnavailableAirport(unit, pending);
          continue;
        }
        if (airport?.dockTrait?.isDocked(unit)) continue;
        if (pending.dockQueued) {
          // A vanished MoveToDockTask did not dock (usually because it was
          // started in the same tick that an attack-move child cancelled).
          // Clear the attempt and retry on a later, settled movement tick.
          pending.dockQueued = false;
          continue;
        }
        if (
          airport?.isSpawned &&
          unit.moveTrait.moveState !== MoveState.PlanMove &&
          unit.moveTrait.moveState !== MoveState.Moving
        ) {
          pending.dockQueued = true;
          unit.unitOrderTrait.addTask(new MoveToDockTask(this.game, airport));
        }
        continue;
      }
      this.recordAircraftAttack({
        kind: 'reload-complete',
        tick: this.game.currentTick,
        unitId: unit.id,
        teamId: instance.definition.id,
        scriptId: script.id,
        actionIndex,
        targetId: target.id,
        targetName: target.name,
        airportId: pending.airportId,
        airportName: pending.airportName,
        docked: pending.airport?.dockTrait?.isDocked(unit) === true,
        ammo: ammo?.ammo,
        maxAmmo: ammo?.maxAmmo,
      });
      this.pendingAircraftAttacks.delete(unit);
      this.queueScriptStep(instance, unit, script, actionIndex);
    }
  }

  private findScenarioAircraftAirport(
    unit: ScenarioUnit,
    candidate?: AirportBuilding,
  ): AirportBuilding | undefined {
    const isUsable = (airport: AirportBuilding | undefined): airport is AirportBuilding =>
      !!airport && airport.isSpawned && !airport.isDestroyed;
    if (isUsable(candidate)) return candidate;
    const preferred = unit.airportBoundTrait?.preferredAirport;
    if (isUsable(preferred)) return preferred;
    const available = unit.airportBoundTrait?.findAvailableAirport(unit);
    return isUsable(available) ? available : undefined;
  }

  private continueAircraftPastUnavailableAirport(
    unit: ScenarioUnit,
    pending: ScenarioPendingAircraftAttack,
  ): void {
    const { actionIndex, instance, script, target } = pending;
    if (
      instance.stopped || !instance.units.has(unit) || unit.isDestroyed || !unit.isSpawned ||
      this.pendingAircraftAttacks.get(unit) !== pending
    ) {
      this.pendingAircraftAttacks.delete(unit);
      return;
    }
    this.recordAircraftAttack({
      kind: 'no-airport-continue',
      tick: this.game.currentTick,
      unitId: unit.id,
      teamId: instance.definition.id,
      scriptId: script.id,
      actionIndex,
      targetId: target.id,
      targetName: target.name,
      ammo: unit.ammoTrait?.ammo,
      maxAmmo: unit.ammoTrait?.maxAmmo,
    });
    if (!unit.unitOrderTrait.isIdle()) unit.unitOrderTrait.cancelAllTasks();
    this.pendingAircraftAttacks.delete(unit);
    this.queueScriptStep(instance, unit, script, actionIndex + 1);
  }

  private continueAircraftPastLostTarget(
    unit: ScenarioUnit,
    pending: ScenarioPendingAircraftAttack,
  ): void {
    const { actionIndex, instance, script } = pending;
    if (
      instance.stopped || !instance.units.has(unit) || unit.isDestroyed || !unit.isSpawned
    ) {
      this.pendingAircraftAttacks.delete(unit);
      return;
    }
    // Losing a target exhausts only the selected object, not the quarry
    // line. Re-evaluate the same ScriptType action so another matching target
    // can be selected; only an empty quarry advances to the fallback line.
    // Queue it immediately behind the cancelling attack/return task. If we
    // wait for a fully empty queue, WingedLocomotor gets the first chance each
    // tick and repeatedly inserts MoveToDockTask before the scenario runtime
    // can observe idleness.
    if (!unit.unitOrderTrait.isIdle()) unit.unitOrderTrait.cancelAllTasks();
    this.pendingAircraftAttacks.delete(unit);
    this.queueScriptStep(instance, unit, script, actionIndex);
  }

  private runAiTriggers(): void {
    const players = this.game.getAllPlayers();
    for (const [index, owner] of players.entries()) {
      const lobbyDifficulty = owner.aiTriggerDifficulty;
      const automationActive = this.isAiAutomationActive(owner);
      if (owner.defeated || owner.isNeutral || owner.isObserver || owner.scenarioPlayerControl ||
        owner.scenarioMultiplayPassive || (!lobbyDifficulty && !automationActive)) continue;
      const difficulty = lobbyDifficulty ?? this.game.gameOpts.campaignDifficulty ?? 'easy';
      const delay = this.getAiTeamDelayTicks(difficulty, !!lobbyDifficulty);
      const due = this.nextAiTriggerTickByHouse.get(owner) ?? (lobbyDifficulty ? delay + index * 175 : 0);
      if (this.game.currentTick < due) continue;
      this.nextAiTriggerTickByHouse.set(owner, this.game.currentTick + delay);
      const scenarioHouse = owner.scenarioHouseName;
      const ratio = this.aiTriggerRatios.get(owner) ?? (scenarioHouse
        ? this.map.mapFile?.getSection(scenarioHouse)?.getNumber('RatioAITriggerTeam', 100) ?? 100
        : 100);
      if (this.game.prng.generateRandomInt(1, 100) > ratio || !automationActive) continue;

      const enemy = this.getAiTriggerEnemy(owner, players);
      const teams = this.getAiTriggerTeamCounts(owner);
      const totalCap = this.getTotalAiTeamCap(difficulty, !!lobbyDifficulty);
      const maxDefense = this.readAiTeamDifficultyNumber('MaximumAIDefensiveTeams', difficulty, 2, !!lobbyDifficulty);
      let defenseFull = teams.defense > maxDefense;
      if (teams.total >= totalCap && teams.defense >= Math.floor(teams.total / 2) &&
        this.removeOldestAiDefenseTeam(owner)) {
        teams.total--;
        defenseFull = true;
      }
      if (teams.total >= totalCap) continue;
      const minDefense = this.readAiTeamDifficultyNumber('MinimumAIDefensiveTeams', difficulty, 1, !!lobbyDifficulty);
      const useMinDefense = this.game.rules?.ini?.getSection('General')?.getBool?.('UseMinDefenseRule', true) ?? false;
      const needsDefense = !enemy || (useMinDefense && teams.defense < minDefense);
      const eligible = [...this.map.getScenarioAiTriggers()].filter((trigger) => {
        if (!trigger.enabled || !trigger.difficulties[difficulty] || (lobbyDifficulty && !trigger.isForSkirmish) ||
          !this.triggerOwnerMatches(trigger, owner) || !this.triggerSideMatches(trigger, owner)) return false;
        const primary = this.map.getScenarioTeam(trigger.primaryTeamId);
        if (!primary) return false;
        const secondary = trigger.secondaryTeamId ? this.map.getScenarioTeam(trigger.secondaryTeamId) : undefined;
        const baseDefense = !!(primary.isBaseDefense || secondary?.isBaseDefense);
        if (baseDefense ? defenseFull : needsDefense) return false;
        return this.aiTriggerConditionMet(trigger, owner, enemy) && this.aiTriggerHasAvailableTeam(trigger, owner, enemy);
      });
      const selected = this.selectWeightedAiTrigger(eligible);
      if (selected) this.startAiTriggerTeam(selected, owner, 'automatic');
    }
  }

  getNativeAiEnemy(owner: ScenarioPlayer): ScenarioPlayer | undefined {
    return this.nativeThreat?.getEnemy(owner);
  }

  usesNativeVisibility(): boolean {
    return !!this.nativeThreat;
  }

  getNativeAirTargets(cell: { rx: number; ry: number }, radius: number): Iterable<object> {
    return this.nativeThreat?.getAirTargets(cell, radius) ?? [];
  }

  getNativeCombatZone(object: object): ZoneType | undefined {
    return this.nativeThreat?.getCombatZone(object as ScenarioTarget);
  }

  getNativeEngineerLostBuilding(owner: ScenarioPlayer, unit: ScenarioTarget): ScenarioTarget | undefined {
    const target = this.nativeThreat?.getLostBuilding(owner);
    if (target && this.game.isValidTarget(target) &&
      nativeTeamDistance(this.nativeRescueObjectCoords(unit), this.nativeRescueObjectCoords(target)) < 0xf00) return target;
  }

  refreshNativeThreat(object: object): void {
    this.nativeThreat?.spatial.refresh(object);
  }

  getNativePathThreat(value: object): NativePathThreat | undefined {
    const spatial = this.nativeThreat?.spatial;
    if (!spatial || !this.isScenarioUnit(value)) return;
    const unit = value as ScenarioUnit;
    const owner = unit.owner;
    if (!owner.aiTriggerDifficulty) return;
    const team = this.memberInstanceByUnit.get(unit);
    const avoidsThreats = team?.owner === owner && !team.stopped && team.definition.avoidThreats;
    const coefficient = avoidsThreats ? 1 : readNativeScalar(unit.rules.ini, 'ThreatAvoidanceCoefficient', 0);
    if (!(coefficient > 0.00001)) return;
    return { coefficient, at: (tile) => spatial.at(owner, tile), snapshot: { owner, revision: spatial.getRevision(owner) } };
  }

  private getAiTriggerEnemy(owner: ScenarioPlayer, players: ScenarioPlayer[]): ScenarioPlayer | undefined {
    if (this.nativeThreat && owner.aiTriggerDifficulty) return this.getNativeAiEnemy(owner);
    const angerTarget = this.getScenarioEnemyHouse(owner);
    if (angerTarget) return angerTarget;
    return players.find((candidate) => candidate !== owner && !candidate.isNeutral && !candidate.isObserver &&
      !candidate.scenarioMultiplayPassive && !candidate.defeated && !this.game.alliances.areAllied(owner, candidate));
  }

  private isAutocreateActive(owner: ScenarioPlayer): boolean {
    const houseId = this.getCanonicalHouseId(owner);
    return houseId !== undefined && this.autocreateHouses.has(houseId);
  }

  private isAiAutomationActive(owner: ScenarioPlayer): boolean {
    if (owner.aiTriggerDifficulty) return !this.stoppedLobbyAiTriggerHouses.has(owner);
    const houseId = this.getCanonicalHouseId(owner);
    return houseId !== undefined && !this.stoppedAiTriggerHouses.has(houseId) &&
      this.aiTriggerHouses.has(houseId);
  }

  private triggerOwnerMatches(trigger: ScenarioAiTriggerType, owner: ScenarioPlayer): boolean {
    const name = trigger.ownerName.toUpperCase();
    return name === '<ALL>' || owner.scenarioHouseName?.toUpperCase() === name ||
      owner.country?.name?.toUpperCase() === name || owner.scenarioAliases.some((alias) => alias.toUpperCase() === name);
  }

  private teamOwnerMatches(team: ScenarioTeamType, owner: ScenarioPlayer): boolean {
    const name = team.houseName?.toUpperCase();
    return !name || owner.scenarioAliases.some(alias => alias.toUpperCase() === name) ||
      owner.scenarioHouseName?.toUpperCase() === name || owner.country?.name.toUpperCase() === name;
  }

  private triggerSideMatches(trigger: ScenarioAiTriggerType, owner: ScenarioPlayer): boolean {
    return trigger.sideIndex < 1 || trigger.sideIndex > 3 || owner.country?.side === trigger.sideIndex - 1;
  }

  private installAiTriggerTechThresholds(): void {
    if (!this.game.rules?.hasObject) return;
    const teamThresholds = new Map<string, { campaign: number; multiplayer: number }>();
    for (const trigger of this.map.getScenarioAiTriggers?.() ?? []) {
      const threshold = { campaign: 0, multiplayer: 0 };
      for (const id of [trigger.primaryTeamId, trigger.secondaryTeamId]) {
        const team = id && this.map.getScenarioTeam(id);
        if (!team) continue;
        let levels = teamThresholds.get(team.id);
        if (!levels) {
          levels = { campaign: 0, multiplayer: 0 };
          // AITriggerType post-read (0x0041FA5C) derives these values once from
          // TaskForce members. Scripted changes to TechnoType stay independent.
          const force = this.map.getScenarioTaskForce(team.taskForceId);
          for (const { objectName } of force?.entries ?? []) {
            const type = this.lookupObjectType(objectName);
            if (type === undefined) continue;
            const level = this.game.rules.getObject(objectName, type).techLevel;
            if (level > levels.campaign) levels.campaign = level;
            if (level > levels.multiplayer) levels.multiplayer = level;
            else if (level === -1) levels.multiplayer = 11;
          }
          teamThresholds.set(team.id, levels);
        }
        threshold.campaign = Math.max(threshold.campaign, levels.campaign);
        threshold.multiplayer = Math.max(threshold.multiplayer, levels.multiplayer);
      }
      this.aiTriggerTechThresholds.set(trigger.id, threshold);
    }
  }

  private aiTriggerHasAvailableTeam(trigger: ScenarioAiTriggerType, owner: ScenarioPlayer, enemy?: ScenarioPlayer): boolean {
    const primary = this.map.getScenarioTeam(trigger.primaryTeamId);
    if (!primary) return false;
    const secondary = trigger.secondaryTeamId ? this.map.getScenarioTeam(trigger.secondaryTeamId) : undefined;
    const teams = secondary ? [primary, secondary] : [primary];
    const levels = this.aiTriggerTechThresholds.get(trigger.id);
    const threshold = (owner.aiTriggerDifficulty ? levels?.multiplayer : levels?.campaign) ?? 0;
    if (threshold > (owner.production?.maxTechLevel ?? Infinity)) return false;
    const recruits = owner.aiTriggerDifficulty ? [] : owner.getOwnedObjects(true).filter(this.isScenarioUnit);
    return teams.every((team) => {
      if (team.max >= 0 && this.getReservedTeamCount(team, owner) >= team.max) return false;
      const taskForce = this.map.getScenarioTaskForce(team.taskForceId);
      if (!taskForce) return false;
      const members = taskForce.entries.map(({ objectName }) => {
        const type = this.lookupObjectType(objectName);
        return type === undefined ? undefined : this.game.rules.getObject(objectName, type);
      });
      if (enemy && !this.aiTriggerTeamZonesAdmit(team, members, owner, enemy)) return false;
      // HouseClass::Has_Factories_For_TeamType (0x00509610) admits an online
      // factory independently of prerequisites. Campaign can also recruit.
      return taskForce.entries.every(({ objectName }, index) => {
        const member = members[index];
        if (member && owner.production?.hasOnlineFactoryFor(member)) return true;
        return recruits.some((unit) =>
          unit.name === objectName && unit.isSpawned && !unit.isDestroyed && unit.tile &&
          this.isRecruitmentCandidate(team, unit, trigger.id),
        );
      });
    });
  }

  private aiTriggerTeamZonesAdmit(
    team: ScenarioTeamType,
    members: ReadonlyArray<{ naval?: boolean; passengers?: number; movementZone?: MovementZone } | undefined>,
    owner: ScenarioPlayer,
    enemy: ScenarioPlayer,
  ): boolean {
    if (team.isBaseDefense || members.some(member => member?.naval && !member.passengers)) return true;
    let movementZone: MovementZone | undefined = MovementZone.Fly;
    for (const member of members) {
      if (member?.movementZone !== undefined) movementZone = combineScenarioAiTeamZones(movementZone, member.movementZone);
    }
    const needsTransportCrossing = members.some(member => member?.naval && !!member.passengers);
    if (owner.aiTriggerDifficulty && this.nativeThreat) {
      const emptyBaseCell = { rx: 0, ry: 0 };
      const own = this.nativeThreat.getBaseCenter(owner) ?? emptyBaseCell;
      const theirs = this.nativeThreat.getBaseCenter(enemy) ?? emptyBaseCell;
      // AITriggerTypeClass at 0x0041FEE0 uses the raw MapClass zone table
      // with bridge-cell projection disabled for both House base centers.
      const sharesNativeZone = (zone: MovementZone | undefined) => zone === undefined ||
        this.map.getNativeMovementZoneId(own, zone, false) === this.map.getNativeMovementZoneId(theirs, zone, false);
      const shareZone = sharesNativeZone(movementZone);
      return needsTransportCrossing ? !shareZone && sharesNativeZone(MovementZone.Amphibious) : shareZone;
    }
    if (!this.map.terrain?.getIslandIdMap) return true;
    const ownBase = this.getAiTriggerBaseTile(owner);
    const enemyBase = this.getAiTriggerBaseTile(enemy);
    if (!ownBase || !enemyBase) return true;
    const sameZone = (zone: MovementZone | undefined) => {
      if (zone === MovementZone.Fly || zone === undefined) return true;
      const islands = this.map.terrain.getIslandIdMap(...getScenarioAiTeamZoneGraph(zone));
      const islandAt = (base: ScenarioTile) => {
        const nearby = islands.get(base, false) ?? new RadialTileFinder(
          this.map.tiles, this.map.mapBounds, base, { width: 1, height: 1 }, 1, 3,
          (candidate) => islands.get(candidate, false) !== undefined,
        ).getNextTile();
        return typeof nearby === 'number' ? nearby : nearby && islands.get(nearby, false);
      };
      return islandAt(ownBase) === islandAt(enemyBase);
    };
    const shareZone = sameZone(movementZone);
    return needsTransportCrossing ? !shareZone && sameZone(MovementZone.Amphibious) : shareZone;
  }

  private getAiTriggerBaseTile(owner: ScenarioPlayer): ScenarioTile | undefined {
    const alternative = this.alternateBaseCenters.get(owner);
    if (alternative) return alternative;
    const start = this.map.startingLocations?.[owner.startLocation];
    if (start) return this.map.tiles.getByMapCoords(start.x, start.y);
    const building = [...(owner.buildings ?? [])].find((object) => object.isSpawned && !object.isDestroyed);
    return building?.centerTile as ScenarioTile | undefined;
  }

  private aiTriggerConditionMet(
    trigger: ScenarioAiTriggerType, owner: ScenarioPlayer, enemy: ScenarioPlayer | undefined,
  ): boolean {
    const condition = trigger.condition;
    if (condition.type === ScenarioAiTriggerConditionType.None) return true;
    if (condition.type === ScenarioAiTriggerConditionType.HouseOwns) {
      return compareScenarioAiTriggerValue(this.countOwnedObjects(owner, condition.objectName), condition.comparison);
    }
    if (!enemy) return false;
    switch (condition.type) {
      case ScenarioAiTriggerConditionType.EnemyOwns:
        return compareScenarioAiTriggerValue(this.countOwnedObjects(enemy, condition.objectName), condition.comparison);
      case ScenarioAiTriggerConditionType.NeutralOwns: {
        const civilian = this.game.getCivilianPlayer?.() ?? this.game.getAllPlayers().find((candidate) =>
          candidate.country?.side === SideType.Civilian);
        return !!civilian && compareScenarioAiTriggerValue(this.countOwnedObjects(civilian, condition.objectName), condition.comparison);
      }
      case ScenarioAiTriggerConditionType.EnemyCashExceeds:
        return compareScenarioAiTriggerValue(enemy.credits, condition.comparison);
      case ScenarioAiTriggerConditionType.EnemyPowerYellow:
        return this.getPowerSurplus(enemy) < 100;
      case ScenarioAiTriggerConditionType.EnemyPowerRed:
        return this.getPowerSurplus(enemy) < 0;
      case ScenarioAiTriggerConditionType.IronCurtainNearlyCharged:
        return this.hasNearlyChargedSuperWeapon(owner, SuperWeaponType.IronCurtain);
      case ScenarioAiTriggerConditionType.ChronosphereNearlyCharged:
        return this.hasNearlyChargedSuperWeapon(owner, SuperWeaponType.ChronoSphere);
    }
  }

  private countOwnedObjects(player: ScenarioPlayer, objectName?: string): number {
    if (!objectName) return 0;
    const name = objectName.toUpperCase();
    return player.getOwnedObjects().filter((object) =>
      object.name.toUpperCase() === name && object.isSpawned && !object.isDestroyed).length;
  }

  private getPowerSurplus(player: ScenarioPlayer): number {
    const trait = player.powerTrait;
    if (!trait || !('power' in trait) || !('drain' in trait)) return 0;
    const { power, drain } = trait.getEffectivePower?.() ?? trait as unknown as ScenarioPowerState;
    return (power | 0) - (drain | 0) | 0;
  }

  private hasNearlyChargedSuperWeapon(owner: ScenarioPlayer, type: SuperWeaponType): boolean {
    const trait = owner.superWeaponsTrait;
    if (!trait) return false;
    const declarations = this.game.rules.superWeaponRules;
    const firstType = declarations && [...declarations].find(([, rules]) => rules.type === type);
    const instances = firstType ? [trait.superWeapons.get(firstType[0])] : trait.superWeapons.values();
    for (const value of instances) {
      if (!value || typeof value !== 'object' || !('rules' in value) || !('status' in value)) continue;
      const superWeapon = value as {
        chargeTicks?: number;
        fullRechargeTicks?: number;
        rechargeTicks?: number;
        rules: { type?: SuperWeaponType };
        status: SuperWeaponStatus;
      };
      if (superWeapon.rules.type !== type) continue;
      const recharge = superWeapon.fullRechargeTicks ?? superWeapon.rechargeTicks ?? 0;
      if (superWeapon.status === SuperWeaponStatus.Ready) return true;
      return recharge > 0 && (superWeapon.chargeTicks ?? Infinity) <=
        (1 - this.game.rules.general.aiMinorSuperReadyPercent) * recharge;
    }
    return false;
  }

  private selectWeightedAiTrigger(triggers: readonly ScenarioAiTriggerType[]): ScenarioAiTriggerType | undefined {
    const weights = triggers.map((trigger) => ({
      trigger,
      weight: Math.trunc(this.aiTriggerRecords.get(trigger.id)?.weight ?? trigger.weightCurrent),
    }));
    const priority = weights.filter(({ weight }) => weight === 5000);
    const candidates = priority.length ? priority : weights.filter(({ weight }) => weight > 0);
    const total = candidates.reduce((sum, { weight }) => sum + weight, 0);
    if (!total) return undefined;
    let roll = total === 1 ? 1 : this.game.prng.generateRandomInt(1, total);
    for (const { trigger, weight } of candidates) {
      roll -= weight;
      if (roll <= 0) return trigger;
    }
  }

  private startAiTriggerTeam(
    trigger: ScenarioAiTriggerType,
    owner: ScenarioPlayer,
    selectionSource: 'automatic' | 'forced-e2e' = 'automatic',
  ): void {
    const difficulty = owner.aiTriggerDifficulty ?? this.game.gameOpts?.campaignDifficulty ?? 'easy';
    if (this.getAiTriggerTeamCounts(owner).total >= this.getTotalAiTeamCap(difficulty, !!owner.aiTriggerDifficulty)) return;
    const teamIds = [trigger.primaryTeamId, trigger.secondaryTeamId].filter((id): id is string => !!id);
    // Forming one of the selected types cancels the entire native draw.
    if (this.recruitmentRequests.some((request) => request.owner === owner &&
      request.mode === 'create-on-availability' && teamIds.includes(request.definition.id))) return;
    for (const teamId of teamIds) {
      const definition = this.map.getScenarioTeam(teamId);
      if (!definition || (definition.max >= 0 && this.getReservedTeamCount(definition, owner) >= definition.max)) continue;
      this.queueMissingTeamUnits(definition, owner, trigger.id);
      const accepted = this.createTeamForOwner(definition, owner, [], trigger.id, true);
      const pending = this.recruitmentRequests.some((request) => request.owner === owner &&
        request.mode === 'create-on-availability' && request.definition.id === definition.id);
      this.recordAiTriggerSelection(trigger, definition, owner,
        pending ? 'waiting-for-formation' : accepted ? 'formed' : 'rejected', selectionSource);
    }
    this.queueOutstandingRecruitmentUnits(owner);
  }

  private recordAiTriggerSelection(
    trigger: ScenarioAiTriggerType,
    definition: ScenarioTeamType,
    owner: ScenarioPlayer,
    result: string,
    source: 'automatic' | 'forced-e2e',
  ): void {
    this.aiTriggerSelections.push({
      triggerId: trigger.id,
      teamId: definition.id,
      owner: owner.scenarioHouseName ?? owner.country?.name,
      result,
      source,
      tick: this.game.currentTick,
    });
    if (this.aiTriggerSelections.length > 200) this.aiTriggerSelections.shift();
  }

  private queueMissingTeamUnits(
    definition: ScenarioTeamType,
    owner: ScenarioPlayer,
    aiTriggerId?: string,
  ): void {
    const taskForce = this.map.getScenarioTaskForce(definition.taskForceId);
    const production = owner.production;
    if (!taskForce || !production || owner.aiTriggerDifficulty || !this.isHouseProductionActive(owner)) return;
    const availableUnits = owner.getOwnedObjects(true).filter(
      (object) => this.isScenarioUnit(object) && object.isSpawned && !object.isDestroyed && !!object.tile &&
        this.isRecruitmentCandidate(definition, object, aiTriggerId),
    );
    for (const entry of taskForce.entries) {
      const objectType = this.findObjectType(entry.objectName);
      const rules = this.game.rules.getObject(entry.objectName, objectType);
      if (!production.isAvailableForProduction(rules)) continue;
      const queue = production.getQueueForObject(rules);
      const availableCount = availableUnits.filter((unit) => unit.name === entry.objectName).length;
      const queuedCount = queue.getAll().filter((item) => item.rules.name === entry.objectName)
        .reduce((total, item) => total + item.quantity, 0);
      const missing = Math.max(0, entry.count - availableCount - queuedCount);
      if (missing) queue.push(rules, missing, rules.cost);
    }
  }

  private queueOutstandingRecruitmentUnits(ownerFilter?: ScenarioPlayer): void {
    const owners = new Set(this.recruitmentRequests
      .map((request) => request.owner)
      .filter((owner) => !ownerFilter || owner === ownerFilter));
    for (const owner of owners) {
      const production = owner.production;
      if (!production || owner.aiTriggerDifficulty || !this.isHouseProductionActive(owner)) continue;
      const requiredByName = new Map<string, number>();
      for (const request of this.recruitmentRequests) {
        if (request.owner !== owner) continue;
        for (const [name, count] of request.remainingByName) {
          requiredByName.set(name, (requiredByName.get(name) ?? 0) + count);
        }
      }
      for (const [name, required] of requiredByName) {
        const objectType = this.findObjectType(name);
        const rules = this.game.rules.getObject(name, objectType);
        if (!production.isAvailableForProduction(rules)) continue;
        const queue = production.getQueueForObject(rules);
        const queued = queue.getAll().filter((item) => item.rules.name === name)
          .reduce((total, item) => total + item.quantity, 0);
        const missing = Math.max(0, required - queued);
        if (missing) queue.push(rules, missing, rules.cost);
      }
    }
  }

  /** Source for the native House's unit, infantry and aircraft production slots. */
  chooseNativeTeamProduction(owner: ScenarioPlayer, type: NativeMobileObjectType): boolean {
    const difficulty = owner.aiTriggerDifficulty;
    const production: Production | undefined = owner.production;
    if (!difficulty || !production) return false;
    if (production.getNativeMobileChoice(type)) return true;
    const needs = new Map<string, { count: number; createdTick: number }>();
    for (const request of this.recruitmentRequests) {
      if (request.owner !== owner) continue;
      for (const [name, count] of request.remainingByName) {
        const need = needs.get(name);
        if (need) need.count += count;
        else needs.set(name, { count, createdTick: request.createdTick });
      }
    }
    for (const unit of owner.getOwnedObjectsByType(type)) {
      const need = needs.get(unit.name);
      if (need && need.count > 0 && this.isScenarioUnit(unit) && this.isNativeProductionRecruitable(unit)) {
        need.count--;
      }
    }
    const candidates: NativeUnitNeed<NativeMobileProductionChoice>[] = [];
    if (needs.size) {
      for (const object of production.allAvailableObjects) {
        const need = needs.get(object.name);
        if (object.type !== type || !need || need.count <= 0 || !production.canNativeComputerBuild(object)) continue;
        const rule = this.game.rules.getObject(object.name, type);
        const cost = production.getObjectCost(rule);
        if (cost > owner.credits) continue;
        candidates.push({ ...need, type: rule });
      }
    }
    const probabilities = this.game.rules.ini.getSection('General')?.getNumberArray('FillEarliestTeamProbability') ?? [];
    const probability = nativeDifficultyValue(probabilities, difficulty);
    const choice = chooseNativeUnit(candidates, probability,
      (min, max) => min === max ? min : this.game.prng.generateRandomInt(min, max));
    if (!choice) return false;
    // HouseClass holds one type per mobile class. Each idle physical factory
    // can start that same choice until a product exit or abandonment clears it.
    production.setNativeMobileChoice(type, choice);
    return true;
  }

  private isNativeProductionRecruitable(unit: ScenarioUnit): boolean {
    if (!unit.isSpawned || unit.isDestroyed || this.assignedUnits.has(unit) ||
      this.initialUnitMetadata.get(unit)?.recruitable === false) return false;
    const task = unit.unitOrderTrait.getCurrentTask();
    const mission = unit.unitOrderTrait.isIdle() ? unit.guardArea && !unit.guardArea.holdGround ? 'Area Guard' : 'Guard' :
      task instanceof MoveTask ? 'Move' : task instanceof AttackTask ? 'Attack' : undefined;
    return !!mission && (this.game.rules.ini.getSection(mission)?.getBool('Recruitable', true) ?? true);
  }

  private isHouseProductionActive(owner: ScenarioPlayer): boolean {
    const houseId = this.getCanonicalHouseId(owner);
    return !!owner.aiTriggerDifficulty || (houseId !== undefined && this.productionHouses.has(houseId));
  }

  private updateHouseProductionActivation(): void {
    const threshold = this.game.rules?.ini?.getSection('IQ')?.getNumber?.('Production', 5) ?? 5;
    for (const owner of this.game.getAllPlayers?.() ?? []) {
      if (owner.aiFamily !== 'scenarioScript' || owner.aiTriggerDifficulty || owner.scenarioPlayerControl ||
        owner.defeated || owner.isNeutral) continue;
      const houseId = this.getCanonicalHouseId(owner);
      if (houseId === undefined ||
          (!this.autoBaseBuildingHouses.has(houseId) && (owner.scenarioIq ?? 0) < threshold)) continue;
      // The House Update auto-base/IQ branch opens both production and
      // Autocreate. It leaves the independent AITrigger selector untouched.
      if (!this.productionHouses.has(houseId)) this.productionBegins(houseId);
      this.autocreateHouses.add(houseId);
    }
  }

  private registerAiTriggerTeamOutcome(teamId: string, succeeded: boolean): void {
    const id = teamId.toUpperCase();
    for (const trigger of this.map.getScenarioAiTriggers?.() ?? []) {
      if (trigger.primaryTeamId.toUpperCase() === id) this.updateAiTriggerWeight(trigger, succeeded);
    }
  }

  private updateAiTriggerWeight(trigger: ScenarioAiTriggerType, succeeded: boolean): void {
    const record = this.aiTriggerRecords.get(trigger.id) ?? { weight: trigger.weightCurrent, attempts: 0, successes: 0 };
    const general = this.game.rules?.ini?.getSection('General');
    const trackRecord = record.successes - record.attempts / 2;
    const coefficient = general?.getNumber('AITriggerTrackRecordCoefficient', 1) ?? 1;
    const delta = succeeded
      ? general?.getNumber('AITriggerSuccessWeightDelta', 1) ?? 1
      : general?.getNumber('AITriggerFailureWeightDelta', -1) ?? -1;
    const next = record.weight + delta + (succeeded ? Math.max(0, trackRecord) : Math.min(0, trackRecord * coefficient));
    record.weight = Math.max(trigger.weightMinimum, Math.min(trigger.weightMaximum, Number.isNaN(next) ? trigger.weightMinimum : next));
    record.attempts++;
    if (succeeded) record.successes++;
    this.aiTriggerRecords.set(trigger.id, record);
  }

  private getAiTeamDelayTicks(difficulty: CampaignDifficulty, usesMultiplayerRules = false): number {
    const row = this.getAiTeamDifficultyRow(difficulty, usesMultiplayerRules);
    return Math.max(1, this.readAiTeamDifficultyNumber('TeamDelays', difficulty, [2000, 2500, 3500][row], usesMultiplayerRules));
  }

  private getAiTeamDifficultyRow(difficulty: CampaignDifficulty, usesMultiplayerRules: boolean): number {
    // HouseClass indexes these vectors hardest-first. Campaign startup sets
    // the computer's House difficulty to the complement of the player's row.
    const playerRow = { hard: 0, medium: 1, easy: 2 }[difficulty];
    return usesMultiplayerRules ? playerRow : 2 - playerRow;
  }

  private readAiTeamDifficultyNumber(key: string, difficulty: CampaignDifficulty, fallback: number, usesMultiplayerRules: boolean): number {
    const values = this.game.rules?.ini?.getSection('General')?.getNumberArray(key, /,\s*/, []);
    return Math.trunc(values?.[this.getAiTeamDifficultyRow(difficulty, usesMultiplayerRules)] ?? fallback);
  }

  private getTotalAiTeamCap(difficulty: CampaignDifficulty, usesMultiplayerRules = false): number {
    return Math.max(0, this.readAiTeamDifficultyNumber('TotalAITeamCap', difficulty, 30, usesMultiplayerRules));
  }

  private getAiTriggerTeamCounts(owner: ScenarioPlayer): { total: number; defense: number } {
    const active = [...this.instances.values()].filter((team) => team.owner === owner);
    const pending = this.recruitmentRequests.filter((team) => team.owner === owner && team.mode === 'create-on-availability');
    return { total: active.length + pending.length,
      defense: [...active, ...pending].filter((team) => team.definition.isBaseDefense).length };
  }

  private removeOldestAiDefenseTeam(owner: ScenarioPlayer): boolean {
    const active = [...this.instances.values()].find((team) => team.owner === owner && team.definition.isBaseDefense);
    const waitingIndex = this.recruitmentRequests.findIndex((team) => team.owner === owner &&
      team.mode === 'create-on-availability' && team.definition.isBaseDefense);
    const waiting = this.recruitmentRequests[waitingIndex];
    if (active && (!waiting || active.createdTick <= waiting.createdTick)) {
      this.releaseInstance(active.id);
      return true;
    }
    if (!waiting) return false;
    this.removePendingAiTriggerTeam(waitingIndex);
    return true;
  }

  private removePendingAiTriggerTeam(index: number): void {
    const [request] = this.recruitmentRequests.splice(index, 1);
    for (const unit of request.pendingUnits) this.assignedUnits.delete(unit);
    this.registerAiTriggerTeamOutcome(request.definition.id, false);
  }

  private getReservedAiTeamCount(owner: ScenarioPlayer): number {
    const active = [...this.instances.values()].filter((instance) =>
      instance.owner === owner && instance.aiAutomated).length;
    const pending = this.recruitmentRequests.filter((request) =>
      request.owner === owner && request.mode === 'create-on-availability' && request.aiAutomated).length;
    return active + pending;
  }

  private hasAiTeamCapacity(owner: ScenarioPlayer, difficulty: CampaignDifficulty): boolean {
    return this.getReservedAiTeamCount(owner) < this.getTotalAiTeamCap(difficulty);
  }

  private requiresCompleteFormation(definition: ScenarioTeamType, owner?: ScenarioPlayer): boolean {
    if (definition.full || (owner?.aiTriggerDifficulty && definition.reinforce)) return true;
    const script = this.map.getScenarioScript?.(definition.scriptId);
    return !!script?.actions.some(
      (action) => action.type === ScenarioScriptActionType.LoadOntoTransport ||
        action.type === ScenarioScriptActionType.WaitUntilFullyLoaded,
    );
  }

  private startInstance(
    definition: ScenarioTeamType,
    units: ScenarioUnit[],
    aiTriggerId?: string,
    ownerOverride?: ScenarioPlayer,
    aiAutomated = aiTriggerId !== undefined,
  ): boolean {
    if (!units.length) {
      for (const unit of units) this.assignedUnits.delete(unit);
      return false;
    }
    for (const unit of units) {
      if (!this.initialHoldUnits.has(unit)) continue;
      unit.unitOrderTrait.cancelAllTasks();
      this.initialHoldUnits.delete(unit);
    }
    // Creating a TeamClass replaces the map mission. A preplaced Mission=Guard
    // hold-position marker must not leak into the recruited TeamClass: SOV09's
    // FirstDamagedAny team recruits six SEALs into Attack 4 > Attack 1, which
    // must remain free to pursue. A later Move line will undeploy explicitly;
    // remove the stale Guard timer immediately so it cannot deploy midway
    // through another mission.
    for (const unit of units) {
      this.cancelVehicleFactoryPost(unit);
      this.clearScenarioGuardHoldPosition(unit);
      this.pendingAiGuardAutoDeployments.delete(unit);
    }
    const instance = this.createInstance(definition, ownerOverride ?? units[0].owner, units, aiTriggerId, aiAutomated);
    this.runScript(instance);
    return true;
  }

  private createInstance(
    definition: ScenarioTeamType,
    owner: ScenarioPlayer,
    units: readonly ScenarioUnit[],
    aiTriggerId?: string,
    aiAutomated = aiTriggerId !== undefined,
  ): ScenarioTeamInstance {
    const instance: ScenarioTeamInstance = {
      id: this.nextInstanceId++,
      definition,
      owner,
      units: new Set(units),
      stopped: false,
      scriptUnits: new Set(units.filter((unit) => unit.isSpawned && !unit.isDestroyed)),
      aiTriggerId,
      aiAutomated,
      aiSucceeded: false,
      createdTick: this.game.currentTick,
    };
    for (const unit of units) this.registerMember(instance, unit);
    if (instance.owner?.aiTriggerDifficulty && definition.reinforce) {
      const taskForce = this.map.getScenarioTaskForce(definition.taskForceId);
      instance.nativeTaskForceSize = taskForce?.entries.reduce((total, entry) => (total + entry.count) | 0, 0);
      instance.nativeRosterSize = units.length;
    }
    this.instances.set(instance.id, instance);
    const ids = this.instancesByDefinition.get(definition.id) ?? new Set<number>();
    ids.add(instance.id);
    this.instancesByDefinition.set(definition.id, ids);
    this.registerTeamTag(instance);
    return instance;
  }

  private releaseInstance(id: number, preserveActiveMove = false): void {
    const instance = this.instances.get(id);
    if (!instance) return;
    instance.stopped = true;
    this.unregisterTeamTag(instance);
    this.unloadingInstances.delete(id);
    for (const unit of instance.units) {
      if (!unit.isDestroyed) {
        // DestroyTeam clears the old team's suspended mission, but the native
        // idle transition still honors an active Move destination. Drop the
        // team's queued script while the locomotor finishes that movement.
        const task = preserveActiveMove ? unit.unitOrderTrait.getCurrentTask() : undefined;
        const activeMove = task instanceof MoveTask && task.constructor === MoveTask && task.isRunning() ? task : undefined;
        unit.unitOrderTrait.cancelAllTasks(activeMove);
      }
      if (this.pendingTeamRemoval.get(unit) === id) this.pendingTeamRemoval.delete(unit);
      this.assignedUnits.delete(unit);
      this.memberInstanceByUnit.delete(unit);
      this.scriptProgress.delete(unit.id);
      this.pendingScriptSteps.delete(unit);
      this.guardAreaWaits.delete(unit);
      this.waypointEngineerTargets.delete(unit);
      this.pendingAircraftAttacks.delete(unit);
    }
    this.instances.delete(id);
    this.quarryMissions.delete(id);
    this.cancelRecruitmentRequestsForInstance(id);
    const ids = this.instancesByDefinition.get(instance.definition.id);
    ids?.delete(id);
    if (!ids?.size) this.instancesByDefinition.delete(instance.definition.id);
    this.registerAiTriggerTeamOutcome(instance.definition.id, instance.aiSucceeded);
  }

  private getTeamUnits(teamId: string): ScenarioUnit[] {
    return [...(this.instancesByDefinition.get(teamId) ?? [])]
      .flatMap((id) => [...(this.instances.get(id)?.units ?? [])])
      .filter((unit) => unit.isSpawned && !unit.isDestroyed);
  }

  private getTeam(teamId: string): ScenarioTeamType | undefined {
    return this.map.getScenarioTeam(teamId);
  }

  private resolveTeamHouse(definition: ScenarioTeamType): ScenarioPlayer | undefined {
    const name = definition.houseName?.toUpperCase();
    if (!name) return;
    const players = this.game.getAllPlayers();
    const owner = players.find(player => player.scenarioHouseName?.toUpperCase() === name || player.country?.name.toUpperCase() === name) ??
      players.find(player => player.scenarioAliases.some(alias => alias.toUpperCase() === name));
    if (owner || /^<PLAYER @ [A-H]>$/.test(name) || this.warnedInvalidTeamHouses.has(definition.id)) return owner;

    // A real country or map House can have no player instance in this match.
    // Keep that case distinct from a malformed map reference.
    const lists = [this.game.rules.ini?.getSection('Countries'), this.map.mapFile?.getSection('Houses')];
    if (lists.some(list => [...list?.entries.values() ?? []].some(value => typeof value === 'string' && value.toUpperCase() === name))) return;
    this.warnedInvalidTeamHouses.add(definition.id);
    console.warn(`Scenario TeamType "${definition.id}" references unknown House "${definition.houseName}"`);
  }

  /**
   * A ParentCountry is kept in scenarioAliases for legacy maps, but it must
   * never steal an explicit House/Country name from the real instance.  ALL10
   * has several BadGuy houses parented to Russians and a distinct Russians
   * house; Action 30 therefore has to resolve the exact house before aliases.
   */
  private findPlayerByName(name: string): ScenarioPlayer | undefined {
    const players = this.game.getAllPlayers();
    return players.find((candidate) =>
      candidate.scenarioHouseName === name || candidate.country?.name === name) ??
      players.find((candidate) => candidate.scenarioAliases.includes(name));
  }

  private tryAbsorbScriptCommandHouse(list: Set<number>, houseId: number): boolean {
    const owner = this.findPlayerByHouseId(houseId);
    if (!owner) {
      throw new Error(`Scenario script command references unknown house id ${houseId}`);
    }
    if (owner.aiFamily === 'engineVision' && owner.scenarioHouseId !== undefined && owner.scenarioHouseId >= 4475) return false;
    if (!canAbsorbScriptCommandHouse(requireHouseAiFamily(owner))) return false;
    list.add(houseId);
    return true;
  }

  private findPlayerByHouseId(houseId: number): ScenarioPlayer | undefined {
    const players = this.game.getAllPlayers();
    // Trigger House parameters are CountryType indices. Campaign maps append
    // their custom [Countries] after the stock 0..12 entries, while [Houses]
    // is a separate instance list. Prefer the CountryType id so (for example)
    // ALL10's BadGuy3 id 17 cannot be stolen by Civilian House, whose
    // independently assigned scenarioHouseId also happens to be 17.
    return players.find((candidate) => candidate.country?.id === houseId) ??
      players.find((candidate) => candidate.scenarioHouseId === houseId);
  }

  private getCanonicalHouseId(player: ScenarioPlayer | undefined): number | undefined {
    if (player?.scenarioHouseId !== undefined && player.scenarioHouseId >= 4475) return player.scenarioHouseId;
    const id = player?.country?.id ?? player?.scenarioHouseId;
    return typeof id === 'number' ? id : undefined;
  }

  private resolveScenarioHouseId(house: number | string): number | undefined {
    const player = typeof house === 'number' ? this.findPlayerByHouseId(house) : this.findPlayerByName(house);
    return this.getCanonicalHouseId(player);
  }

  private recruitUnits(
    definition: ScenarioTeamType,
    owner: ScenarioPlayer,
    targets: Iterable<object>,
    requestedCounts?: ReadonlyMap<string, number>,
    aiTriggerId?: string,
    unloading = false,
    currentMembers: readonly ScenarioUnit[] = [],
  ): ScenarioUnit[] {
    const taskForce = this.map.getScenarioTaskForce(definition.taskForceId);
    if (!taskForce) throw new Error(`Scenario task force "${definition.taskForceId}" was not found`);
    const targetUnits = [...targets].filter(this.isScenarioUnit).filter((unit) => unit.owner === owner);
    const ownedUnits = owner.getOwnedObjects(true).filter(this.isScenarioUnit);
    const candidateSnapshots = [...new Set([
      ...targetUnits,
      ...ownedUnits,
    ])].flatMap((unit) => {
      // A spawned object can temporarily remain in its House collection after
      // leaving the map (transport limbo, destruction, or an owner transfer).
      // Capture its position once for this recruitment pass. Re-reading the
      // live tile from Array.sort used to race those transitions and ALL01
      // could dereference an undefined tile while creating a TeamType.
      const tile = unit.tile;
      if (!unit.isSpawned || unit.isDestroyed || !tile) return [];
      if (unit.owner !== owner || currentMembers.includes(unit)) return [];
      if (targetUnits.includes(unit) && !this.assignedUnits.has(unit)) return [{ unit, tile }];
      if (!this.isRecruitmentCandidate(definition, unit, aiTriggerId, unloading)) return [];
      return [{ unit, tile }];
    });
    const assemblyTile = definition.waypoint === undefined
      ? undefined
      : this.map.getTileAtWaypoint(definition.waypoint);
    const currentTile = this.findTeamCenter(currentMembers, definition.guardSlower)?.zone;
    const origin = assemblyTile && (assemblyTile.rx || assemblyTile.ry) ? assemblyTile : currentTile;
    const group = this.getTeamGroup(definition);
    if (owner.aiTriggerDifficulty || assemblyTile) {
      // TeamType recruitment is local to its assembly waypoint. Selecting by
      // Player insertion order can steal a same-type unit from the other side
      // of the map; ALL02 then takes two opening engineers instead of two from
      // the six-engineer drop at waypoint F. Explicit Tag/action targets still
      // outrank ordinary owned candidates, then proximity breaks the tie.
      candidateSnapshots.sort((left, right) => {
        const targetPriority = Number(!targetUnits.includes(left.unit)) - Number(!targetUnits.includes(right.unit));
        if (targetPriority) return targetPriority;
        const rank = ({ unit, tile }: typeof left): number => {
          const position = unit.position?.worldPosition;
          const x = (position?.x ?? tile.rx * 256 + 128) - (origin ? origin.rx * 256 + 128 : 0);
          const y = (position?.z ?? tile.ry * 256 + 128) - (origin ? origin.ry * 256 + 128 : 0);
          const penalty = this.getUnitGroup(unit) === group ? 0 : 0x3200;
          return (Math.imul(x, x) + Math.imul(y, y) + penalty) | 0;
        };
        return rank(left) - rank(right) || left.unit.id - right.unit.id;
      });
    }
    const candidates = candidateSnapshots.map(({ unit }) => unit);
    const recruited: ScenarioUnit[] = [];

    const countsByName = new Map<string, number>();
    for (const entry of taskForce.entries) {
      countsByName.set(entry.objectName, (countsByName.get(entry.objectName) ?? 0) + entry.count);
    }
    for (const [objectName, taskForceCount] of countsByName) {
      // Once a pending TeamClass has filled one member type, that name is
      // removed from remainingByName. Treat an absent key as zero for this
      // incremental pass; falling back to the full TaskForce count recruited
      // another GI every tick while ALL03 was only waiting for its IFV.
      const requestedCount = Math.min(
        taskForceCount,
        requestedCounts ? (requestedCounts.get(objectName) ?? 0) : taskForceCount,
      );
      for (let count = 0; count < requestedCount; count++) {
        const unit = candidates.find(
          (candidate) =>
            candidate.name === objectName && candidate.isSpawned && !candidate.isDestroyed &&
            !recruited.includes(candidate),
        );
        if (!unit) break;
        recruited.push(unit);
      }
    }
    return recruited;
  }

  private isRecruitmentCandidate(
    definition: ScenarioTeamType,
    unit: ScenarioUnit,
    aiTriggerId?: string,
    unloading = false,
  ): boolean {
    const group = this.getTeamGroup(definition);
    if (group !== -2 && this.getUnitGroup(unit) !== group && !definition.recruiter) return false;
    return this.canAddTeamMember(definition, unit, aiTriggerId, unloading);
  }

  private canAddTeamMember(
    definition: ScenarioTeamType,
    unit: ScenarioUnit,
    aiTriggerId?: string,
    unloading = false,
  ): boolean {
    const metadata = this.initialUnitMetadata.get(unit);
    // TeamClass::Can_Add uses the map's Recruitable byte for manual teams,
    // and the mutable AIRecruitable byte for Autocreate teams. The campaign
    // scheduler also admits AITrigger-owned requests through that byte.
    const auto = definition.autocreate || (!unit.owner.aiTriggerDifficulty && aiTriggerId !== undefined);
    const autoRecruitable = this.teamRecruitability.get(unit) ?? metadata?.aiRecruitable;
    if (auto ? autoRecruitable === false && !unloading && !unit.isAircraft?.() : metadata?.recruitable === false) return false;
    if (this.assignedUnits.has(unit)) {
      const assigned = this.memberInstanceByUnit.get(unit) ??
        this.findPendingTeamForUnit(unit);
      // TeamClass::Can_Add @ 0x006EA7D1 compares signed TeamType priorities.
      if (!assigned || ((assigned.definition.priority ?? 5) | 0) >= ((definition.priority ?? 5) | 0)) return false;
    }
    if (unit.healthTrait?.health === 0 || this.buildingEntrySeeks.has(unit) || unit.drainPowerTrait?.victim ||
        unit.locomotorLiftTrait?.isLifted() || (unit.dockableTrait?.dock && !unit.airportBoundTrait)) return false;
    const current = unit.unitOrderTrait.getCurrentTask?.() as { isCancelling?(): boolean } | undefined;
    const task = current?.isCancelling?.() ? undefined : current;
    const mission = this.huntingUnits.has(unit) ? 'Hunt' : task instanceof AttackTask ? 'Attack' :
      task instanceof CaptureBuildingTask ? 'Capture' :
      task instanceof MoveTask || task instanceof AttackMoveTask ? 'Move' :
      task instanceof EnterTransportTask || task instanceof EnterRecyclerTask || task instanceof GarrisonBuildingTask
        ? 'Enter' : this.initialHoldUnits.has(unit) && metadata?.mission === 'sleep' ? 'Sleep' :
        this.initialHoldUnits.has(unit) && metadata?.mission === 'harmless' ? 'Harmless' :
        unit.guardArea && !unit.guardArea.holdGround ? 'Area Guard' : 'Guard';
    if (!(this.game.rules?.ini?.getSection?.(mission)?.getBool?.('Recruitable', true) ??
      !['Capture', 'Enter', 'Harmless', 'Hunt', 'Sleep'].includes(mission))) return false;
    if (unit.isAircraft?.() && unit.primaryWeapon && unit.ammoTrait?.ammo === 0) return false;
    return true;
  }

  private getTeamGroup(definition: ScenarioTeamType): number {
    const group = definition.group ?? -1;
    return group === -1 ? this.map.getScenarioTaskForce?.(definition.taskForceId)?.group ?? -1 : group;
  }

  private getUnitGroup(unit: ScenarioUnit): number {
    return this.teamGroupByUnit.get(unit) ?? this.initialUnitMetadata.get(unit)?.group ?? -1;
  }

  private findPendingTeamForUnit(unit: ScenarioUnit): ScenarioRecruitmentRequest | undefined {
    return this.recruitmentRequests.find((request) => request.pendingUnits.includes(unit));
  }

  private reserveRecruitedUnits(definition: ScenarioTeamType, units: readonly ScenarioUnit[]): void {
    for (const unit of units) {
      const instance = this.memberInstanceByUnit.get(unit);
      if (instance) {
        this.detachTeamMember(instance, unit);
        unit.unitOrderTrait.cancelAllTasks();
        unit.resetGuardModeToIdle();
        if (!instance.units.size && !instance.formingFromChangeTeam) this.releaseInstance(instance.id);
      } else if (this.assignedUnits.has(unit)) {
        const previous = this.findPendingTeamForUnit(unit);
        if (previous) {
          previous.pendingUnits.splice(previous.pendingUnits.indexOf(unit), 1);
          previous.remainingByName.set(unit.name, (previous.remainingByName.get(unit.name) ?? 0) + 1);
        }
      }
      // Recruit clears the chosen Foot's attack target before Add_Member
      // (0x006EADD8). A running attack must release its task so the team's
      // first script line can take control, including automatic coil charging.
      const attack = unit.unitOrderTrait.getCurrentTask?.();
      if (attack instanceof AttackTask) attack.cancel();
      unit.attackTrait?.cancelOpportunityFire?.();
      this.assignedUnits.add(unit);
      this.teamGroupByUnit.set(unit, this.getTeamGroup(definition));
      this.teamRecruitability.set(unit, definition.areTeamMembersRecruitable !== false);
    }
  }

  private registerMember(instance: ScenarioTeamInstance, unit: ScenarioUnit): void {
    this.assignedUnits.add(unit);
    this.memberInstanceByUnit.set(unit, instance);
    this.teamGroupByUnit.set(unit, this.getTeamGroup(instance.definition));
    this.teamRecruitability.set(unit, instance.definition.areTeamMembersRecruitable !== false);
  }

  private getActiveTeamCount(definition: ScenarioTeamType, owner: ScenarioPlayer): number {
    return [...(this.instancesByDefinition.get(definition.id) ?? [])].filter(
      (id) => this.instances.get(id)?.owner === owner,
    ).length;
  }

  private getReservedTeamCount(definition: ScenarioTeamType, owner: ScenarioPlayer): number {
    return this.getActiveTeamCount(definition, owner) + this.recruitmentRequests.filter(
      (request) => request.mode === 'create-on-availability' &&
        request.definition.id === definition.id && request.owner === owner,
    ).length;
  }

  private hasDeferredCreateCapacity(definition: ScenarioTeamType, owner: ScenarioPlayer, aiTriggerId?: string): boolean {
    const activeCount = this.getActiveTeamCount(definition, owner);
    const pendingCount = this.recruitmentRequests.filter(
      (request) => request.mode === 'create-on-availability' &&
        request.definition.id === definition.id && request.owner === owner,
    ).length;
    // Explicit CreateTeam actions are allowed to form several immediately
    // available TeamClasses (ALL01's four dreadnought attack groups), but an
    // unavailable request occupies one of TeamType.Max's pending slots. This
    // preserves ALL05's three pre-spawn spy handoffs while a repeating Max=1
    // trigger cannot leave a ghost request behind an already active patrol.
    if (aiTriggerId !== undefined) return definition.max < 0 || activeCount + pendingCount < definition.max;
    return activeCount + pendingCount < Math.max(1, definition.max || 1);
  }

  private addRecruitmentRequest(
    definition: ScenarioTeamType,
    owner: ScenarioPlayer,
    recruited: readonly ScenarioUnit[],
    aiTriggerId?: string,
    mode: ScenarioRecruitmentRequest['mode'] = 'augment-recruiter',
    instanceId?: number,
    aiAutomated = aiTriggerId !== undefined,
  ): void {
    const taskForce = this.map.getScenarioTaskForce(definition.taskForceId);
    if (!taskForce) return;
    const remainingByName = this.getMissingTaskForceCounts(definition, recruited);
    if (remainingByName.size) this.recruitmentRequests.push({
      definition,
      owner,
      remainingByName,
      aiTriggerId,
      aiAutomated,
      instanceId,
      mode,
      pendingUnits: mode === 'create-on-availability' ? [...recruited] : [],
      createdTick: this.game.currentTick,
    });
  }

  private getMissingTaskForceCounts(
    definition: ScenarioTeamType,
    recruited: readonly ScenarioUnit[],
  ): Map<string, number> {
    const taskForce = this.map.getScenarioTaskForce?.(definition.taskForceId);
    const remainingByName = new Map<string, number>();
    if (!taskForce) return remainingByName;
    for (const entry of taskForce.entries) {
      remainingByName.set(entry.objectName, (remainingByName.get(entry.objectName) ?? 0) + entry.count);
    }
    for (const unit of recruited) {
      const remaining = remainingByName.get(unit.name) ?? 0;
      if (remaining > 0) remainingByName.set(unit.name, remaining - 1);
    }
    for (const [name, remaining] of remainingByName) if (remaining <= 0) remainingByName.delete(name);
    return remainingByName;
  }

  private runRecruitmentRequests(): void {
    // TeamClasses are fulfilled in creation order.  Processing this array in
    // reverse made a steady stream of new AI-trigger requests starve every
    // older attack team indefinitely.
    const remove = (request: ScenarioRecruitmentRequest) => {
      const index = this.recruitmentRequests.indexOf(request);
      if (index >= 0) this.recruitmentRequests.splice(index, 1);
    };
    for (const request of [...this.recruitmentRequests]) {
      const index = this.recruitmentRequests.indexOf(request);
      if (index < 0) continue;
      const instance = request.instanceId === undefined ? undefined : this.instances.get(request.instanceId);
      if (instance?.defenseSuspendedUntil !== undefined) continue;
      if (instance?.formingFromChangeTeam) {
        for (const member of instance.units) {
          if (member.isDestroyed || member.owner !== request.owner) this.detachTeamMember(instance, member);
        }
        if (!instance.units.size && request.owner.aiTriggerDifficulty && this.game.currentTick - request.createdTick >
          (this.game.rules.ini.getSection('General')?.getNumber('DissolveUnfilledTeamDelay', 5000) ?? 5000)) {
          this.releaseInstance(instance.id);
          continue;
        }
        request.remainingByName = this.getMissingTaskForceCounts(request.definition, [...instance.units]);
      }
      if (request.mode === 'create-on-availability') {
        // Native Remove_Member gives a vacated TaskForce slot back to a
        // forming team. Limbo alone does not remove a living member.
        const retained = request.pendingUnits.filter((unit) => !unit.isDestroyed && unit.owner === request.owner);
        if (retained.length !== request.pendingUnits.length) {
          for (const unit of request.pendingUnits) {
            if (!retained.includes(unit)) this.assignedUnits.delete(unit);
          }
          request.pendingUnits = retained;
          request.remainingByName = this.getMissingTaskForceCounts(request.definition, retained);
        }
      }
      if (request.owner.aiTriggerDifficulty && request.mode === 'create-on-availability' &&
        !request.pendingUnits.some((unit) => !unit.isDestroyed) && this.game.currentTick - request.createdTick >
        (this.game.rules?.ini?.getSection('General')?.getNumber('DissolveUnfilledTeamDelay', 5000) ?? 5000)) {
        this.removePendingAiTriggerTeam(index);
        continue;
      }
      if (request.mode === 'augment-recruiter' && !this.isRecruitmentInstanceActive(request)) {
        remove(request);
        continue;
      }
      const currentMembers = request.mode === 'create-on-availability' ? request.pendingUnits : [...(instance?.units ?? [])];
      const units = this.recruitUnits(
        request.definition,
        request.owner,
        [],
        request.remainingByName,
        request.aiTriggerId,
        this.isRecruitmentInstanceUnloading(request.instanceId),
        currentMembers,
      );
      if (!units.length) continue;
      this.reserveRecruitedUnits(request.definition, units);
      for (const unit of units) {
        const remaining = request.remainingByName.get(unit.name) ?? 0;
        if (remaining <= 1) request.remainingByName.delete(unit.name);
        else request.remainingByName.set(unit.name, remaining - 1);
      }
      if (request.mode === 'augment-recruiter') {
        this.attachRecruiterUnits(request, units);
        if (!request.remainingByName.size) {
          remove(request);
          if (instance?.formingFromChangeTeam) this.activateChangedTeam(instance);
        }
        continue;
      }

      request.pendingUnits.push(...units);
      if (request.definition.recruiter && !this.requiresCompleteFormation(request.definition, request.owner)) {
        // A Full=no Recruiter that was requested before any member existed is
        // a dormant TeamClass, not a requirement to finish the entire
        // TaskForce before its first order. Start it as soon as the first
        // produced member arrives, then bind the still-missing members to that
        // exact instance. This is what lets ALL10's first conscripts leave the
        // rebuilt barracks while the rest of the wave is still being trained.
        const instanceId = this.nextInstanceId;
        if (!this.startInstance(
          request.definition,
          request.pendingUnits,
          request.aiTriggerId,
          request.owner,
          request.aiAutomated,
        )) continue;
        request.pendingUnits = [];
        if (!request.remainingByName.size) {
          remove(request);
        } else {
          request.mode = 'augment-recruiter';
          request.instanceId = instanceId;
        }
        continue;
      }
      // CreateTeam owns a pending TeamClass while it assembles. Do not run the
      // ScriptType on a partial TaskForce: transport scripts in particular
      // require the carrier and its payload to begin on the same line.
      if (request.remainingByName.size) continue;
      if (this.startInstance(
        request.definition,
        request.pendingUnits,
        request.aiTriggerId,
        request.owner,
        request.aiAutomated,
      )) {
        remove(request);
      }
    }
  }

  private isRecruitmentInstanceUnloading(instanceId: number | undefined): boolean {
    const instance = instanceId === undefined ? undefined : this.instances.get(instanceId);
    return !!instance && [...instance.scriptUnits].some((unit) =>
      this.scriptProgress.get(unit.id)?.actionType === ScenarioScriptActionType.Unload);
  }

  private isRecruitmentInstanceActive(request: ScenarioRecruitmentRequest): boolean {
    if (request.instanceId === undefined) return false;
    const instance = this.instances.get(request.instanceId);
    return !!instance && !instance.stopped && instance.owner === request.owner &&
      instance.definition.id === request.definition.id;
  }

  getScenarioTeamCombatFlags(value: object): { aggressive: boolean; suicide: boolean; baseDefense: boolean } | undefined {
    if (!this.assignedUnits.has(value) || !this.isScenarioUnit(value)) return;
    const unit = value as ScenarioUnit;
    const instance = this.memberInstanceByUnit.get(unit);
    const team = instance ?? this.findPendingTeamForUnit(unit);
    if (!team || team.owner !== unit.owner || instance?.stopped) return;
    return {
      aggressive: !!team.definition.aggressive && !unit.owner.scenarioPlayerControl &&
        (unit.owner.isAi || !!unit.owner.aiTriggerDifficulty),
      suicide: !!team.definition.suicide,
      baseDefense: !!team.definition.isBaseDefense,
    };
  }

  /** gamemd.exe TeamClass::Took_Damage (0x006EB380). */
  private reportTeamDamage(target: ScenarioTarget | undefined, source: ScenarioTarget | undefined): void {
    if (!source || !target || target.isDestroyed || !this.isScenarioUnit(target)) return;
    const instance = this.memberInstanceByUnit.get(target);
    // Forming requests compute their zone afresh and initiate their roster
    // on formation. Live TeamClasses keep the cursor and mission target.
    if (!instance || instance.stopped || instance.owner !== target.owner || instance.definition.suicide) return;
    if (instance.nativeRetreat) return;
    const head = [...instance.units].at(-1);
    const focus = this.quarryMissions.get(instance.id)?.missionTarget ?? instance.missionTarget;
    const isFocus = source === focus || [...instance.units].some((unit) => {
      const task = unit.unitOrderTrait.getCurrentTask();
      return task instanceof AttackTask && task.target.obj === source;
    });
    if (!instance.definition.annoyance || instance.units.has(source as ScenarioUnit) || isFocus ||
        !head || head.isAircraft?.() || !head.primaryWeapon) return;
    instance.nativeDamageRegroup ??= { paused: new Map() };
  }

  /** The collective center is the weighted mean, or the closest member when the cell is inaccessible. */
  private findTeamCenter(
    members: readonly ScenarioUnit[], guardSlower?: boolean, focus?: { x: number; z: number },
  ): { zone: ScenarioTile } | undefined {
    const live = members.filter((unit) => unit.isSpawned && !unit.isDestroyed && unit.tile);
    if (!live.length) return;
    let x = 0, y = 0, count = 0;
    let closest: ScenarioUnit | undefined, closestSquared = 0;
    for (const member of live.slice().reverse()) {
      const rules = member.rules;
      const weight = guardSlower && (rules.techLevel === -1 || !!rules.deploysInto ||
        Math.trunc(Math.min(100, Math.max(0, rules.speed)) * 256 / 100) <= 13) ? 2 : 1;
      const point = member.position?.worldPosition;
      const px = Math.trunc(point?.x ?? member.tile.rx * 256 + 128);
      const py = Math.trunc(point?.z ?? member.tile.ry * 256 + 128);
      x = (x + weight * px) | 0;
      y = (y + weight * py) | 0;
      count += weight;
      if (rules?.naval && member.transportTrait) continue;
      const squared = focus ? (Math.imul(px - focus.x, px - focus.x) + Math.imul(py - focus.z, py - focus.z)) | 0 : 0;
      if (closestSquared && squared >= closestSquared) continue;
      closest = member;
      closestSquared = squared;
    }
    closest ??= live.at(-1)!;
    const rx = Math.trunc(x / count / 256);
    const ry = Math.trunc(y / count / 256);
    const tile = this.game.map?.tiles?.getByMapCoords?.(rx, ry);
    const terrain = this.game.map?.terrain;
    const bridge = tile && this.game.map?.tileOccupation?.getBridgeOnTile?.(tile);
    const zone = tile && (closest.isAircraft?.() || !terrain?.getPassableSpeed || terrain.getPassableSpeed(
      tile, closest.rules.speedType, closest.isInfantry?.() ?? false, !!bridge, live,
    ) > 0) ? tile : closest.tile;
    return { zone };
  }

  /** gamemd.exe TeamClass::Regroup (0x006EB870). Rejoin the zone while holding the current ScriptType cursor. */
  private runNativeDamageRegroups(): void {
    for (const instance of this.instances.values()) {
      const regroup = instance.nativeDamageRegroup;
      if (!regroup) continue;
      const members = [...instance.units].filter((unit) => unit.owner === instance.owner &&
        unit.isSpawned && !unit.isDestroyed);
      const target = this.quarryMissions.get(instance.id)?.missionTarget ?? instance.missionTarget;
      const zone = this.findTeamCenter(members, instance.definition.guardSlower, target?.position?.worldPosition)?.zone;
      const head = members.at(-1);
      const action = head && this.scriptProgress.get(head.id)?.actionType;
      const relaxed = action === ScenarioScriptActionType.GatherAtEnemy || action === ScenarioScriptActionType.GatherAtBase;
      const stray = this.game.rules.ini.getSection('General')?.getNumber(relaxed ? 'RelaxedStray' : 'Stray', relaxed ? 3 : 2) ??
        (relaxed ? 3 : 2);
      let sentToZone = false;
      for (const member of members) {
        const areaGuard = member.guardMode && member.guardArea && !member.guardArea.holdGround;
        if (areaGuard && member.attackTrait?.currentTarget) continue;
        const position = member.position.worldPosition;
        const far = !!zone && nativeTeamDistance(
          [position.x, position.z, position.y ?? 0],
          [zone.rx * 256 + 128, zone.ry * 256 + 128, Coords.tileHeightToWorld(zone.z)],
        ) > stray * 256;
        const task = member.unitOrderTrait.getCurrentTask();
        if (far ? task instanceof MoveTask : areaGuard) continue;
        const progress = this.scriptProgress.get(member.id);
        const script = progress && this.map.getScenarioScript(progress.scriptId);
        const step = this.pendingScriptSteps.get(member) ?? (script && progress && { script, index: progress.actionIndex });
        if (step && !regroup.paused.has(member)) regroup.paused.set(member, step);
        member.unitOrderTrait.cancelAllTasks();
        this.scriptTargets.delete(member.id);
        if (far && zone) {
          sentToZone = true;
          member.resetGuardModeToIdle();
          this.prepareAiAutoDeployedUnitForMove(member);
          member.unitOrderTrait.addTask(new MoveTask(this.game, zone, false, { closeEnoughTiles: stray }));
        } else {
          member.guardMode = true;
        }
      }
      if (sentToZone) continue;
      instance.nativeDamageRegroup = undefined;
      for (const [member, step] of regroup.paused) {
        if (!this.guardAreaWaits.has(member) && !this.pendingAircraftAttacks.has(member)) {
          this.queueScriptStep(instance, member, step.script, step.index);
        }
      }
    }
  }

  private attachRecruiterUnits(request: ScenarioRecruitmentRequest, units: ScenarioUnit[]): void {
    const active = request.instanceId === undefined ? undefined : this.instances.get(request.instanceId);
    if (!active || active.stopped || active.owner !== request.owner ||
      active.definition.id !== request.definition.id) {
      for (const unit of units) this.assignedUnits.delete(unit);
      return;
    }
    const script = active.scriptAttachment?.script ?? this.map.getScenarioScript(request.definition.scriptId);
    if (!script) throw new Error(`Scenario script "${request.definition.scriptId}" was not found`);
    // Add_Member (0x006EA562) changes the roster without touching the shared
    // ScriptClass cursor. Resolve that line before adding a new team leader,
    // including Recruiter=yes teams that fill vacancies with Reinforce=no.
    const native = !!active.owner?.aiTriggerDifficulty;
    const movement = native ? [...(this.teamWideScriptStates.get(active)?.values() ?? [])].find(state => state.script === script) : undefined;
    const quarry = native ? this.quarryMissions.get(active.id) : undefined;
    const leader = native ? this.findNativeTeamLeader(active) : undefined;
    const progress = leader && this.scriptProgress.get(leader.id);
    const pending = leader && this.pendingScriptSteps.get(leader);
    let index = 0;
    if (movement) index = movement.nextIndex - 1;
    else if (quarry && quarry.script === script) index = quarry.actionIndex;
    else if (pending?.script === script) index = pending.index;
    else if (progress?.scriptId === script.id) index = progress.actionIndex;
    for (const unit of units) {
      active.units.add(unit);
      active.scriptUnits.add(unit);
      this.registerMember(active, unit);
      this.attachTeamTag(active, unit);
      if (!active.formingFromChangeTeam) this.cancelVehicleFactoryPost(unit);
      // Coordinate_Move already enrolls new ScriptType members on its next update.
      if (!active.nativeRetreat && !active.formingFromChangeTeam && !movement?.nativeMovement) {
        this.queueScriptStep(active, unit, script, index);
      }
    }
  }

  /** TeamClass::Recalc and its under-strength transition (0x006EA3E0/0x006EA0D0). */
  private runNativeTeamFormations(): void {
    if (!this.nativeThreat) return;
    for (const instance of this.instances.values()) {
      if (instance.defenseSuspendedUntil !== undefined) {
        if (this.game.currentTick < instance.defenseSuspendedUntil) continue;
        instance.defenseSuspendedUntil = undefined;
        if (!instance.units.size && !instance.formingFromChangeTeam) {
          this.releaseInstance(instance.id);
          continue;
        }
      }
      const desired = instance.nativeTaskForceSize;
      const owner = instance.owner;
      if (!desired || !owner || instance.formingFromChangeTeam) continue;
      for (const member of instance.units) {
        if (!member.isDestroyed && member.owner === owner) continue;
        this.detachTeamMember(instance, member);
        instance.nativeRetreat?.ordered.delete(member);
      }
      if (!instance.units.size) {
        this.releaseInstance(instance.id);
        continue;
      }
      if (instance.nativeRosterSize !== instance.units.size) {
        instance.nativeRosterSize = instance.units.size;
        const remaining = this.getMissingTaskForceCounts(instance.definition, [...instance.units]);
        const request = this.recruitmentRequests.find((candidate) => candidate.instanceId === instance.id);
        if (request) request.remainingByName = remaining;
        else this.addRecruitmentRequest(instance.definition, owner, [...instance.units],
          instance.aiTriggerId, 'augment-recruiter', instance.id, instance.aiAutomated);
        if (!instance.nativeRetreat && nativeTeamUnderStrength(instance.units.size, desired)) {
          this.beginNativeTeamRetreat(instance, owner);
        }
      }
      const retreat = instance.nativeRetreat;
      if (!retreat) continue;
      if (instance.units.size === desired) {
        instance.nativeRetreat = undefined;
        for (const member of instance.units) {
          member.unitOrderTrait.cancelAllTasks();
          if (member.isSpawned) instance.scriptUnits.add(member);
        }
        this.runScript(instance);
        continue;
      }
      const destination = retreat.destination;
      if (!destination) continue;
      const stray = this.game.rules.ini.getSection('General')?.getNumber('Stray', 2) ?? 2;
      for (const member of instance.units) {
        if (!member.isSpawned || retreat.ordered.has(member)) continue;
        if (instance.definition.aggressive && (member.unitOrderTrait.getCurrentTask() instanceof AttackTask ||
            member.attackTrait?.currentTarget)) continue;
        retreat.ordered.add(member);
        member.unitOrderTrait.cancelAllTasks();
        member.resetGuardModeToIdle();
        this.prepareAiAutoDeployedUnitForMove(member);
        member.unitOrderTrait.addTask(new MoveTask(this.game, destination, false, {
          closeEnoughTiles: member.isAircraft() && member.tileElevation > 0 ? 0 : stray,
        }));
      }
    }
  }

  private beginNativeTeamRetreat(instance: ScenarioTeamInstance, owner: ScenarioPlayer): void {
    instance.nativeDamageRegroup = undefined;
    const focus = this.quarryMissions.get(instance.id)?.missionTarget?.position.worldPosition;
    instance.nativeRetreat = { destination: this.findNativeRetreatDestination(instance, owner, focus), ordered: new Set() };
    this.quarryMissions.delete(instance.id);
    this.teamWideScriptStates.delete(instance);
    for (const member of instance.units) {
      this.scriptProgress.delete(member.id);
      this.guardAreaWaits.delete(member);
      this.waypointEngineerTargets.delete(member);
      this.pendingAircraftAttacks.delete(member);
      this.buildingEntrySeeks.delete(member);
      this.huntingUnits.delete(member);
      if (!instance.definition.aggressive) member.unitOrderTrait.cancelAllTasks();
    }
  }

  private findNativeRetreatDestination(
    instance: ScenarioTeamInstance, owner: ScenarioPlayer, focus?: { x: number; z: number },
  ): ScenarioTile | undefined {
    const map = this.game.map;
    const leader = this.findNativeTeamLeader(instance);
    if (!leader) return;
    let count = 0, x = 0, y = 0;
    let closest: ScenarioUnit | undefined;
    let closestSquare = 0;
    const members = [...instance.units].filter((unit) => unit.isSpawned && map.isWithinBounds(unit.tile));
    for (const member of members) {
      const position = member.position.worldPosition;
      const slow = instance.definition.guardSlower && (member.rules.techLevel === -1 ||
        !!member.rules.deploysInto || Math.trunc(Math.min(100, Math.max(0, member.rules.speed)) * 256 / 100) <= 13);
      const weight = slow ? 2 : 1;
      x = (x + weight * Math.trunc(position.x)) | 0;
      y = (y + weight * Math.trunc(position.z)) | 0;
      count += weight;
      if (member.rules.naval && member.transportTrait) continue;
      const dx = focus ? Math.trunc(position.x - focus.x) : 0;
      const dy = focus ? Math.trunc(position.z - focus.z) : 0;
      const squared = (Math.imul(dx, dx) + Math.imul(dy, dy)) | 0;
      if (closestSquare && squared >= closestSquare) continue;
      closestSquare = squared;
      closest = member;
    }
    if (!count) return;
    closest ??= members[0];
    const center = map.tiles.getByMapCoords(Math.trunc(x / count / 256), Math.trunc(y / count / 256));
    const fallback = center && (closest.isAircraft() || map.terrain.getPassableSpeed(
      center, closest.rules.speedType, closest.isInfantry(), !!map.tileOccupation.getBridgeOnTile(center), members,
    ) > 0) ? center : closest.tile;
    const source = fallback === center ? [fallback.rx * 256 + 128, fallback.ry * 256 + 128, fallback.z * 104] as const :
      [closest.position.worldPosition.x, closest.position.worldPosition.z, closest.position.worldPosition.y] as const;
    const spatial = this.nativeThreat!.spatial;
    return nativeRetreatDestination<ScenarioTile, ScenarioBuilding>(source, fallback, owner.buildings, (building) => {
      if (!building.isSpawned || building.isDestroyed || building.primaryWeapon) return;
      const point = building.position.worldPosition;
      return { point: [point.x, point.z, point.y], threat: spatial.at(owner, building.centerTile),
        repair: building.rules.unitRepair };
    }, (from, target) => nativeRetreatNearby(from, target, 2, 4, (rx, ry, fromX, fromY) => {
      const tile = map.tiles.getByMapCoords(rx, ry);
      if (!tile || !map.isWithinBounds(tile)) return;
      if (leader.isAircraft()) return tile;
      const previous = map.tiles.getByMapCoords(fromX, fromY);
      if (!previous) return;
      const sourceBridge = map.tileOccupation.getBridgeOnTile(previous);
      const targetBridge = map.tileOccupation.getBridgeOnTile(tile);
      const sourceDeck = sourceBridge && previous.z + sourceBridge.tileElevation;
      const onBridge = sourceDeck !== undefined && !!targetBridge && sourceDeck === tile.z + targetBridge.tileElevation;
      if (sourceBridge && !onBridge) return;
      if (!onBridge) {
        // Foot4D9C60: the edge query passes height=-1, so a level-zero
        // destination needs its preceding cell to have a ramp.
        const difference = -1 - tile.z;
        if (difference !== 0 && !(difference === -1 && previous.rampType) &&
            !(difference === 1 && tile.rampType)) return;
      }
      return map.terrain.getPassableSpeed(tile, leader.rules.speedType, leader.isInfantry(), onBridge, members) > 0
        ? tile : undefined;
    }));
  }

  private cancelRecruitmentRequestsForInstance(instanceId: number): void {
    for (let index = this.recruitmentRequests.length - 1; index >= 0; index--) {
      if (this.recruitmentRequests[index].instanceId === instanceId) this.recruitmentRequests.splice(index, 1);
    }
  }

  private spawnTaskForce(
    definition: ScenarioTeamType,
    owner: ScenarioPlayer,
    tile: ScenarioTile,
    allowOutsidePlayableArea = false,
  ): ScenarioUnit[] {
    const taskForce = this.map.getScenarioTaskForce(definition.taskForceId);
    if (!taskForce) throw new Error(`Scenario task force "${definition.taskForceId}" was not found`);
    const units: ScenarioUnit[] = [];
    let infantryIndex = 0;

    for (const entry of taskForce.entries) {
      for (let count = 0; count < entry.count; count++) {
        const type = this.findObjectType(entry.objectName);
        const rules = this.game.rules.getObject(entry.objectName, type);
        const unit = this.game.createUnitForPlayer(rules, owner) as ScenarioUnit;
        if (unit.isInfantry()) unit.position.subCell = infantryIndex++ % 5;
        unit.veteranTrait?.setVeteranLevel(Math.min(VeteranLevel.Elite, definition.veteranLevel));
        units.push(unit);
        this.assignedUnits.add(unit);
      }
    }

    // CreateMembers builds separate carrier and member chains for Full teams.
    // A naval TaskForce only uses naval carriers, so a Flak Track can ride
    // inside the Landing Craft while keeping its own passenger compartment.
    const usesNavalUnits = units.some((unit) => unit.rules.naval);
    const usesAirCarriers = units.some((unit) => unit.isAircraft() && unit.transportTrait);
    const transports = definition.full ? units.filter((unit) =>
      unit.transportTrait && (usesAirCarriers ? unit.isAircraft() : unit.isVehicle()) &&
      (!usesNavalUnits || unit.rules.naval),
    ) : [];
    const carrier = transports.at(-1);
    const arrivals = carrier ? transports : units;
    const cargo = carrier ? units.filter((unit) => !transports.includes(unit)) : [];

    const outsideOrigin = allowOutsidePlayableArea && this.map.mapBounds && !this.map.mapBounds.isWithinBounds(tile);
    const reservedTiles = new Set<ScenarioTile>();
    const placements = arrivals.map((unit) => {
      const spawnTile = this.findReinforcementSpawnTile(unit, tile, reservedTiles, outsideOrigin);
      if (spawnTile) reservedTiles.add(spawnTile);
      return { unit, spawnTile };
    });
    if (placements.some(({ spawnTile }) => !spawnTile)) {
      for (const unit of units) {
        this.assignedUnits.delete(unit);
        owner.removeOwnedObject(unit);
        unit.dispose();
      }
      return [];
    }
    for (const { unit, spawnTile } of placements) {
      if (!spawnTile) continue;
      if (unit === carrier && unit.transportTrait) {
        // The carrier-chain head receives the whole member chain. Cargo is
        // preset in limbo, so Spawn and EnteredBy first see it at disembark.
        for (const passenger of cargo) {
          passenger.position.tile = spawnTile;
          passenger.limboData = { selected: false, inTransport: true };
          unit.transportTrait.units.push(passenger);
        }
      }
      this.game.spawnObject(unit, spawnTile);
      if (unit.transportTrait) this.transportOrigins.set(unit, spawnTile);
    }
    return units;
  }

  private findReinforcementSpawnTile(
    unit: ScenarioUnit,
    origin: ScenarioTile,
    reservedTiles: ReadonlySet<ScenarioTile>,
    outsideOrigin = false,
  ): ScenarioTile | undefined {
    const map = this.map as InstanceType<typeof GameMap> & {
      mapBounds?: InstanceType<typeof GameMap>['mapBounds'];
      terrain?: InstanceType<typeof GameMap>['terrain'];
      tiles?: InstanceType<typeof GameMap>['tiles'];
    };
    if (!map.tiles || !map.mapBounds || !map.terrain || unit.rules.speedType === undefined) return origin;
    const found = new RadialTileFinder(
      map.tiles,
      map.mapBounds,
      origin,
      { width: 1, height: 1 },
      0,
      8,
      (candidate) =>
        !reservedTiles.has(candidate) && (!outsideOrigin || !map.mapBounds!.isWithinBounds(candidate)) &&
        (unit.isAircraft() || map.terrain!.getPassableSpeed(candidate, unit.rules.speedType, unit.isInfantry(), false,
          undefined, false, undefined, false, outsideOrigin) > 0) &&
        !map.terrain!.findObstacles({ tile: candidate, onBridge: undefined }, unit).length,
      false,
    ).getNextTile();
    return found ?? (outsideOrigin ? undefined : origin);
  }

  private isInfantryOnlyTaskForce(definition: ScenarioTeamType): boolean {
    const taskForce = this.map.getScenarioTaskForce(definition.taskForceId);
    return !!taskForce?.entries.length && taskForce.entries.every(
      (entry) => this.game.rules.hasObject(entry.objectName, ObjectType.Infantry),
    );
  }

  private reinforceByParadrop(
    definition: ScenarioTeamType,
    owner: ScenarioPlayer,
    destination: ScenarioTile,
    origin: ScenarioTile | undefined,
    aiTriggerId?: string,
  ): void {
    const taskForce = this.map.getScenarioTaskForce(definition.taskForceId);
    if (!taskForce) throw new Error(`Scenario task force "${definition.taskForceId}" was not found`);
    const units: ScenarioUnit[] = [];
    const effect = new ParadropEffect(
      'scenario-reinforcement',
      owner,
      destination,
      taskForce.entries.map((entry) => ({
        inf: entry.objectName,
        num: entry.count,
        veteranLevel: Math.min(VeteranLevel.Elite, definition.veteranLevel),
      })),
      0,
      {
        sourceTile: origin,
        onPassengerSpawn: (passenger) => {
          if (!passenger || typeof passenger !== 'object' || !this.isScenarioUnit(passenger)) return;
          units.push(passenger);
          this.assignedUnits.add(passenger);
        },
        onComplete: () => this.startInstance(definition, units, aiTriggerId, owner),
      },
    );
    this.game.traits.get(SuperWeaponsTrait).addEffect(effect);
  }

  private findObjectType(name: string): ObjectType {
    const type = this.lookupObjectType(name);
    if (type !== undefined) return type;
    throw new Error(`Scenario unit rules "${name}" were not found`);
  }

  private lookupObjectType(name: string): ObjectType | undefined {
    return [ObjectType.Infantry, ObjectType.Vehicle, ObjectType.Aircraft]
      .find((type) => this.game.rules.hasObject(name, type));
  }

  private getParticleSystemAnimation(systemIndex: number): string | undefined {
    const systemName = this.game.rules.ini.getSection('ParticleSystems')?.getString(String(systemIndex));
    if (!systemName) return undefined;
    const system = this.game.rules.ini.getSection(systemName);
    const particleName = system?.getString('HoldsWhat');
    return system?.getString('Image') || (particleName ? this.game.rules.ini.getSection(particleName)?.getString('Image') : undefined) || undefined;
  }

  private runScript(
    instance: ScenarioTeamInstance,
    script = instance.scriptAttachment?.script ?? this.map.getScenarioScript(instance.definition.scriptId),
  ): void {
    if (!script) throw new Error(`Scenario script "${instance.definition.scriptId}" was not found`);
    this.teamChronoshifts.delete(instance);
    if (instance.scriptAttachment) {
      instance.scriptAttachment = { script, cursor: 0 };
      instance.missionTarget = undefined;
      instance.missionTargetAction = undefined;
      this.quarryMissions.delete(instance.id);
    }
    for (const unit of instance.units) this.queueScriptStep(instance, unit, script, 0);
  }

  private queueScriptStep(instance: ScenarioTeamInstance, unit: ScenarioUnit, script: ScenarioScriptType, index: number): void {
    if (
      instance.stopped || instance.nativeRetreat || instance.scriptAttachment?.cursor === -1 ||
      !instance.units.has(unit) || !instance.scriptUnits.has(unit) ||
      (this.pendingTeamRemoval.has(unit) && this.pendingTeamRemoval.get(unit) === instance.id) ||
      unit.isDestroyed || !unit.isSpawned
    ) return;
    if (instance.nativeDamageRegroup) {
      if (!instance.nativeDamageRegroup.paused.has(unit)) instance.nativeDamageRegroup.paused.set(unit, { script, index });
      return;
    }
    this.pendingScriptSteps.set(unit, { script, index });
    if (index < 0 || index >= script.actions.length) {
      this.finishUnitScript(instance, unit);
      return;
    }
    const action = script.actions[index];
    unit.unitOrderTrait.addTask(
      new CallbackTask<ScenarioUnit>(() => {
        if (
          instance.stopped || instance.nativeRetreat || instance.scriptAttachment?.cursor === -1 ||
          !instance.units.has(unit) || !instance.scriptUnits.has(unit) ||
          (this.pendingTeamRemoval.has(unit) && this.pendingTeamRemoval.get(unit) === instance.id) ||
          unit.isDestroyed || !unit.isSpawned
        ) return;
        if (instance.nativeDamageRegroup) {
          if (!instance.nativeDamageRegroup.paused.has(unit)) instance.nativeDamageRegroup.paused.set(unit, { script, index });
          return;
        }
        if ((this.unloadingInstances.get(instance.id) ?? 0) > 0) {
          unit.unitOrderTrait.addTask(new WaitTicksTask(1));
          unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>(() => this.queueScriptStep(instance, unit, script, index)));
          return;
        }
        this.pendingScriptSteps.delete(unit);
        const continuation = this.executeScriptAction(instance, unit, script, index, action);
        if (continuation) {
          this.pendingScriptSteps.set(unit, { script: continuation.script, index: continuation.index });
          if (continuation.when === 'next-scenario-tick') {
            const wait = new WaitTicksTask(1);
            // A load barrier polls the team, not the locomotor. A stationary
            // transport must be able to land while it is waiting for entry.
            if (action.type === ScenarioScriptActionType.LoadOntoTransport ||
                action.type === ScenarioScriptActionType.WaitUntilFullyLoaded) {
              wait.preventLanding = false;
            }
            unit.unitOrderTrait.addTask(wait);
          }
          unit.unitOrderTrait.addTask(
            new CallbackTask<ScenarioUnit>(() => this.queueScriptStep(instance, unit, continuation.script, continuation.index)),
          );
        }
      }),
    );
  }

  private executeScriptAction(
    instance: ScenarioTeamInstance,
    unit: ScenarioUnit,
    script: ScenarioScriptType,
    index: number,
    action: ScenarioScriptAction,
  ): ScriptContinuation | undefined {
    if (instance.scriptAttachment?.script === script) instance.scriptAttachment.cursor = index;
    this.scriptProgress.set(unit.id, {
      actionIndex: index,
      actionParameter: action.parameter,
      actionType: action.type,
      scriptId: script.id,
    });
    let nextScript = script;
    let nextIndex = index + 1;
    let when: ScriptContinuation['when'] = 'after-queued-tasks';
    switch (action.type) {
      case ScenarioScriptActionType.Attack: {
        if (unit.owner.scenarioPlayerControl) {
          const target = this.queueAttack(
            unit,
            unit.owner,
            this.createQuarryFilter(action.parameter),
            true,
            'nearest',
            false,
            false,
            () => this.finishUnitScript(instance, unit),
          );
          if (!target) nextIndex = this.continueAfterMissingAttackTarget(unit, index);
          else if (this.deferAircraftAttackContinuation(instance, unit, script, index, target)) {
            return undefined;
          } else if (this.shouldRepeatAttackQuarry(unit, target)) {
            nextIndex = index;
            when = 'next-scenario-tick';
          }
          break;
        }
        return this.startOrJoinQuarryMission(instance, unit, script, index, action, {
          allowAlliedBridgeRepair: false,
          filter: this.createQuarryFilter(action.parameter),
          includeInsignificant: false,
          includeNeutral: false,
          preference: 'nearest',
          nativeQuarry: unit.owner.aiTriggerDifficulty ? { onlyRival: instance.definition.onlyTargetHouseEnemy } : undefined,
        });
      }
      case ScenarioScriptActionType.AttackWaypoint:
        if (!this.queueAttackWaypoint(unit, action.parameter, () => {
          if (instance.stopped || !instance.units.has(unit)) return;
          this.detachTeamMember(instance, unit);
          if (!instance.scriptUnits.size && !this.hasPendingRecruitmentForInstance(instance.id)) {
            this.completeInstance(instance.id);
          }
        })) {
          if (this.waypointEngineerTargets.has(unit)) {
            nextIndex = index;
            when = 'next-scenario-tick';
          } else {
            nextIndex = this.continueAfterMissingAttackTarget(unit, index);
          }
        }
        break;
      case ScenarioScriptActionType.AttackBuildingAtWaypoint:
        this.attackWaypointBuilding(instance, script, index, action);
        return undefined;
      case ScenarioScriptActionType.EnterGrinder:
      case ScenarioScriptActionType.EnterTankBunker:
      case ScenarioScriptActionType.EnterBioReactor:
      case ScenarioScriptActionType.EnterBattleBunker:
      case ScenarioScriptActionType.EnterNearestOccupiableBuilding:
        this.queueTeamBuildingEntry(instance, script, index, action.type);
        return undefined;
      case ScenarioScriptActionType.MoveToWaypoint:
        // A waypoint line is one TeamClass mission. Faster members may wait
        // at the destination, but cannot independently consume the next
        // ScriptType line while a slower survivor is still travelling.
        this.queueTeamWaypointMove(instance, script, index, action.parameter, false);
        return undefined;
      case ScenarioScriptActionType.PatrolToWaypoint:
        // GuardSlower patrols such as SOV09's DOG/DOG/E1 wall teams depend on
        // the same TeamClass barrier: the dogs wait for the GI before the
        // whole group begins the return leg.
        this.queueTeamWaypointMove(instance, script, index, action.parameter, true);
        return undefined;
      case ScenarioScriptActionType.GuardArea: {
        // RA2 TeamClass 0x6B9F40 preserves current Area Guard and otherwise
        // assigns basic Guard. The TeamClass timer is separate from that mission.
        const areaGuard = unit.guardMode && unit.guardArea?.holdGround !== true;
        if (!unit.guardMode || !unit.guardArea) {
          unit.guardMode = true;
          unit.guardArea = { tile: unit.tile, onBridge: unit.onBridge, ...(areaGuard ? {} : { holdGround: true }) };
        }
        this.scheduleAiGuardAutoDeployment(unit, areaGuard ? 'area-guard' : 'guard');
        this.guardAreaWaits.set(unit, {
          deadlineTick: this.game.currentTick + Math.max(1, action.parameter * GameSpeed.BASE_TICKS_PER_SECOND),
          index,
          instance,
          script,
          unit,
        });
        return undefined;
      }
      case ScenarioScriptActionType.JumpToLine:
        // FinalAlert serializes this operand as a one-based script line.  Most
        // patrols end in `6,1`, which must return to action 0 rather than keep
        // ordering the team onto its final waypoint forever.
        nextIndex = Math.max(0, action.parameter - 1);
        when = 'next-scenario-tick';
        break;
      case ScenarioScriptActionType.Unload:
        // The unload policy changes which half of the TeamClass executes the
        // rest of the script. In particular policy 2 hands control from the
        // transport to its passengers; queuing the continuation on the craft
        // would discard it as soon as that craft is detached.
        this.queueUnload(instance, unit, action.parameter, { script, index: nextIndex });
        return undefined;
      case ScenarioScriptActionType.TruckUnload:
        if (unit.isVehicle() && ['TRUCKA', 'TRUCKB'].includes(unit.name.toUpperCase())) unit.scenarioTruckLoaded = false;
        break;
      case ScenarioScriptActionType.Deploy:
        if (unit.isVehicle() && unit.rules.deploysInto) {
          const retryTicks = unit.owner.aiTriggerDifficulty ? 1 : 15;
          if (this.queueDeploy(unit, (deployed) => {
            if (instance.stopped || !instance.units.has(unit) || unit.isDestroyed) return;
            if (deployed) {
              // A vehicle cannot execute later ScriptType lines after it has
              // morphed into a building. Explicitly finish its TeamClass here
              // because UnitOrderTrait stops ticking as soon as the old unit
              // is unspawned by MorphIntoTask.
              this.finishUnitScript(instance, unit);
              return;
            }
            if (!unit.isSpawned || !instance.scriptUnits.has(unit)) return;
            // A refusal leaves the team's Deploy line active after turning.
            unit.unitOrderTrait.addTask(new WaitTicksTask(retryTicks));
            unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>(() =>
              this.queueScriptStep(instance, unit, script, index)));
          })) return undefined;
          unit.unitOrderTrait.addTask(new WaitTicksTask(retryTicks));
          nextIndex = index;
        } else if (unit.isVehicle() && unit.rules.deployToLand && unit.deployerTrait) {
          // Native Script 9 queues Unload and advances for simple deployers.
          // Their locomotor and deployment animation are still pending.
          if (!unit.unitOrderTrait.getTasks().some(task => task instanceof LandDeploymentTask && !task.isCancelling())) {
            unit.unitOrderTrait.addTask(new LandDeploymentTask(this.game, !unit.deployerTrait.isDeployed()).setBlocking(false));
          }
          when = 'next-scenario-tick';
        } else unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>((target) => {
          // ScriptType opcode 9 is a toggle.  ALL08 depends on the second
          // Deploy line undeploying the Desolators so they can resume moving.
          this.aiGuardAutoDeployedUnits.delete(target);
          target.deployerTrait?.toggleDeployed();
        }));
        break;
      case ScenarioScriptActionType.FollowFriendlies:
        this.prepareAiAutoDeployedUnitForMove(unit);
        this.queueMoveToFriendly(unit);
        break;
      case ScenarioScriptActionType.AssignMission:
        // TeamClass::Do_Mission (0x006ED7E0) never advances the script.
        // Keep the members and their trigger tag while they carry out the mission.
        return undefined;
      case ScenarioScriptActionType.IdleAnimation:
        unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>((target) => target.idleActionTrait?.doIdleAction(target, this.game)));
        break;
      case ScenarioScriptActionType.LoadOntoTransport:
        if (this.loadTeamTransport(instance, unit)) nextIndex = index;
        when = 'next-scenario-tick';
        break;
      case ScenarioScriptActionType.TruckLoad:
        if (unit.isVehicle() && ['TRUCKA', 'TRUCKB'].includes(unit.name.toUpperCase())) unit.scenarioTruckLoaded = true;
        break;
      case ScenarioScriptActionType.BeginProduction: {
        const houseId = this.getCanonicalHouseId(instance.owner ?? unit.owner);
        if (houseId !== undefined && this.isInstanceLeader(instance, unit)) this.productionBegins(houseId);
        break;
      }
      case ScenarioScriptActionType.FireSale:
        if (this.isInstanceLeader(instance, unit)) this.requestNativeHouseFireSale(instance.owner ?? unit.owner);
        break;
      case ScenarioScriptActionType.WaitUntilFullyLoaded:
        if ([...instance.units].some((member) => this.getTransportVacancies(member) > 0)) {
          nextIndex = index;
          when = 'next-scenario-tick';
        }
        break;
      case ScenarioScriptActionType.ChangeScript: {
        const replacement = this.map.getScenarioScriptByIndex(action.parameter);
        if (replacement) {
          // Script17 replaces the ScriptClass and Reset sets Current to -1.
          // TeamClass::AI leaves its Advance bit clear, so pending member
          // callbacks must not consume line 0 until a separate progression.
          instance.scriptAttachment = { script: replacement, cursor: -1 };
          for (const member of instance.scriptUnits) {
            this.scriptProgress.delete(member.id);
            this.pendingScriptSteps.delete(member);
          }
        }
        return undefined;
      }
      case ScenarioScriptActionType.ChangeTeam: {
        const replacement = this.map.getScenarioTeamByIndex(action.parameter);
        if (replacement) this.replaceTeamInstance(instance, replacement);
        return undefined;
      }
      case ScenarioScriptActionType.Panic:
        if (unit.isInfantry()) unit.isPanicked = true;
        this.prepareAiAutoDeployedUnitForMove(unit);
        unit.unitOrderTrait.addTask(new ScatterTask(this.game));
        break;
      case ScenarioScriptActionType.Scatter:
        this.prepareAiAutoDeployedUnitForMove(unit);
        unit.unitOrderTrait.addTask(new ScatterTask(this.game));
        break;
      case ScenarioScriptActionType.MoveToShroud:
        // Escape to Shroud is a TeamClass mission, not a per-unit race through
        // the ScriptType. Mixed teams can reach an empty quarry chain at
        // different times; the first representative which reaches line 22
        // must send every surviving member away. ALL07's three TYPHOONs and
        // three SUBs otherwise leave only the fastest member while the rest
        // retain their stale attack orders. The per-action member set also
        // makes callbacks which were already queued on another member inert.
        this.queueTeamMoveToShroud(instance, script, index, action.parameter);
        return undefined;
      case ScenarioScriptActionType.ChangeHouse: {
        const owner = this.findPlayerByHouseId(action.parameter);
        if (owner && owner !== unit.owner) {
          // UnitOrderTrait correctly cancels the old owner's orders and task
          // queue during an ownership change. That cancellation also removes
          // the generic continuation CallbackTask which queueScriptStep would
          // normally append after this action. Reattach the next ScriptType
          // line after the owner transition itself; otherwise a one-line
          // ChangeHouse team never completes and permanently occupies
          // TeamType.Max (SOV05 then transfers only the first replacement SHK).
          this.game.changeObjectOwner(unit, owner, true);
          this.queueScriptStep(instance, unit, script, nextIndex);
          return undefined;
        }
        break;
      }
      case ScenarioScriptActionType.PlaySpeech:
        if (this.isInstanceLeader(instance, unit)) this.dispatchIndexedSpeech(action.parameter);
        break;
      case ScenarioScriptActionType.PlaySound:
        if (this.isInstanceLeader(instance, unit)) this.dispatchIndexedSound(action.parameter, unit.tile);
        break;
      case ScenarioScriptActionType.CenterViewOnTeam:
        if (this.isInstanceLeader(instance, unit)) this.ui?.centerViewOnTeam([...instance.units], action.parameter);
        break;
      case ScenarioScriptActionType.DeleteTeamMembers:
        if (this.isInstanceLeader(instance, unit)) {
          // ScriptType 37 removes the TeamClass members from the scenario; it
          // is not SelfDestruct (31) and must not emit deaths, score/losses or
          // aircraft crash explosions. ALL01's Harriers deliberately bomb
          // waypoint 82, fly to the in-map withdrawal waypoint 73 and then
          // disappear through this action. Off-map MoveToWaypoint already
          // uses the same silent unspawn semantics, so keep both withdrawal
          // forms consistent.
          const members = [...instance.units];
          this.releaseInstance(instance.id);
          for (const member of members) {
            if (member.isDestroyed) continue;
            if (member.isSpawned) this.game.unspawnObject(member);
            else if (member.limboData) member.owner.removeOwnedObject(member);
            member.dispose();
          }
        }
        return undefined;
      case ScenarioScriptActionType.SetLocal:
      case ScenarioScriptActionType.ClearLocal: {
        // Native TeamClass writes the scenario variable and completes the
        // shared script line (0x006E9BA1/0x006E9BBE). The first callback
        // after unloading need not belong to the first roster member.
        const actionKey = `${script.id}:${index}`;
        let actions = this.teamWideScriptStates.get(instance);
        if (!actions) this.teamWideScriptStates.set(instance, actions = new Map());
        let state = actions.get(actionKey);
        if (!state) {
          const members = [...instance.scriptUnits].filter((member) => member.isSpawned && !member.isDestroyed);
          state = {
            actionKey,
            completed: new Set(),
            continuationQueued: false,
            dispatched: new Set(members.map((member) => member.id)),
            nextIndex,
            script,
            onAdvance: () => this.game.triggers.toggleLocalVariable(
              action.parameter, action.type === ScenarioScriptActionType.SetLocal,
            ),
          };
          actions.set(actionKey, state);
        }
        state.completed.add(unit.id);
        this.advanceTeamWideScript(instance, state);
        return undefined;
      }
      case ScenarioScriptActionType.Unpanic:
        if (unit.isInfantry()) unit.isPanicked = false;
        break;
      case ScenarioScriptActionType.ForceFacing:
        this.forceFacing(unit, action.parameter);
        break;
      case ScenarioScriptActionType.AttackEnemyBuilding: {
        const selector = this.createBuildingTargetSelector(action.parameter);
        const nativeBuildingTarget = unit.owner.aiTriggerDifficulty ? { onlyRival: instance.definition.onlyTargetHouseEnemy } : undefined;
        return this.startOrJoinQuarryMission(instance, unit, script, index, action, {
          allowAlliedBridgeRepair: !nativeBuildingTarget,
          allowPassiveGarrison: true,
          filter: selector.filter,
          includeInsignificant: true,
          includeNeutral: unit.isInfantry() &&
            (!!unit.rules.engineer || !!unit.rules.occupier || !!unit.rules.infiltrate),
          preference: selector.preference,
          nativeBuildingTarget,
        });
      }
      case ScenarioScriptActionType.ChronoAttackEnemyBuilding:
      case ScenarioScriptActionType.ChronoAttack:
        if (!this.teamChronoshifts.has(instance)) this.teamChronoshifts.set(instance, { script, index });
        return undefined;
      case ScenarioScriptActionType.MoveToEnemyBuilding: {
        this.prepareAiAutoDeployedUnitForMove(unit);
        const selector = this.createBuildingTargetSelector(action.parameter);
        if (unit.owner.aiTriggerDifficulty && this.nativeThreat) {
          this.queueNativeTeamBuildingApproach(instance, script, index, selector, false);
          return undefined;
        } else this.queueMoveToEnemy(unit, unit.owner, selector.filter, selector.preference, true);
        break;
      }
      case ScenarioScriptActionType.GatherAtEnemy:
        if (unit.owner.aiTriggerDifficulty && this.nativeThreat) {
          this.queueNativeTeamRally(instance, unit, script, index, false);
          return undefined;
        }
        // Ordinary campaign Scout and Gather use their existing move surface.
      case ScenarioScriptActionType.Scout:
        this.prepareAiAutoDeployedUnitForMove(unit);
        this.queueMoveToEnemy(unit, unit.owner, (target) => target.isBuilding());
        break;
      case ScenarioScriptActionType.Success:
        if (this.isInstanceLeader(instance, unit)) instance.aiSucceeded = true;
        // The TeamClass destructor publishes the success flag to matching AI triggers.
        break;
      case ScenarioScriptActionType.Flash:
        if (this.isInstanceLeader(instance, unit)) {
          const members = [...instance.units].filter((member) => member.isSpawned && !member.isDestroyed);
          this.ui?.flashTeam(members, action.parameter);
        }
        break;
      case ScenarioScriptActionType.PlayAnimation: {
        const animation = this.game.rules.getAnimationName(action.parameter);
        if (animation) this.game.events.dispatch(new TriggerAnimEvent(animation, unit.tile));
        break;
      }
      case ScenarioScriptActionType.GatherAtBase:
        if (unit.owner.aiTriggerDifficulty && this.nativeThreat) {
          this.queueNativeTeamRally(instance, unit, script, index, true);
          return undefined;
        }
      case ScenarioScriptActionType.MoveToOwnBuilding:
        this.prepareAiAutoDeployedUnitForMove(unit);
        if (action.type === ScenarioScriptActionType.MoveToOwnBuilding && unit.owner.aiTriggerDifficulty && this.nativeThreat) {
          this.queueNativeTeamBuildingApproach(instance, script, index, this.createBuildingTargetSelector(action.parameter), true);
          return undefined;
        } else this.queueMoveToOwnBuilding(unit);
        break;
      case ScenarioScriptActionType.IronCurtainTeam:
      {
        const result = this.ironCurtainTeam(
          instance,
          script.actions[nextIndex],
          this.isInstanceLeader(instance, unit),
        );
        if (result === 'waiting') {
          nextIndex = index;
          when = 'next-scenario-tick';
        }
        break;
      }
      default:
        console.warn(`Scenario script action ${ScenarioScriptActionType[action.type]} is not used by RA2 campaign maps`);
    }
    return { script: nextScript, index: nextIndex, when };
  }

  private deferAircraftAttackContinuation(
    instance: ScenarioTeamInstance,
    unit: ScenarioUnit,
    script: ScenarioScriptType,
    actionIndex: number,
    target: ScenarioTarget,
  ): boolean {
    if (!unit.isAircraft?.() || !unit.airportBoundTrait || !unit.ammoTrait?.maxAmmo) return false;
    const airport = this.findScenarioAircraftAirport(unit);
    this.recordAircraftAttack({
      kind: 'attack',
      tick: this.game.currentTick,
      unitId: unit.id,
      teamId: instance.definition.id,
      scriptId: script.id,
      actionIndex,
      targetId: target.id,
      targetName: target.name,
      ammo: unit.ammoTrait.ammo,
      maxAmmo: unit.ammoTrait.maxAmmo,
      airportId: airport?.id,
      airportName: airport?.name,
    });
    // Reinforced fly-over teams deliberately belong to a House with no
    // airport. Their finite ScriptType continues from Attack to an off-map
    // waypoint after the first sortie (SOV04, ALL01, SOV07). Deferring them as
    // if they could reload leaves the task queue empty; WingedLocomotor then
    // crashes an AirportBound aircraft that cannot find a dock.
    if (!airport) return false;
    this.pendingAircraftAttacks.set(unit, {
      actionIndex,
      airport,
      airportId: airport.id,
      airportName: airport.name,
      dockQueued: false,
      instance,
      script,
      target,
      unit,
    });
    // Recheck at the exact point AttackTask releases the task queue. If the
    // airport was destroyed during the sortie, advance the same ScriptType in
    // this object tick so the stationary aircraft never enters the native
    // no-dock crash path before ScenarioTeamRuntime's next global tick.
    unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>(() => {
      const pending = this.pendingAircraftAttacks.get(unit);
      if (!pending || pending.actionIndex !== actionIndex || pending.script !== script) return;
      const currentAirport = this.findScenarioAircraftAirport(unit, pending.airport);
      if (currentAirport) {
        pending.airport = currentAirport;
        pending.airportId = currentAirport.id;
        pending.airportName = currentAirport.name;
        return;
      }
      this.continueAircraftPastUnavailableAirport(unit, pending);
    }));
    return true;
  }

  /**
   * True when this object is a persistent combat quarry rather than a one-shot
   * interaction. Team-level Attack keeps that quarry on a shared MissionTarget
   * (TMission_Attack). One-shot interactions still consume the ScriptType line.
   *
   * Enter-building interactions consume or limbo their infantry and complete
   * through an explicit callback. Airport-bound fly-over aircraft without a
   * compatible dock get one sortie and must continue to the authored
   * Move/Delete withdrawal chain instead of retrying with zero ammo.
   */
  private shouldRepeatAttackQuarry(unit: ScenarioUnit, target: ScenarioTarget): boolean {
    if (this.canGarrisonScenarioTarget(unit, target)) return false;
    if (this.canRepairScenarioBridge(unit, target)) return false;
    const selectedWeapon = unit.attackTrait?.selectWeaponVersus(
      unit,
      this.game.createTarget(target, target.tile),
      this.game,
      false,
    );
    // Spy MakeupKit is a one-shot interaction: Snapshot disguises the agent
    // as the selected infantry but does not destroy that quarry. Repeating an
    // Attack 4 line until the dog/GI vanished made every SOV07 Spy reapply the
    // disguise forever and never reach its power/radar/refinery infiltration
    // lines. Other non-damaging disguise weapons share the same native rule.
    if ((selectedWeapon?.warhead?.rules as { makesDisguise?: boolean } | undefined)?.makesDisguise) return false;
    if (
      unit.isInfantry() && target.isBuilding() && !this.game.areFriendly(unit, target) &&
      (
        (!!unit.rules.engineer && target.rules.capturable) ||
        (!!unit.rules.infiltrate && target.rules.spyable)
      )
    ) return false;
    if (unit.c4 && target.isBuilding() && target.c4ChargeTrait && !this.game.areFriendly(unit, target)) {
      return false;
    }
    if (
      unit.isAircraft?.() && unit.airportBoundTrait && unit.ammoTrait?.maxAmmo &&
      !this.findScenarioAircraftAirport(unit)
    ) return false;
    return true;
  }

  /**
   * TMission_Attack: the ScriptType line owns the TeamClass until Greatest_Threat
   * finds nothing. Members do not replay the Attack opcode; they keep the shared
   * MissionTarget and are re-issued Coordinate_Attack when it changes.
   */
  private startOrJoinQuarryMission(
    instance: ScenarioTeamInstance,
    unit: ScenarioUnit,
    script: ScenarioScriptType,
    index: number,
    action: ScenarioScriptAction,
    options: {
      allowAlliedBridgeRepair: boolean;
      allowPassiveGarrison?: boolean;
      filter: (target: ScenarioTarget) => boolean;
      includeInsignificant: boolean;
      includeNeutral: boolean;
      preference: ScenarioTargetPreference;
      nativeBuildingTarget?: { onlyRival: boolean };
      nativeQuarry?: { onlyRival: boolean };
    },
  ): ScriptContinuation | undefined {
    const existing = this.quarryMissions.get(instance.id);
    if (
      existing &&
      existing.script.id === script.id &&
      existing.actionIndex === index &&
      existing.actionType === action.type
    ) {
      if (existing.nativeBuildingTarget && !this.isQuarryTargetLive(existing.missionTarget)) {
        existing.missionTarget = undefined;
      } else if (!this.isQuarryTargetLive(existing.missionTarget) || (!existing.nativeQuarry && !existing.nativeBuildingTarget &&
          !existing.filter(existing.missionTarget))) {
        this.refreshQuarryTarget(existing);
      }
      if (!existing.missionTarget || ((existing.nativeQuarry || existing.nativeBuildingTarget) && this.isNativeTeamOutOfAmmo(instance))) {
        this.completeQuarryMission(existing, unit);
        return {
          script,
          index: this.continueAfterMissingAttackTarget(unit, index),
          when: 'after-queued-tasks',
        };
      }
      this.coordinateQuarryMember(existing, unit);
      return undefined;
    }

    this.prepareAiAutoDeployedUnitForAttack(unit);
    const missionTargetAction = `${script.id}:${index}`;
    const selector = options.nativeBuildingTarget ? this.findNativeTeamHead(instance) : unit;
    const retained = instance.missionTargetAction === missionTargetAction && this.isQuarryTargetLive(instance.missionTarget)
      ? instance.missionTarget : undefined;
    const probe = options.nativeQuarry
      ? retained ?? this.getNativeTeamQuarryTarget(instance, action.parameter, options.nativeQuarry.onlyRival)
      : options.nativeBuildingTarget && retained ? retained
      : selector && this.selectQuarryTarget(selector, selector.owner, options);
    if ((options.nativeQuarry || options.nativeBuildingTarget) && this.isNativeTeamOutOfAmmo(instance)) {
      if (options.nativeBuildingTarget) instance.missionTarget = undefined;
      return { script, index: index + 1, when: 'next-scenario-tick' };
    }
    if (!probe) {
      return {
        script,
        index: this.continueAfterMissingAttackTarget(unit, index),
        when: 'after-queued-tasks',
      };
    }

    if (!this.shouldRepeatAttackQuarry(unit, probe)) {
      this.issueAttackOnKnownTarget(unit, probe, () => this.finishUnitScript(instance, unit));
      this.deferAircraftAttackContinuation(instance, unit, script, index, probe);
      return { script, index: index + 1, when: 'after-queued-tasks' };
    }

    if (!options.nativeQuarry && unit.isAircraft?.() && unit.airportBoundTrait && unit.ammoTrait?.maxAmmo) {
      const target = this.queueAttack(
        unit,
        unit.owner,
        options.filter,
        false,
        options.preference,
        options.includeNeutral,
        options.includeInsignificant,
        () => this.finishUnitScript(instance, unit),
        options.allowAlliedBridgeRepair,
        options.nativeBuildingTarget ? probe : undefined,
      );
      if (target && this.deferAircraftAttackContinuation(instance, unit, script, index, target)) {
        return undefined;
      }
    }

    const mission: ScenarioQuarryMission = {
      actionIndex: index,
      actionType: action.type,
      allowAlliedBridgeRepair: options.allowAlliedBridgeRepair,
      allowPassiveGarrison: options.allowPassiveGarrison,
      filter: options.filter,
      includeInsignificant: options.includeInsignificant,
      includeNeutral: options.includeNeutral,
      nativeBuildingTarget: options.nativeBuildingTarget,
      nativeQuarry: options.nativeQuarry,
      instance,
      missionTarget: probe,
      preference: options.preference,
      script,
    };
    this.quarryMissions.set(instance.id, mission);
    if (options.nativeQuarry || options.nativeBuildingTarget) {
      instance.missionTarget = probe;
      instance.missionTargetAction = missionTargetAction;
    }
    this.coordinateQuarryMember(mission, unit);
    return undefined;
  }

  private runQuarryMissions(): void {
    for (const mission of [...this.quarryMissions.values()]) {
      if (mission.instance.stopped) {
        this.quarryMissions.delete(mission.instance.id);
        continue;
      }
      if (mission.instance.scriptAttachment?.cursor === -1) continue;
      if (mission.instance.nativeDamageRegroup) continue;
      if (mission.actionType === ScenarioScriptActionType.AttackBuildingAtWaypoint) {
        if (!this.isQuarryTargetLive(mission.missionTarget) || this.isWaypointBuildingTeamOutOfAmmo(mission.instance)) {
          this.completeQuarryMission(mission);
          continue;
        }
      } else if (mission.nativeBuildingTarget && !this.isQuarryTargetLive(mission.missionTarget)) {
        mission.missionTarget = undefined;
      } else if (!this.isQuarryTargetLive(mission.missionTarget) || (!mission.nativeQuarry && !mission.nativeBuildingTarget &&
          !mission.filter(mission.missionTarget))) {
        this.refreshQuarryTarget(mission);
      }
      if (!mission.missionTarget || ((mission.nativeQuarry || mission.nativeBuildingTarget) && this.isNativeTeamOutOfAmmo(mission.instance))) {
        this.completeQuarryMission(mission);
        continue;
      }
      this.coordinateQuarryTeam(mission);
    }
  }

  private attackWaypointBuilding(
    instance: ScenarioTeamInstance,
    script: ScenarioScriptType,
    index: number,
    action: ScenarioScriptAction,
  ): void {
    const target = this.getWaypointBuildingBlocker(action.parameter);
    const mission: ScenarioQuarryMission = {
      instance, script, actionIndex: index, actionType: action.type,
      missionTarget: target,
      allowAlliedBridgeRepair: false,
      filter: () => true,
      includeInsignificant: true,
      includeNeutral: true,
      preference: 'nearest',
    };
    const members = [...instance.scriptUnits].filter((member) => member.isSpawned && !member.isDestroyed);
    for (const member of members) {
      this.scriptProgress.set(member.id, {
        actionIndex: index, actionType: action.type, actionParameter: action.parameter, scriptId: script.id,
      });
      member.unitOrderTrait.cancelAllTasks();
      this.scriptTargets.delete(member.id);
    }
    if (!target || this.isWaypointBuildingTeamOutOfAmmo(instance)) {
      this.completeQuarryMission(mission);
      return;
    }
    this.quarryMissions.set(instance.id, mission);
    this.coordinateQuarryTeam(mission);
  }

  private getWaypointBuildingBlocker(waypoint: number): ScenarioTarget | undefined {
    const tile = this.map.getTileAtWaypoint(waypoint);
    if (!tile) return undefined;
    const tech = this.game.map.tileOccupation.getGroundObjectsOnTile(tile)
      .filter((object) => object.isTechno() && object.isSpawned && !object.isDestroyed);
    // CellClass::FindBlockingObject probes landed aircraft before the
    // nearest techno on the cell's surface. Only a building is admitted.
    if (tech.some((object) => object.isAircraft())) return undefined;
    const onBridge = tile.onBridgeLandType !== undefined;
    const distance = (object: ScenarioTarget) => {
      const position = object.position.worldPosition;
      return Math.round(Math.hypot(position.x & 255, position.z & 255));
    };
    const blocker = tech.filter((object) => Boolean(object.onBridge) === onBridge)
      .sort((first, second) => distance(first) - distance(second))[0];
    return blocker?.isBuilding() ? blocker : undefined;
  }

  private isWaypointBuildingTeamOutOfAmmo(instance: ScenarioTeamInstance): boolean {
    return [...instance.units]
      .filter((member) => member.isSpawned && !member.isDestroyed)
      .every((member) => member.ammoTrait && member.ammoTrait.maxAmmo > 0 && member.ammoTrait.ammo <= 0);
  }

  private refreshQuarryTarget(mission: ScenarioQuarryMission): void {
    if (mission.nativeQuarry) {
      const quarry = mission.script.actions[mission.actionIndex].parameter;
      mission.missionTarget = this.getNativeTeamQuarryTarget(mission.instance, quarry, mission.nativeQuarry.onlyRival);
      mission.instance.missionTarget = mission.missionTarget;
      return;
    }
    const leader = mission.nativeBuildingTarget
      ? this.findNativeTeamLeader(mission.instance)
      : this.fetchQuarryLeader(mission.instance);
    if (!leader) {
      mission.missionTarget = undefined;
      return;
    }
    mission.missionTarget = this.selectQuarryTarget(leader, mission.instance.owner ?? leader.owner, {
      allowAlliedBridgeRepair: mission.allowAlliedBridgeRepair,
      allowPassiveGarrison: mission.allowPassiveGarrison,
      filter: mission.filter,
      includeInsignificant: mission.includeInsignificant,
      includeNeutral: mission.includeNeutral,
      nativeBuildingTarget: mission.nativeBuildingTarget,
      preference: mission.preference,
    });
  }

  private isNativeTeamOutOfAmmo(instance: ScenarioTeamInstance): boolean {
    return [...instance.units]
      .filter((member) => member.isSpawned && !member.isDestroyed)
      .every((member) => member.rules.ammo > 0 && (member.ammoTrait?.ammo ?? member.rules.ammo) <= 0);
  }

  private getNativeTeamQuarryTarget(instance: ScenarioTeamInstance, quarry: number, onlyRival: boolean): ScenarioTarget | undefined {
    const leader = this.findNativeTeamLeader(instance);
    return leader && this.findNativeQuarryTarget(leader, quarry, onlyRival);
  }

  private findNativeQuarryTarget(leader: ScenarioUnit, quarry: number, onlyRival: boolean): ScenarioTarget | undefined {
    const rival = onlyRival ? this.getNativeTeamRival(leader.owner) : undefined;
    if (onlyRival && !rival) return undefined;
    const quarryFilter = this.getNativeQuarryFilter(quarry);
    return this.findEnemyTarget(leader.owner, leader,
      (candidate) => (!onlyRival || candidate.owner === rival) && quarryFilter(candidate),
      false, undefined, 'hunt-threat', false, true, false, (candidate) => {
        if (quarry === 9) return Math.imul(candidate.rules.power, 1000);
        if (quarry === 10) return Math.imul(candidate.rules.maxNumberOccupants, 1000);
        return 0;
      }, undefined, this.getNativeGarrisonQuarryFilter(leader));
  }

  private fetchQuarryLeader(instance: ScenarioTeamInstance): ScenarioUnit | undefined {
    const members = [...instance.units].filter((unit) => unit.isSpawned && !unit.isDestroyed);
    const scripted = instance.scriptUnits
      ? members.filter((unit) => instance.scriptUnits.has(unit))
      : members;
    const pool = scripted.length ? scripted : members;
    return pool.find((unit) => this.unitCanLeadQuarry(unit)) ?? pool[0];
  }

  private unitCanLeadQuarry(unit: ScenarioUnit): boolean {
    return !!(unit.attackTrait || unit.primaryWeapon || unit.secondaryWeapon);
  }

  private isQuarryTargetLive(target?: ScenarioTarget): target is ScenarioTarget {
    return !!target && target.isSpawned && !target.isDestroyed;
  }

  private detachCombatTarget(target: ScenarioTarget): void {
    // TechnoClass::ChangeOwner (0x0070167C) runs the live-target detach sweep.
    // Clear only the retained object; each script still owns how it searches
    // again or advances when it no longer has a target.
    for (const instance of this.instances.values()) {
      if (instance.missionTarget === target) instance.missionTarget = undefined;
    }
    for (const mission of this.quarryMissions.values()) {
      if (mission.missionTarget !== target) continue;
      mission.missionTarget = undefined;
      for (const unit of mission.instance.units) {
        if (this.scriptTargets.get(unit.id)?.id === target.id) this.scriptTargets.delete(unit.id);
      }
    }
    for (const [unit, pending] of this.pendingAircraftAttacks) {
      if (pending.target !== target) continue;
      pending.targetDetached = true;
      if (this.scriptTargets.get(unit.id)?.id === target.id) this.scriptTargets.delete(unit.id);
    }
  }

  private quarryMembers(mission: ScenarioQuarryMission): ScenarioUnit[] {
    return [...mission.instance.units].filter((member) => {
      if (member.isDestroyed || !member.isSpawned) return false;
      if (mission.instance.scriptUnits && !mission.instance.scriptUnits.has(member)) return false;
      const progress = this.scriptProgress.get(member.id);
      return progress?.scriptId === mission.script.id
        && progress.actionIndex === mission.actionIndex
        && progress.actionType === mission.actionType;
    });
  }

  private coordinateQuarryTeam(mission: ScenarioQuarryMission): void {
    for (const member of this.quarryMembers(mission)) {
      this.coordinateQuarryMember(mission, member);
    }
  }

  private coordinateQuarryMember(mission: ScenarioQuarryMission, unit: ScenarioUnit): void {
    if (!mission.missionTarget || unit.isDestroyed || !unit.isSpawned) return;
    this.prepareAiAutoDeployedUnitForAttack(unit);
    // Coordinate_Attack replaces Unload. Unit readiness holds that Attack
    // until a jumpjet already descending to deploy finishes landing.
    if (unit.rules?.deployToLand) {
      const active = unit.unitOrderTrait.getCurrentTask();
      if (active instanceof LandDeploymentTask && active.deferAttackUntilLanded(unit.zone)) return;
    }
    const current = this.scriptTargets.get(unit.id);
    if (current?.id === mission.missionTarget.id && !unit.unitOrderTrait.isIdle()) {
      return;
    }
    unit.unitOrderTrait.cancelAllTasks();
    if (mission.actionType !== ScenarioScriptActionType.AttackBuildingAtWaypoint) {
      this.issueAttackOnKnownTarget(unit, mission.missionTarget);
      return;
    }
    const target = mission.missionTarget;
    this.scriptTargets.set(unit.id, {
      id: target.id, name: target.name, owner: target.owner?.scenarioHouseName ?? target.owner?.country?.name,
      rx: target.tile.rx, ry: target.tile.ry,
    });
    // InfantryClass::Mission_Attack (0x0051F3E3) assigns Sabotage before
    // weapon selection when the script targets a visible, C4-capable building.
    if (unit.isInfantry() && unit.c4 && target.isBuilding() && target.c4ChargeTrait && !target.rules.invisibleInGame) {
      unit.unitOrderTrait.addTask(new PlantC4Task(this.game, target));
      return;
    }
    if (this.canGarrisonScenarioTarget(unit, target)) {
      unit.unitOrderTrait.addTask(GarrisonBuildingTask.forAi(this.game, target,
        () => this.finishUnitScript(mission.instance, unit)));
      return;
    }
    const destination = this.game.createTarget(target, target.tile);
    const weapon = unit.attackTrait?.selectWeaponVersus(unit, destination, this.game, true);
    if (weapon) unit.unitOrderTrait.addTask(new AttackTask(this.game, destination, weapon, { force: true }));
  }

  private completeQuarryMission(mission: ScenarioQuarryMission, exceptUnit?: ScenarioUnit): void {
    this.quarryMissions.delete(mission.instance.id);
    if (mission.nativeBuildingTarget) mission.instance.missionTarget = undefined;
    const nextIndex = mission.actionIndex + 1;
    for (const member of this.quarryMembers(mission)) {
      if (member === exceptUnit) continue;
      member.unitOrderTrait.cancelAllTasks();
      member.unitOrderTrait.addTask(new WaitTicksTask(1));
      this.queueScriptStep(mission.instance, member, mission.script, nextIndex);
    }
  }

  private recordAircraftAttack(entry: Record<string, unknown>): void {
    this.aircraftAttackHistory.push(entry);
    if (this.aircraftAttackHistory.length > 128) this.aircraftAttackHistory.shift();
  }

  private forceFacing(unit: ScenarioUnit, facing: number): void {
    // TeamType Force Facing stores one of RA2's eight DirStruct facings, not
    // a web-renderer degree value.  RA2 facings increase clockwise while our
    // object direction increases counter-clockwise, matching the conversion
    // used for preplaced map technos in Game.createInitialMapTechnos().
    const direction = ((8 - (facing & 7)) % 8) * 45;
    // Infantry has no ROT rule (and therefore parses as zero degrees/tick).
    // A TurnTask for it can never advance and permanently blocks all later
    // player orders, which is visible on ALL05's opening Elite GI team.
    if (unit.rules.rot > 0) {
      unit.unitOrderTrait.addTask(new TurnTask(direction));
    } else {
      unit.direction = direction;
      unit.spinVelocity = 0;
    }
  }

  private runAssignedMissions(): void {
    for (const instance of this.instances.values()) {
      if (instance.nativeRetreat || instance.nativeDamageRegroup) continue;
      for (const unit of instance.scriptUnits) {
        const step = this.scriptProgress.get(unit.id);
        if (step?.actionType === ScenarioScriptActionType.AssignMission) {
          this.maintainAssignedMission(unit, step.actionParameter);
        }
      }
    }
  }

  private maintainAssignedMission(unit: ScenarioUnit, mission: number): void {
    if (!unit.isSpawned || unit.isDestroyed || !unit.unitOrderTrait.isIdle() || unit.attackTrait?.currentTarget) return;
    const guarding = mission === ScenarioMissionType.Guard || mission === ScenarioMissionType.AreaGuard;
    if (guarding && unit.guardMode && unit.guardArea && !!unit.guardArea.holdGround === (mission === ScenarioMissionType.Guard)) return;
    if (mission === ScenarioMissionType.Hunt && this.huntingUnits.has(unit)) return;
    this.assignMission(unit, mission);
  }

  private assignMission(unit: ScenarioUnit, mission: number): void {
    if (mission !== ScenarioMissionType.Guard && mission !== ScenarioMissionType.AreaGuard) {
      this.clearScenarioGuardHoldPosition(unit);
      this.pendingAiGuardAutoDeployments.delete(unit);
    }
    switch (mission) {
      case ScenarioMissionType.Attack:
      case ScenarioMissionType.AttackMove:
      case ScenarioMissionType.Ambush:
        this.queueAttack(unit, unit.owner);
        break;
      case ScenarioMissionType.Hunt:
        this.queueHunt(unit, unit.owner);
        break;
      case ScenarioMissionType.Unload:
        if (unit.transportTrait) unit.unitOrderTrait.addTask(new EvacuateTransportTask(this.game, false));
        break;
      case ScenarioMissionType.Sleep:
      case ScenarioMissionType.Harmless:
      case ScenarioMissionType.Wait:
        this.pendingAiGuardAutoDeployments.delete(unit);
        unit.unitOrderTrait.addTask(new WaitTicksTask(15));
        break;
      case ScenarioMissionType.Guard:
        unit.guardMode = true;
        unit.guardArea = { tile: unit.tile, onBridge: unit.onBridge, holdGround: true };
        this.scheduleAiGuardAutoDeployment(unit, 'guard');
        unit.unitOrderTrait.addTask(new WaitTicksTask(15));
        break;
      case ScenarioMissionType.AreaGuard:
        unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>((target) => {
          this.commenceScenarioAreaGuard(target);
        }));
        break;
      case ScenarioMissionType.Stop:
        this.pendingAiGuardAutoDeployments.delete(unit);
        unit.unitOrderTrait.cancelAllTasks();
        break;
      default:
        break;
    }
  }

  private commenceScenarioAreaGuard(unit: ScenarioUnit): void {
    unit.guardMode = true;
    unit.guardArea = { tile: unit.tile, onBridge: unit.onBridge };
    this.scheduleAiGuardAutoDeployment(unit, 'area-guard');
  }

  /** Clear only the campaign-authored stationary Guard marker. */
  private clearScenarioGuardHoldPosition(unit: ScenarioUnit): void {
    if (unit.guardArea?.holdGround) unit.resetGuardModeToIdle();
  }

  private getScriptedMoveOptions(
    unit: ScenarioUnit,
    destination: ScenarioTile,
    waypoint?: number,
    requireExactCell = false,
  ) {
    const origin = unit.tile;
    const startsOutside = this.map.isWithinBounds?.(origin) === false;
    const endsOutside = this.map.isWithinBounds?.(destination) === false;
    if (!startsOutside && !endsOutside) return undefined;
    return {
      allowOutsidePlayableArea: true,
      strictCloseEnough: requireExactCell,
      closeEnoughTiles: requireExactCell ? 0 : undefined,
      onEnterPlayableArea: startsOutside ? (from: Pick<ScenarioTile, 'rx' | 'ry'>, to: Pick<ScenarioTile, 'rx' | 'ry'>) => {
        this.recordMapEdgeTransition({
          kind: 'entry', tick: this.game.currentTick, unitId: unit.id, name: unit.name, waypoint,
          fromRx: origin.rx, fromRy: origin.ry, previousRx: from.rx, previousRy: from.ry,
          edgeRx: to.rx, edgeRy: to.ry,
        });
      } : undefined,
    };
  }

  private queueMove(
    instance: ScenarioTeamInstance,
    unit: ScenarioUnit,
    waypoint: number,
    attackMove: boolean,
    withdrawAtOutsideWaypoint: boolean,
    onComplete?: () => void,
  ): void {
    const tile = this.map.getTileAtWaypoint(waypoint);
    if (!tile) {
      onComplete?.();
      return;
    }
    if (!attackMove) this.prepareAiAutoDeployedUnitForMove(unit);
    if (this.recentlyUnloadedUnits.delete(unit)) this.alignUnloadedUnitToDestination(unit, tile, waypoint);
    const withdraw = withdrawAtOutsideWaypoint && this.map.isWithinBounds?.(tile) === false;
    const entering = isCampaignSessionFromGameOpts(this.game.gameOpts ?? {}) &&
      this.map.isWithinBounds?.(unit.tile) === false && this.map.isWithinBounds?.(tile) === true;
    const queueLeg = (target: ScenarioUnit): void => {
      const moveOptions = this.getScriptedMoveOptions(target, tile, waypoint, withdraw);
      target.unitOrderTrait.addTask(
        attackMove
          ? new AttackMoveTask(this.game, tile, false, moveOptions)
          : new MoveTask(this.game, tile, false, moveOptions),
      );
    };
    queueLeg(unit);
    if (!withdraw && !entering) {
      if (onComplete) unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>(onComplete));
      return;
    }
    const focus = [tile.rx * 256 + 128, tile.ry * 256 + 128, tile.z * 104] as const;
    const withinEntryWaypoint = (target: ScenarioUnit): boolean => {
      const position = target.position.worldPosition;
      const stray = this.game.rules.ini.getSection('General')?.getNumber('Stray', 2) ?? 2;
      const relativeHeight = target.tileElevation - (target.onBridge ? 4 : 0);
      const range = stray * (relativeHeight >= 2 ? 2 : 1) * 256;
      return this.map.isWithinBounds(target.tile) &&
        nativeTeamDistance([position.x, position.z, Coords.worldToTileHeight(position.y) * 104], focus) <= range;
    };
    const finishLeg = (member: ScenarioUnit): void => {
      if (!member.isSpawned || member.isDestroyed || instance.stopped || !instance.units.has(member)) return;
      // Coordinate_Move (0x006EBAD0) assigns the waypoint again while the
      // member is outside Stray and its locomotor destination has cleared.
      // An edge blocker can finish a best-effort path before first entry.
      if (withdraw ? member.tile !== tile : !withinEntryWaypoint(member)) {
        member.unitOrderTrait.addTask(new WaitTicksTask(GameSpeed.BASE_TICKS_PER_SECOND));
        queueLeg(member);
        member.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>(finishLeg));
        return;
      }
      if (!withdraw) {
        onComplete?.();
        return;
      }
      this.recordMapEdgeTransition({
        kind: 'exit', tick: this.game.currentTick, unitId: member.id, name: member.name, waypoint,
        fromRx: member.tile.rx, fromRy: member.tile.ry, targetRx: tile.rx, targetRy: tile.ry,
      });
      // Leaving the map is a silent TeamClass removal. Finish its script
      // participation here because DeleteTeamMembers cannot run unspawned.
      this.detachTeamMember(instance, member);
      this.game.unspawnObject(member);
      if (!instance.scriptUnits.size && !this.hasPendingRecruitmentForInstance(instance.id)) {
        this.completeInstance(instance.id);
      }
    };
    unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>(finishLeg));
  }

  /**
   * Move/Patrol ScriptType actions are issued once to the whole TeamClass.
   * Each member owns its own movement task, while the following script line
   * is released only after every surviving, spawned member has completed the
   * current leg. This is intentionally narrower than formation steering: it
   * preserves each locomotor's path and speed while restoring TeamClass
   * synchronization at authored waypoints.
   */
  private queueTeamWaypointMove(
    instance: ScenarioTeamInstance,
    script: ScenarioScriptType,
    actionIndex: number,
    waypoint: number,
    attackMove: boolean,
  ): void {
    const actionKey = `${script.id}:${actionIndex}`;
    let actions = this.teamWideScriptStates.get(instance);
    if (!actions) this.teamWideScriptStates.set(instance, actions = new Map());
    let state = actions.get(actionKey);
    if (!state) {
      state = {
        actionKey,
        completed: new Set(),
        continuationQueued: false,
        dispatched: new Set(),
        nextIndex: actionIndex + 1,
        script,
      };
      actions.set(actionKey, state);
    }
    if (state.continuationQueued) return;
    const members = [...instance.scriptUnits].filter(
      (member) => member.isSpawned && !member.isDestroyed && !state!.dispatched.has(member.id),
    );
    // Register the complete cohort before any no-destination completion can
    // synchronously touch the barrier.
    for (const member of members) state.dispatched.add(member.id);
    for (const member of members) {
      this.scriptProgress.set(member.id, {
        actionIndex,
        actionParameter: waypoint,
        actionType: attackMove
          ? ScenarioScriptActionType.PatrolToWaypoint
          : ScenarioScriptActionType.MoveToWaypoint,
        scriptId: script.id,
      });
      // Every member originally queued its own callback for this line. The
      // first callback to run takes ownership of the TeamClass mission and
      // replaces those duplicates with one independent move per member.
      member.unitOrderTrait.cancelAllTasks();
      this.prepareAiAutoDeployedUnitForMove(member);
      const nextAction = script.actions[actionIndex + 1];
      const withdrawAtOutsideWaypoint = !nextAction || nextAction.type === ScenarioScriptActionType.DeleteTeamMembers;
      this.queueMove(instance, member, waypoint, attackMove, withdrawAtOutsideWaypoint, () => {
        state!.completed.add(member.id);
        this.advanceTeamWideScript(instance, state!);
      });
    }
    this.advanceTeamWideScript(instance, state);
  }

  /**
   * ScriptType 22 (Escape to Shroud) makes every TeamClass member flee toward
   * the nearest cell which is still shrouded for the local player.  It is a
   * plain retreat mission: the unit neither attack-moves nor takes opportunity
   * fire on the way.  Scorched Earth's SOV02 helicopter evacuation and ALL07
   * submarine withdrawal both put DeleteTeamMembers immediately after this
   * line, so advancing the script without a real move makes the team vanish in
   * full view at its last combat position.
   */
  private queueMoveToShroud(
    instance: ScenarioTeamInstance,
    unit: ScenarioUnit,
    script: ScenarioScriptType,
    actionIndex: number,
    onComplete?: () => void,
  ): void {
    this.prepareAiAutoDeployedUnitForMove(unit);
    unit.resetGuardModeToIdle();
    unit.attackTrait?.cancelOpportunityFire?.();
    const destination = this.findShroudEscapeTile(unit);
    if (!destination) {
      this.recordShroudEscapeTransition({
        kind: 'no-destination',
        tick: this.game.currentTick,
        unitId: unit.id,
        name: unit.name,
        teamId: instance.definition.id,
        scriptId: script.id,
        actionIndex,
        fromRx: unit.tile.rx,
        fromRy: unit.tile.ry,
      });
      onComplete?.();
      return;
    }
    const move = new MoveTask(this.game, destination.tile, false);
    // MoveTask normally permits opportunity fire. Escape to Shroud explicitly
    // acts afraid and must not acquire or retaliate while withdrawing.
    move.preventOpportunityFire = true;
    this.recordShroudEscapeTransition({
      kind: 'start',
      tick: this.game.currentTick,
      unitId: unit.id,
      name: unit.name,
      teamId: instance.definition.id,
      scriptId: script.id,
      actionIndex,
      reason: destination.reason,
      fromRx: unit.tile.rx,
      fromRy: unit.tile.ry,
      toRx: destination.tile.rx,
      toRy: destination.tile.ry,
    });
    unit.unitOrderTrait.addTask(move);
    unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>((target) => {
      this.recordShroudEscapeTransition({
        kind: 'finish',
        tick: this.game.currentTick,
        unitId: target.id,
        name: target.name,
        teamId: instance.definition.id,
        scriptId: script.id,
        actionIndex,
        reason: destination.reason,
        result: target.moveTrait.lastMoveResult,
        rx: target.tile.rx,
        ry: target.tile.ry,
        toRx: destination.tile.rx,
        toRy: destination.tile.ry,
      });
      onComplete?.();
    }));
  }

  private queueTeamMoveToShroud(
    instance: ScenarioTeamInstance,
    script: ScenarioScriptType,
    actionIndex: number,
    actionParameter: number,
  ): void {
    const actionKey = `${script.id}:${actionIndex}`;
    let actions = this.teamWideScriptStates.get(instance);
    if (!actions) this.teamWideScriptStates.set(instance, actions = new Map());
    let state = actions.get(actionKey);
    if (!state) {
      state = {
        actionKey,
        completed: new Set(),
        continuationQueued: false,
        dispatched: new Set(),
        nextIndex: actionIndex + 1,
        script,
      };
      actions.set(actionKey, state);
    }
    if (state.continuationQueued) return;
    const members = [...instance.units].filter(
      (member) => member.isSpawned && !member.isDestroyed && !state!.dispatched.has(member.id),
    );
    // Register the full cohort before queuing a move: a no-destination member
    // can complete synchronously and must not release the barrier while later
    // members have not yet been recorded.
    for (const member of members) state.dispatched.add(member.id);
    for (const member of members) {
      instance.scriptUnits.add(member);
      this.scriptProgress.set(member.id, {
        actionIndex,
        actionParameter,
        actionType: ScenarioScriptActionType.MoveToShroud,
        scriptId: script.id,
      });
      // Drop any older per-member quarry/movement continuation before adding
      // the shared retreat. This includes a CallbackTask for this same line on
      // slower members and is why the dispatched set must be populated first.
      member.unitOrderTrait.cancelAllTasks();
      this.queueMoveToShroud(instance, member, script, actionIndex, () => {
        state!.completed.add(member.id);
        this.advanceTeamWideScript(instance, state!);
      });
    }
    this.advanceTeamWideScript(instance, state);
  }

  private advanceTeamWideScript(
    instance: ScenarioTeamInstance,
    state: ScenarioTeamWideScriptState,
  ): void {
    if (state.continuationQueued || instance.stopped || instance.nativeRetreat || instance.nativeDamageRegroup) return;
    if (state.nativeMovement && !this.updateNativeTeamMovement(instance, state, state.nativeMovement)) return;
    const membersById = new Map([...instance.units].map((member) => [member.id, member]));
    for (const id of state.dispatched) {
      const member = membersById.get(id);
      if (!member || (member.isSpawned && !member.isDestroyed)) continue;
      // Destroyed/limbo members cannot execute a queued continuation. Remove
      // them from ScriptType participation so the surviving cohort can close
      // the instance normally instead of retaining a ghost script member.
      instance.scriptUnits.delete(member);
      this.scriptProgress.delete(member.id);
      this.guardAreaWaits.delete(member);
      this.pendingAircraftAttacks.delete(member);
    }
    if ([...state.dispatched].some((id) => {
      const member = membersById.get(id);
      return member && member.isSpawned && !member.isDestroyed && !state.completed.has(id);
    })) return;
    state.continuationQueued = true;
    const actionIndex = state.nextIndex - 1;
    const action = state.script.actions[actionIndex];
    if (
      action?.type === ScenarioScriptActionType.MoveToWaypoint ||
      action?.type === ScenarioScriptActionType.PatrolToWaypoint
    ) {
      this.teamMovementBarriers.push({
        actionIndex,
        actionType: action.type,
        members: [...state.dispatched].flatMap((id) => {
          const member = membersById.get(id);
          return member && member.isSpawned && !member.isDestroyed
            ? [{ id, name: member.name, rx: member.tile.rx, ry: member.tile.ry }]
            : [];
        }),
        scriptId: state.script.id,
        teamId: instance.definition.id,
        tick: this.game.currentTick,
        waypoint: action.parameter,
      });
      if (this.teamMovementBarriers.length > 128) this.teamMovementBarriers.shift();
    }
    this.teamWideScriptStates.get(instance)?.delete(state.actionKey);
    state.onAdvance?.();
    for (const id of state.dispatched) {
      const member = membersById.get(id);
      if (!member || member.isDestroyed || !member.isSpawned) continue;
      this.queueScriptStep(instance, member, state.script, state.nextIndex);
    }
  }

  private queueNativeTeamRally(
    instance: ScenarioTeamInstance, unit: ScenarioUnit, script: ScenarioScriptType, index: number, regroup: boolean,
  ): void {
    if (this.teamWideScriptStates.get(instance)?.has(`${script.id}:${index}`)) return;
    const leader = this.findNativeTeamLeader(instance) ?? unit;
    const threat = this.nativeThreat!;
    const owner = leader.owner;
    const enemy = threat.getEnemy(owner);
    const world = (center?: { rx: number; ry: number }): readonly [number, number] => center
      ? [center.rx * 256 + 128, center.ry * 256 + 128] : [0, 0];
    const own = world(threat.getBaseCenter(owner));
    const opposite = enemy && world(threat.getBaseCenter(enemy));
    const safeDistance = this.game.rules.ini.getSection('General')?.getNumber('AISafeDistance', 20) ?? 20;
    const seed = nativeGatherSeed(own, opposite, [leader.position.worldPosition.x, leader.position.worldPosition.z],
      safeDistance, regroup, () => this.game.prng.generateRandomInt(0, 255));
    const tiles = this.game.map.tiles;
    // 0x6EF98A / 0x6EFC3A retain the Cell pointer even when FNPC returns
    // its zero CellStruct. No enemy base is the distinct early advance.
    const destination = seed && (this.findNativeTeamCell(leader, { rx: seed[0], ry: seed[1] }, true) ??
      tiles.getByMapCoords(0, 0) ?? tiles.getPlaceholderTile(0, 0));
    this.queueNativeTeamMovement(instance, script, index, destination);
  }

  private queueNativeTeamMovement(
    instance: ScenarioTeamInstance, script: ScenarioScriptType, index: number,
    destination?: ScenarioTile, building?: ScenarioBuilding,
  ): void {
    const key = `${script.id}:${index}`;
    let actions = this.teamWideScriptStates.get(instance);
    if (!actions) this.teamWideScriptStates.set(instance, actions = new Map());
    if (actions.has(key)) return;
    const state: ScenarioTeamWideScriptState = {
      actionKey: key, completed: new Set(), continuationQueued: false, dispatched: new Set(),
      nextIndex: index + 1, script,
    };
    actions.set(key, state);
    if (destination) {
      state.nativeMovement = { destination, building, moves: new Map() };
    } else {
      for (const member of instance.scriptUnits) {
        if (!member.isSpawned || member.isDestroyed) continue;
        state.dispatched.add(member.id);
        state.completed.add(member.id);
        member.unitOrderTrait.cancelAllTasks();
        this.scriptProgress.set(member.id, { actionIndex: index, actionParameter: script.actions[index].parameter,
          actionType: script.actions[index].type, scriptId: script.id });
      }
    }
    this.advanceTeamWideScript(instance, state);
  }

  /** TeamClass::Coordinate_Move (0x006EBAD0), shared by AIMD moves and gathers. */
  private updateNativeTeamMovement(
    instance: ScenarioTeamInstance, state: ScenarioTeamWideScriptState,
    { destination, building, moves }: ScenarioNativeTeamMovement,
  ): boolean {
    const members = [...instance.scriptUnits].filter(member => member.isSpawned && !member.isDestroyed);
    if (!members.length || instance.formingFromChangeTeam || this.unloadingInstances.has(instance.id)) return false;
    const actionIndex = state.nextIndex - 1;
    const action = state.script.actions[actionIndex];
    const relaxed = action.type === ScenarioScriptActionType.GatherAtEnemy || action.type === ScenarioScriptActionType.GatherAtBase;
    const offMapFocus = relaxed && destination.rx === 0 && destination.ry === 0;
    const general = this.game.rules.ini.getSection('General');
    const stray = general?.getNumber(relaxed ? 'RelaxedStray' : 'Stray', relaxed ? 3 : 2) ?? (relaxed ? 3 : 2);
    const nextIsWaypoint = state.script.actions[state.nextIndex]?.type === ScenarioScriptActionType.MoveToWaypoint;
    const goal = [destination.rx * 256 + 128, destination.ry * 256 + 128, destination.z * 104] as const;
    state.completed.clear();
    for (const member of members) {
      const inCombat = !!member.attackTrait?.currentTarget || member.unitOrderTrait.getCurrentTask() instanceof AttackTask;
      if (!state.dispatched.has(member.id)) {
        state.dispatched.add(member.id);
        if (!(instance.definition.aggressive && inCombat)) member.unitOrderTrait.cancelAllTasks();
        this.scriptProgress.set(member.id, { actionIndex, actionParameter: action.parameter,
          actionType: action.type, scriptId: state.script.id });
        if (building) this.scriptTargets.set(member.id, {
          id: building.id, name: building.name, owner: building.owner.scenarioHouseName ?? building.owner.country?.name,
          rx: building.tile.rx, ry: building.tile.ry, approachRx: destination.rx, approachRy: destination.ry,
        });
      }
      const relativeHeight = member.tileElevation - (member.onBridge ? 4 : 0);
      const maxDistance = stray * (relativeHeight >= 2 ? 2 : 1);
      const position = member.position.worldPosition;
      const distanceFromFocus = (point: { x: number; y: number; z: number }) =>
        nativeTeamDistance([point.x, point.z, Coords.worldToTileHeight(point.y) * 104], goal);
      const distance = distanceFromFocus(position);
      const aircraft = member.isAircraft();
      const needsTargetCell = aircraft && position.y > 0 && !nextIsWaypoint;
      const onTargetCell = member.tile === destination;
      const near = distance <= maxDistance * 256 && (relativeHeight >= 0 || nextIsWaypoint) &&
        (!needsTargetCell || onTargetCell);
      const move = moves.get(member);
      const hasDestination = !!move && !move.isCancelling() && member.unitOrderTrait.getTasks().includes(move);
      if (near) {
        if (hasDestination && member.moveTrait.moveState === MoveState.Idle &&
            !member.moveTrait.currentWaypoint && !inCombat) move.cancel();
        if (!hasDestination || aircraft && onTargetCell || member.rules.balloonHover && distance < maxDistance * 256) {
          state.completed.add(member.id);
        }
        continue;
      }
      if (instance.definition.aggressive && inCombat) {
        state.completed.add(member.id);
        continue;
      }
      if (hasDestination) continue;
      this.prepareAiAutoDeployedUnitForMove(member);
      member.resetGuardModeToIdle();
      // Native Coordinate_Move keeps its dummy Cell focus pending when no
      // path can end there. A MoveTask would substitute a playable edge cell.
      if (offMapFocus) continue;
      const nextMove = new MoveTask(this.game, destination, false, {
        closeEnoughTiles: needsTargetCell ? 0 : maxDistance,
        closeEnoughLocation: (point, cell) => (!needsTargetCell || cell === destination) &&
          distanceFromFocus(point) <= maxDistance * 256,
        strictCloseEnough: true,
      });
      member.unitOrderTrait.addTask(nextMove);
      moves.set(member, nextMove);
    }
    return true;
  }

  private runTeamWideScriptBarriers(): void {
    for (const instance of this.instances.values()) {
      for (const state of [...(this.teamWideScriptStates.get(instance)?.values() ?? [])]) {
        this.advanceTeamWideScript(instance, state);
      }
    }
  }

  private findShroudEscapeTile(
    unit: ScenarioUnit,
  ): { reason: 'map-edge' | 'shroud'; tile: ScenarioTile } | undefined {
    const tiles = this.game.map.tiles;
    const mapSize = tiles.getMapSize();
    const maxDistance = Math.max(mapSize.width, mapSize.height);
    const shroud = this.game.localPlayer
      ? this.game.mapShroudTrait.getPlayerShroud(this.game.localPlayer)
      : undefined;
    let isReachable: (candidate: ScenarioTile) => boolean;
    if (unit.rules.movementZone === MovementZone.Fly || unit.rules.speedType === undefined) {
      isReachable = () => true;
    } else {
      const islands = this.game.map.terrain.getIslandIdMap(unit.rules.speedType, unit.isInfantry());
      const originIsland = islands.get(unit.tile, unit.onBridge);
      if (originIsland === undefined) return undefined;
      isReachable = (candidate) => islands.get(candidate, false) === originIsland;
    }
    const find = (predicate: (candidate: ScenarioTile) => boolean): ScenarioTile | undefined =>
      new RadialTileFinder(
        tiles,
        this.game.map.mapBounds,
        unit.tile,
        { width: 1, height: 1 },
        0,
        maxDistance,
        (candidate) => isReachable(candidate) && predicate(candidate),
      ).getNextTile();
    const shroudedTile = shroud && find((candidate) => shroud.isShrouded(candidate, 0));
    if (shroudedTile) return { reason: 'shroud', tile: shroudedTile };
    // A completely explored map has no literal shroud destination. Native
    // escape teams still need to leave instead of blocking forever; use the
    // nearest reachable boundary cell as the deterministic off-map fallback.
    const boundaryTile = find((candidate) => this.isMapBoundaryTile(candidate));
    return boundaryTile ? { reason: 'map-edge', tile: boundaryTile } : undefined;
  }

  private recordShroudEscapeTransition(diagnostic: Record<string, unknown>): void {
    this.shroudEscapeTransitions.push(diagnostic);
    if (this.shroudEscapeTransitions.length > 64) this.shroudEscapeTransitions.shift();
  }

  private isMapBoundaryTile(tile: ScenarioTile): boolean {
    return [
      TileDirection.Top,
      TileDirection.TopLeft,
      TileDirection.TopRight,
      TileDirection.Left,
      TileDirection.Right,
      TileDirection.BottomLeft,
      TileDirection.Bottom,
      TileDirection.BottomRight,
    ].some((direction) => {
      const neighbour = this.game.map.tiles.getNeighbourTile(tile, direction);
      return !neighbour || !this.game.map.mapBounds.isWithinBounds(neighbour);
    });
  }

  private recordMapEdgeTransition(diagnostic: Record<string, unknown>): void {
    this.mapEdgeTransitions.push(diagnostic);
    if (this.mapEdgeTransitions.length > 64) this.mapEdgeTransitions.shift();
  }

  /**
   * Landing craft can stop with their generic passenger exit facing a tiny
   * coastal island instead of the mainland selected by the team's next
   * waypoint.  RA2's scripted landing chooses the shore-facing exit.  Repair
   * that choice once, immediately after a campaign passenger unloads, without
   * changing ordinary movement or player-controlled transports.
   */
  private alignUnloadedUnitToDestination(unit: ScenarioUnit, destination: ScenarioTile, waypoint: number): void {
    const diagnostic: Record<string, unknown> = {
      stage: 'align', unitId: unit.id, name: unit.name, fromRx: unit.tile.rx, fromRy: unit.tile.ry,
      waypoint, destinationRx: destination.rx, destinationRy: destination.ry,
    };
    if (unit.isAircraft() || unit.rules.speedType === undefined) {
      diagnostic.result = 'unsupported';
      this.recordLandingAlignment(diagnostic);
      return;
    }
    const terrain = this.game.map.terrain;
    const islands = terrain.getIslandIdMap(unit.rules.speedType, unit.isInfantry());
    const currentIsland = islands.get(unit.tile, false);
    diagnostic.currentIsland = currentIsland;
    if (currentIsland === undefined) {
      diagnostic.result = 'missing-current-island';
      this.recordLandingAlignment(diagnostic);
      return;
    }

    let targetIsland = islands.get(destination, false);
    if (targetIsland === undefined) {
      const nearbyDestination = new RadialTileFinder(
        this.game.map.tiles,
        this.game.map.mapBounds,
        destination,
        { width: 1, height: 1 },
        1,
        15,
        (candidate) =>
          terrain.getPassableSpeed(candidate, unit.rules.speedType, unit.isInfantry(), false, [unit]) > 0 &&
          islands.get(candidate, false) !== undefined,
      ).getNextTile();
      targetIsland = nearbyDestination ? islands.get(nearbyDestination, false) : undefined;
      diagnostic.nearbyDestination = nearbyDestination ? { rx: nearbyDestination.rx, ry: nearbyDestination.ry } : undefined;
    }
    diagnostic.targetIsland = targetIsland;
    if (targetIsland === undefined || targetIsland === currentIsland) {
      diagnostic.result = targetIsland === currentIsland ? 'already-connected' : 'missing-target-island';
      this.recordLandingAlignment(diagnostic);
      return;
    }

    const landingTile = new RadialTileFinder(
      this.game.map.tiles,
      this.game.map.mapBounds,
      unit.tile,
      { width: 1, height: 1 },
      1,
      12,
      (candidate) =>
        islands.get(candidate, false) === targetIsland &&
        terrain.getPassableSpeed(candidate, unit.rules.speedType, unit.isInfantry(), false, [unit]) > 0 &&
        !terrain.findObstacles({ tile: candidate, onBridge: undefined }, unit).length,
    ).getNextTile();
    diagnostic.landingTile = landingTile ? { rx: landingTile.rx, ry: landingTile.ry } : undefined;
    diagnostic.result = landingTile ? 'realigned' : 'no-nearby-target-island';
    this.recordLandingAlignment(diagnostic);
    if (landingTile) unit.moveTrait.teleportUnitToTile(landingTile, undefined, false, false, this.game);
  }

  private recordLandingAlignment(diagnostic: Record<string, unknown>): void {
    this.landingAlignments.push(diagnostic);
    if (this.landingAlignments.length > 64) this.landingAlignments.shift();
  }

  private replaceTeamInstance(instance: ScenarioTeamInstance, replacement: ScenarioTeamType): void {
    const owner = instance.owner;
    const taskForce = this.map.getScenarioTaskForce(replacement.taskForceId);
    if (!owner || !taskForce || !this.map.getScenarioScript(replacement.scriptId)) return;
    // TeamClass::AI case 18 (0x006E96BD) constructs a fresh TeamClass and
    // transfers each old member through Remove_Member and Add_Member.
    const next = this.createInstance(replacement, owner, []);
    const accepted = new Map<string, number>();
    for (const member of [...instance.units].reverse()) {
      this.detachTeamMember(instance, member);
      if (member.isDestroyed) continue;
      member.unitOrderTrait.cancelAllTasks();
      member.attackTrait?.cancelOpportunityFire?.();
      this.pendingAiGuardAutoDeployments.delete(member);
      if (!member.isSpawned) continue;
      member.unitOrderTrait.clearOrders?.();
      member.resetGuardModeToIdle();
      const slot = taskForce.entries.find(({ objectName }) => objectName === member.name);
      const count = accepted.get(member.name) ?? 0;
      // Group is a Recruit search filter. Direct Add_Member checks the
      // first TaskForce slot of this object type after leaving the old team.
      if (member.owner !== owner || !slot || slot.count <= count || !this.canAddTeamMember(replacement, member)) continue;
      accepted.set(member.name, count + 1);
      next.units.add(member);
      this.registerMember(next, member);
      this.attachTeamTag(next, member);
    }
    this.releaseInstance(instance.id);
    const members = [...next.units];
    if (this.getMissingTaskForceCounts(replacement, members).size) {
      next.formingFromChangeTeam = true;
      this.addRecruitmentRequest(replacement, owner, members, undefined, 'augment-recruiter', next.id);
    } else {
      this.activateChangedTeam(next);
    }
  }

  private activateChangedTeam(instance: ScenarioTeamInstance): void {
    instance.formingFromChangeTeam = undefined;
    instance.nativeRosterSize = instance.units.size;
    for (const member of instance.units) {
      if (!member.isSpawned || member.isDestroyed) continue;
      this.cancelVehicleFactoryPost(member);
      instance.scriptUnits.add(member);
      member.unitOrderTrait.addTask(new WaitTicksTask(1));
    }
    this.runScript(instance);
  }

  private isInstanceLeader(instance: ScenarioTeamInstance, unit: ScenarioUnit): boolean {
    return [...instance.units].find((candidate) => candidate.isSpawned && !candidate.isDestroyed) === unit;
  }

  private getTransportVacancies(unit: ScenarioUnit): number {
    return (unit.rules.passengers ?? 0) - (unit.transportTrait?.units.length ?? 0);
  }

  /** Opcode 14 loads the team, one foot at a time into the first transport with space. */
  private loadTeamTransport(instance: ScenarioTeamInstance, unit: ScenarioUnit): boolean {
    const taskForce = this.map.getScenarioTaskForce?.(instance.definition.taskForceId);
    const airTransport = !!taskForce?.entries.some(({ objectName }) =>
      this.game.rules.hasObject(objectName, ObjectType.Aircraft) &&
      this.game.rules.getObject(objectName, ObjectType.Aircraft).passengers > 0);
    const joined = [...instance.units].reverse().filter((member) => member.isSpawned && !member.isDestroyed);
    const transport = joined.find((member) =>
      (airTransport ? member.isAircraft() : member.isVehicle()) &&
      member.transportTrait && this.getTransportVacancies(member) > 0);
    this.finishLoadedPassengerScripts(instance);
    if (!transport) return false;
    // A pending Recruiter can already have formed the carrier. Its reserved
    // payload needs to join the active formation before the carrier departs.
    if (this.hasPendingRecruitmentForInstance(instance.id)) return true;
    if (transport.transportTrait!.loadQueue.length) return true;
    const payload = joined.filter((member) => member !== transport && instance.scriptUnits.has(member));
    if (!payload.length) {
      if (instance.definition.transportsReturnOnUnload) this.transportOrigins.set(transport, transport.tile);
      return false;
    }
    if (payload.some((member) => member.unitOrderTrait.getTasks().some((task) =>
      task instanceof EnterTransportTask && !task.isCancelling()))) return true;
    const passenger = payload[0];
    // Do_Load clears the next passenger's current target when it queues Enter
    // (0x006ED492). Let the carrier poll this even when the passenger's attack
    // task is still blocking its own ScriptType callback.
    const attack = passenger.unitOrderTrait.getCurrentTask?.();
    if (attack instanceof AttackTask) attack.cancel();
    passenger.attackTrait?.cancelOpportunityFire?.();
    if (passenger === unit) {
      this.prepareAiAutoDeployedUnitForMove(passenger);
      passenger.unitOrderTrait.addTask(new EnterTransportTask(this.game, transport));
    }
    return true;
  }

  private queueUnload(
    instance: ScenarioTeamInstance,
    transport: ScenarioUnit,
    policy: ScenarioUnloadPolicy,
    continuation?: { script: ScenarioScriptType; index: number },
  ): void {
    if (!transport.transportTrait) {
      if (continuation) this.queueScriptStep(instance, transport, continuation.script, continuation.index);
      return;
    }
    const passengers = [...transport.transportTrait.units];
    if (!scenarioUnloadKeepsUnits(policy)) {
      for (const passenger of passengers) this.pendingTeamRemoval.set(passenger, instance.id);
    }
    const onPassengerUnloaded = (passenger: EvacTransportedUnit) => {
      if (this.isScenarioUnit(passenger)) {
        this.recentlyUnloadedUnits.add(passenger);
        this.recordLandingAlignment({
          stage: 'unloaded', unitId: (passenger as ScenarioUnit).id, name: passenger.name,
          rx: passenger.tile.rx, ry: passenger.tile.ry,
        });
      }
    };
    this.unloadingInstances.set(instance.id, (this.unloadingInstances.get(instance.id) ?? 0) + 1);
    const finishUnload = () => {
      if (transport.transportTrait?.units.length) {
        // Mission_Unload keeps a passenger aboard on a refused exit. Script
        // action 8 waits for the entire hold before it releases Team members.
        queueEvacuation();
        return;
      }
      const continuingUnits: ScenarioUnit[] = [];
      if (!scenarioUnloadKeepsUnits(policy)) {
        for (const passenger of passengers) this.detachTeamMember(instance, passenger);
      } else {
        for (const passenger of passengers) {
          if (!instance.units.has(passenger) || !passenger.isSpawned || passenger.isDestroyed) continue;
          instance.scriptUnits.add(passenger);
          continuingUnits.push(passenger);
        }
      }
      if (!scenarioUnloadKeepsTransports(policy)) {
        this.detachTeamMember(instance, transport);
        if (instance.definition.transportsReturnOnUnload) {
          const origin = this.transportOrigins.get(transport);
          if (origin && transport.isSpawned && !transport.isDestroyed)
            transport.unitOrderTrait.addTask(new MoveTask(this.game, origin, false, this.getScriptedMoveOptions(transport, origin)));
        }
      } else continuingUnits.push(transport);
      const remaining = (this.unloadingInstances.get(instance.id) ?? 1) - 1;
      if (remaining > 0) this.unloadingInstances.set(instance.id, remaining);
      else this.unloadingInstances.delete(instance.id);
      if (continuation)
        for (const unit of continuingUnits)
          this.queueScriptStep(instance, unit, continuation.script, continuation.index);
      if (!instance.scriptUnits.size && !this.hasPendingRecruitmentForInstance(instance.id)) {
        this.completeInstance(instance.id);
      }
    };
    const queueEvacuation = () => {
      const unload = new EvacuateTransportTask(this.game, true, onPassengerUnloaded);
      unload.forceEvac();
      transport.unitOrderTrait.addTask(unload);
      transport.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>(finishUnload));
    };
    queueEvacuation();
  }

  private queueTeamBuildingEntry(
    instance: ScenarioTeamInstance,
    script: ScenarioScriptType,
    index: number,
    action: ScenarioBuildingEntry,
  ): void {
    for (const member of [...instance.scriptUnits]) {
      if (member.isDestroyed || !member.isSpawned) continue;
      const target = this.findScriptBuildingEntry(member, action);
      // Enter moves immediately replace the member's mission. A member that
      // could not enter remains in the Team to execute the next script line.
      member.unitOrderTrait.cancelAllTasks();
      if (target) {
        this.detachTeamMember(instance, member);
        this.issueScriptBuildingEntry(member, target, action);
      } else {
        this.buildingEntrySeeks.delete(member);
        member.unitOrderTrait.addTask(new WaitTicksTask(1));
        this.queueScriptStep(instance, member, script, index + 1);
      }
    }
    if (!instance.scriptUnits.size && !this.hasPendingRecruitmentForInstance(instance.id)) {
      this.completeInstance(instance.id);
    }
  }

  private findScriptBuildingEntry(unit: ScenarioUnit, action: ScenarioBuildingEntry): ScenarioBuilding | undefined {
    const ownGarrison = action === ScenarioScriptActionType.EnterBattleBunker;
    const mapGarrison = action === ScenarioScriptActionType.EnterNearestOccupiableBuilding;
    const players = mapGarrison ? this.game.getAllPlayers() : [unit.owner];
    const origin = unit.position.worldPosition;
    const nativeOrigin = ownGarrison || mapGarrison ? this.nativeRescueObjectCoords(unit) : undefined;
    const candidates = players.flatMap((owner) => owner.getOwnedObjects())
      .filter((target) => target.isSpawned && !target.isDestroyed && target.isBuilding());
    let chosen: ScenarioBuilding | undefined;
    let bestDistance = Infinity;
    // Script 63 walks House+E0 from its last entry, including recently
    // transferred buildings. Script 64 walks the global building registry.
    const ordered = ownGarrison ? candidates.reverse() : candidates.sort((left, right) => right.id - left.id);
    for (const candidate of ordered) {
      if (!this.canEnterScriptBuilding(unit, candidate, action)) continue;
      const point = candidate.position.worldPosition;
      // ObjectPosition already incorporates the building's foundation centre.
      const distance = nativeOrigin ? nativeTeamDistance(nativeOrigin, this.nativeRescueObjectCoords(candidate)) :
        Math.round(Math.hypot(point.x - origin.x, (point.y - origin.y) / Coords.zScale, point.z - origin.z));
      if (distance < bestDistance) {
        chosen = candidate;
        bestDistance = distance;
      }
    }
    return chosen;
  }

  private canEnterScriptBuilding(
    unit: ScenarioUnit,
    building: ScenarioBuilding,
    action: ScenarioBuildingEntry,
  ): boolean {
    switch (action) {
      case ScenarioScriptActionType.EnterGrinder:
        return !!building.rules.grinding && (unit.isInfantry() || unit.isVehicle());
      case ScenarioScriptActionType.EnterTankBunker:
        return !!building.rules.bunker && !!building.dockTrait?.isValidUnitForDock(unit) &&
          building.dockTrait.getAvailableDockCount() > 0 && !building.warpedOutTrait?.isActive();
      case ScenarioScriptActionType.EnterBioReactor:
        return !building.warpedOutTrait?.isActive() && !!building.transportTrait?.unitFitsInside(unit) &&
          ((unit.isInfantry() && !!building.rules.infantryAbsorb) || (unit.isVehicle() && !!building.rules.unitAbsorb));
      case ScenarioScriptActionType.EnterBattleBunker:
        // House+E0 only contains CanBeOccupied structures with TechLevel > -1.
        return building.owner === unit.owner && building.rules.techLevel > -1 &&
          canGarrisonBuilding(unit, building, this.map);
      case ScenarioScriptActionType.EnterNearestOccupiableBuilding:
        return canGarrisonBuilding(unit, building, this.map);
    }
  }

  private issueScriptBuildingEntry(unit: ScenarioUnit, target: ScenarioBuilding, action: ScenarioBuildingEntry): void {
    this.prepareAiAutoDeployedUnitForMove(unit);
    switch (action) {
      case ScenarioScriptActionType.EnterGrinder:
        unit.unitOrderTrait.addTask(new EnterRecyclerTask(this.game, target, true));
        break;
      case ScenarioScriptActionType.EnterTankBunker:
        unit.unitOrderTrait.addTask(new MoveToDockTask(this.game, target));
        break;
      case ScenarioScriptActionType.EnterBioReactor:
        this.buildingEntrySeeks.set(unit, { action });
        unit.unitOrderTrait.addTask(new EnterTransportTask(this.game, target));
        break;
      case ScenarioScriptActionType.EnterBattleBunker:
      case ScenarioScriptActionType.EnterNearestOccupiableBuilding: {
        const seek: ScenarioBuildingSeek = { action };
        this.buildingEntrySeeks.set(unit, seek);
        unit.unitOrderTrait.addTask(GarrisonBuildingTask.forAi(this.game, target, () => {
          if (this.buildingEntrySeeks.get(unit) !== seek) return;
          if (unit.owner.scenarioPlayerControl || !unit.owner.isAi) this.buildingEntrySeeks.delete(unit);
          else seek.enteredGarrison = true;
        }, action === ScenarioScriptActionType.EnterBattleBunker ? () => target.owner === unit.owner : undefined));
        break;
      }
    }
  }

  private runBuildingEntrySeeks(): void {
    for (const [unit, seek] of this.buildingEntrySeeks) {
      const { action } = seek;
      if (unit.isDestroyed) {
        this.buildingEntrySeeks.delete(unit);
      } else if (!unit.isSpawned) {
        if (action === ScenarioScriptActionType.EnterBioReactor) this.buildingEntrySeeks.delete(unit);
      } else {
        // A building, including its occupants, can change Houses while
        // occupied. Native ejection clears the latch for its human owner.
        if (seek.enteredGarrison) {
          seek.enteredGarrison = false;
          if (unit.owner.scenarioPlayerControl || !unit.owner.isAi) {
            this.buildingEntrySeeks.delete(unit);
            continue;
          }
        }
        if (!unit.unitOrderTrait.isIdle() || this.huntingUnits.has(unit)) continue;
        const target = this.findScriptBuildingEntry(unit, action);
        if (target) this.issueScriptBuildingEntry(unit, target, action);
        else this.buildingEntrySeeks.delete(unit);
      }
    }
  }

  private detachTeamMember(instance: ScenarioTeamInstance, unit: ScenarioUnit,
    receivingHouse?: Pick<ScenarioPlayer, 'scenarioPlayerControl'>): void {
    this.detachTeamTag(instance, unit, receivingHouse);
    instance.units.delete(unit);
    instance.scriptUnits.delete(unit);
    if (this.pendingTeamRemoval.get(unit) === instance.id) this.pendingTeamRemoval.delete(unit);
    this.assignedUnits.delete(unit);
    this.memberInstanceByUnit.delete(unit);
    this.clearUnitScriptMission(unit);
    instance.nativeRetreat?.ordered.delete(unit);
    instance.nativeDamageRegroup?.paused.delete(unit);
  }

  private clearUnitScriptMission(unit: ScenarioUnit): void {
    this.scriptProgress.delete(unit.id);
    this.pendingScriptSteps.delete(unit);
    this.guardAreaWaits.delete(unit);
    this.waypointEngineerTargets.delete(unit);
    this.pendingAircraftAttacks.delete(unit);
    this.scriptTargets.delete(unit.id);
    this.buildingEntrySeeks.delete(unit);
    this.huntingUnits.delete(unit);
  }

  private finishUnitScript(instance: ScenarioTeamInstance, unit: ScenarioUnit): void {
    instance.scriptUnits.delete(unit);
    this.scriptProgress.delete(unit.id);
    this.pendingScriptSteps.delete(unit);
    this.guardAreaWaits.delete(unit);
    this.waypointEngineerTargets.delete(unit);
    // A TeamClass dissolves after every member reaches the end of its script.
    // The members keep their final mission, but are no longer reserved by the
    // old TeamType.  SOV02 relies on this to recruit every empty landing craft
    // into the separate transport-withdrawal team.
    // Full=no Recruiter TeamClasses can launch their first member while the
    // factory is still building the remainder of the TaskForce.  Reaching a
    // terminal mission (notably ALL06's AssignMission Hunt) removes that unit
    // from ScriptType execution, but must not dissolve the TeamClass and
    // cancel its bound missing-member request.  Keep the shell alive so each
    // later factory member joins this exact instance and starts the script.
    if (!instance.scriptUnits.size && !this.hasPendingRecruitmentForInstance(instance.id)) {
      this.completeInstance(instance.id);
    }
  }

  private hasPendingRecruitmentForInstance(instanceId: number): boolean {
    return this.recruitmentRequests.some(
      (request) => request.instanceId === instanceId && request.remainingByName.size > 0,
    );
  }

  private completeInstance(id: number): void {
    const instance = this.instances.get(id);
    if (!instance) return;
    instance.stopped = true;
    this.unregisterTeamTag(instance);
    for (const unit of instance.units) {
      // AreTeamMembersRecruitable protects members while their TeamClass is
      // live. Once every script member has finished, that TeamClass no longer
      // exists and surviving members must be available to later CreateTeam
      // actions (for example, unloaded transports and follow-up handoff teams).
      this.assignedUnits.delete(unit);
      this.memberInstanceByUnit.delete(unit);
      this.scriptProgress.delete(unit.id);
      this.pendingScriptSteps.delete(unit);
      this.guardAreaWaits.delete(unit);
      this.pendingAircraftAttacks.delete(unit);
    }
    this.instances.delete(id);
    this.quarryMissions.delete(id);
    this.cancelRecruitmentRequestsForInstance(id);
    const ids = this.instancesByDefinition.get(instance.definition.id);
    ids?.delete(id);
    if (!ids?.size) this.instancesByDefinition.delete(instance.definition.id);
    this.registerAiTriggerTeamOutcome(instance.definition.id, instance.aiSucceeded);
  }

  private registerTeamTag(instance: ScenarioTeamInstance): void {
    for (const unit of instance.units) this.attachTeamTag(instance, unit);
  }

  private attachTeamTag(instance: ScenarioTeamInstance, unit: ScenarioUnit): void {
    const tagId = instance.definition.tagId;
    // TeamClass::Add_Member at 0x006EA582 tests the unit type's passenger capacity.
    if (!tagId || (instance.definition.onTransOnly && !(unit.rules.passengers > 0))) return;
    this.game.triggers.attachTargetToTag(tagId, unit);
    this.teamTagByUnit.set(unit, tagId);
  }

  private unregisterTeamTag(instance: ScenarioTeamInstance): void {
    for (const unit of instance.units) this.detachTeamTag(instance, unit);
  }

  private detachTeamTag(instance: ScenarioTeamInstance, unit: ScenarioUnit,
    owner: Pick<ScenarioPlayer, 'scenarioPlayerControl'> = unit.owner): void {
    const tagId = instance.definition.tagId;
    if (!tagId || this.teamTagByUnit.get(unit) !== tagId) return;
    // Westwood's TeamClass::Remove deliberately keeps the TeamType trigger on
    // PlayerControl members that break away from a reinforcement team. ALL05
    // changes Tanya to the human-controlled Tanya House before her short idle
    // team dissolves, so her later death must still reach "Tanya Dies". The
    // same rule covers every campaign critical unit handed to a player.
    if (owner.scenarioPlayerControl) return;
    this.game.triggers.detachTargetFromTag(tagId, unit);
    this.teamTagByUnit.delete(unit);
  }

  private finishLoadedPassengerScripts(instance: ScenarioTeamInstance): void {
    // Once loaded, passengers follow the carrier's remaining TeamType script.
    // Their queued per-unit continuation cannot run while they are in limbo;
    // remove it from the active script set so it also cannot replay after a
    // later unload.  Unload policies explicitly add passengers back when the
    // source script says they should continue on foot.
    for (const transport of instance.units) {
      for (const passenger of transport.transportTrait?.units ?? []) {
        instance.scriptUnits.delete(passenger);
        this.scriptProgress.delete(passenger.id);
        this.guardAreaWaits.delete(passenger);
        this.pendingAircraftAttacks.delete(passenger);
      }
    }
  }

  private ironCurtainTeam(
    instance: ScenarioTeamInstance,
    nextAction?: ScenarioScriptAction,
    mayFire = true,
  ): IronCurtainTeamResult {
    const target = this.findNativeTeamLeader(instance);
    const owner = target?.owner;
    const declarations = this.game.rules.superWeaponRules;
    const curtainName = declarations && [...declarations]
      .find(([, rules]) => rules.type === SuperWeaponType.IronCurtain)?.[0];
    const superWeapon = owner?.superWeaponsTrait?.getAll().find((candidate) =>
      candidate.rules.type === SuperWeaponType.IronCurtain && (!declarations || candidate.name === curtainName));
    const targetTile = target && this.getTeamCenterTile(instance);
    const step = owner ? this.getTeamSuperStep(owner, superWeapon) : 'skipped';
    // A follower can reach action 55 before the TeamClass leader in the same
    // tick. Keep it on the barrier while Ready so only the leader consumes the
    // charge; after that it observes the reset, skips, and joins the next line.
    const result = step === 'fired' ? (targetTile ? (mayFire ? 'fired' : 'waiting') : 'skipped') : step;
    if (result === 'fired' && targetTile && owner) {
      // Script action 55 is an ordinary Iron Curtain launch, not a direct
      // invulnerability flag. Going through the shared trait consumes the
      // charge, schedules the real area effect, and emits the normal FX/events.
      this.game.traits.get(SuperWeaponsTrait).activateSuperWeapon(
        SuperWeaponType.IronCurtain,
        owner,
        this.game,
        targetTile,
        undefined,
        curtainName,
      );
    }
    // One leader record per evaluation is enough for deterministic evidence;
    // followers merely participate in the barrier.
    if (mayFire) this.ironCurtainAttempts.push({
      fired: result === 'fired',
      owner: owner?.scenarioHouseName ?? owner?.country?.name,
      nextActionParameter: nextAction?.parameter,
      nextActionType: nextAction?.type,
      result,
      status: superWeapon?.status,
      targetId: target?.id,
      targetRx: targetTile?.rx,
      targetRy: targetTile?.ry,
      teamId: instance.definition?.id,
      tick: this.game.currentTick,
    });
    if (this.ironCurtainAttempts.length > 200) this.ironCurtainAttempts.shift();
    return result;
  }

  private getTeamCenterTile(instance: ScenarioTeamInstance): ScenarioTile | undefined {
    return this.findTeamCenter([...instance.units], instance.definition.guardSlower)?.zone;
  }

  private getTeamSuperStep(owner: ScenarioPlayer, weapon?: ScenarioSuperCharge): IronCurtainTeamResult {
    if (!weapon) return 'skipped';
    const fullPower = owner.powerTrait?.hasFullPower?.() ?? this.getPowerSurplus(owner) >= 0;
    if (weapon.status === SuperWeaponStatus.Ready && fullPower) return 'fired';
    const recharge = weapon.fullRechargeTicks ?? weapon.rechargeTicks ?? 0;
    const threshold = this.game.rules.general.aiMinorSuperReadyPercent;
    return recharge > 0 && (weapon.chargeTicks ?? Infinity) / recharge <= 1 - Math.fround(threshold) ? 'waiting' : 'skipped';
  }

  private runTeamChronoshifts(): void {
    const tick = this.game.currentTick;
    for (const [instance, step] of this.teamChronoshifts) {
      if (instance.stopped || instance.nativeRetreat ||
        (instance.scriptAttachment && instance.scriptAttachment.script !== step.script)) {
        this.teamChronoshifts.delete(instance);
        continue;
      }
      if (instance.nativeDamageRegroup) continue;
      if (step.advanceAtTick === undefined) {
        const result = this.chronoshiftTeam(instance, step);
        if (result === 'waiting') continue;
        // TeamClass marks its ScriptClass for advancement even on a skip.
        // The launch clears ordinary unit orders as its members teleport, so
        // the TeamClass must own the continuation until those members return.
        step.advanceAtTick = tick + 1;
        continue;
      }
      if (tick < step.advanceAtTick || step.transferCandidates?.some(unit =>
        instance.scriptUnits.has(unit) && unit.isSpawned && !unit.isDestroyed && unit.warpedOutTrait?.isActive())) continue;
      this.teamChronoshifts.delete(instance);
      for (const unit of instance.scriptUnits) {
        if (unit.isSpawned && !unit.isDestroyed) this.queueScriptStep(instance, unit, step.script, step.index + 1);
      }
    }
  }

  private chronoshiftTeam(instance: ScenarioTeamInstance, step: ScenarioTeamChronoshift): IronCurtainTeamResult {
    const leader = this.findNativeTeamLeader(instance);
    if (!leader) return 'skipped';
    const owner = leader.owner;
    const rules = this.game.rules.superWeaponRules;
    if (!rules) return 'skipped';
    const declarations = [...rules].reverse();
    const sphereDeclaration = declarations.find(([, definition]) => definition.type === SuperWeaponType.ChronoSphere);
    const warp = declarations.find(([, definition]) => definition.type === SuperWeaponType.ChronoWarp)?.[1];
    if (!sphereDeclaration || !warp) return 'skipped';
    const sphere = owner.superWeaponsTrait?.getAll().find((weapon) => weapon.name === sphereDeclaration[0]);
    const charge = this.getTeamSuperStep(owner, sphere);
    if (!sphere || charge !== 'fired') return charge;
    const action = step.script.actions[step.index];
    const onlyRival = instance.definition.onlyTargetHouseEnemy;
    const target = action.type === ScenarioScriptActionType.ChronoAttackEnemyBuilding
      ? this.findNativeScriptBuilding(leader, this.createBuildingTargetSelector(action.parameter), false, onlyRival)
      : this.findNativeQuarryTarget(leader, action.parameter, onlyRival);
    const source = this.getTeamCenterTile(instance);
    if (!target || !source) return 'skipped';
    const destination = target.isBuilding() ? target.centerTile : target.tile;
    if (!this.game.traits.get(SuperWeaponsTrait).activateChronoshift(sphere, warp, owner, this.game, source, destination)) {
      return 'skipped';
    }
    // The effect freezes its targets at the start of the next tick. Record
    // the members who can be affected, excluding units already warped out.
    step.transferCandidates = [...instance.scriptUnits].filter(unit =>
      unit.isSpawned && !unit.isDestroyed && !unit.warpedOutTrait?.isActive());
    instance.missionTarget = target;
    instance.missionTargetAction = `${step.script.id}:${step.index}`;
    return 'fired';
  }

  private selectQuarryTarget(
    unit: ScenarioUnit,
    owner: ScenarioPlayer,
    options: {
      allowAlliedBridgeRepair: boolean;
      allowPassiveGarrison?: boolean;
      filter: (target: ScenarioTarget) => boolean;
      includeInsignificant: boolean;
      includeNeutral: boolean;
      preference: ScenarioTargetPreference;
      visibleOnly?: boolean;
      nativeBuildingTarget?: { onlyRival: boolean };
    },
  ): ScenarioTarget | undefined {
    const visibleOnly = options.visibleOnly ?? false;
    const acquisitionRange = visibleOnly
      ? Math.max(unit.rules.guardRange || 0, unit.primaryWeapon?.range ?? 0, unit.secondaryWeapon?.range ?? 0)
      : undefined;
    // Script action 46 normally searches hostile buildings, but it has one
    // native support interaction: an Engineer targeting CABHUT repairs its
    // bridge. TRN02's repair hut belongs to allied Civilian, so search only
    // this RepairOrder-compatible target before the ordinary hostile pool.
    // This must not make arbitrary allied buildings attack candidates.
    const bridgeRepairTarget = options.allowAlliedBridgeRepair
      ? this.findScenarioBridgeRepairTarget(unit, options.filter, options.preference)
      : undefined;
    if (options.nativeBuildingTarget && this.nativeThreat) {
      return bridgeRepairTarget ?? this.findNativeScriptBuilding(
        unit, options, false, options.nativeBuildingTarget.onlyRival, options.allowPassiveGarrison,
      );
    }
    return bridgeRepairTarget ?? this.findEnemyTarget(
      owner,
      unit,
      options.filter,
      visibleOnly,
      acquisitionRange,
      options.preference,
      options.includeNeutral,
      true,
      options.includeInsignificant,
      undefined,
      undefined,
      options.allowPassiveGarrison,
    );
  }

  private issueAttackOnKnownTarget(
    unit: ScenarioUnit,
    target: ScenarioTarget,
    onEntered?: () => void,
  ): void {
    const firingTile = this.findReachableFiringTile(unit, target);
    this.scriptTargets.set(unit.id, {
      id: target.id,
      name: target.name,
      owner: target.owner?.scenarioHouseName ?? target.owner?.country?.name,
      rx: target.tile.rx,
      ry: target.tile.ry,
      approachRx: firingTile?.rx,
      approachRy: firingTile?.ry,
    });
    // The team script supplies a target; eligible infantry still use their
    // native interaction mission. Occupiers enter an admitted structure.
    // SOV01's scripted Conscript therefore occupies CAWASH19 instead of
    // shooting the memorial; ALL02's engineers still capture their targets.
    if (this.canGarrisonScenarioTarget(unit, target)) {
      unit.unitOrderTrait.addTask(GarrisonBuildingTask.forAi(this.game, target, onEntered));
      return;
    }
    if (this.canRepairScenarioBridge(unit, target)) {
      // AttackEnemyBuilding is the native TeamType target-selection opcode,
      // not a command to force a weapon attack.  TRN02 deliberately assigns
      // an Engineer this opcode with CABHUT as its building type; the
      // resulting mission is the same BridgeRepair mission that a player
      // Engineer receives from RepairOrder.  The callback is required because
      // entering the hut puts the Engineer in limbo before the generic
      // ScriptType continuation behind this task can tick.
      unit.unitOrderTrait.addTask(new RepairBuildingTask(this.game, target, onEntered));
      return;
    }
    if (target.isBuilding() && this.canEngineerCaptureTarget(unit, target)) {
      unit.unitOrderTrait.addTask(new CaptureBuildingTask(
        this.game,
        target,
        () => onEntered?.(),
      ));
      return;
    }
    if (
      unit.c4 && target.isBuilding() && target.c4ChargeTrait &&
      !this.game.areFriendly(unit, target)
    ) {
      unit.unitOrderTrait.addTask(new PlantC4Task(this.game, target));
      return;
    }
    if (
      unit.isInfantry() && unit.rules.infiltrate && target.isBuilding() &&
      target.rules.spyable && !this.game.areFriendly(unit, target)
    ) {
      unit.unitOrderTrait.addTask(new InfiltrateBuildingTask(
        this.game,
        target,
        () => onEntered?.(),
      ));
      return;
    }
    const attackTarget = this.game.createTarget(target, target.tile);
    const weapon = unit.attackTrait?.selectWeaponVersus(unit, attackTarget, this.game, false);
    if (
      weapon?.warhead?.rules?.makesDisguise && unit.disguiseTrait &&
      target.isUnit() && target.type === unit.type
    ) {
      // Range=-2 disguise weapons (the Spy's MakeupKit/Snapshot pair) are a
      // virtual one-shot interaction in native TeamClass scripts. Sending
      // them through AttackTask makes the infinite-range weapon wait on an
      // ordinary fire/movement lifecycle, so SOV07's paradropped Spy never
      // leaves its initial `Attack 4` disguise line. Apply the same warhead
      // semantic that Projectile uses, then let the queued ScriptType
      // continuation advance to the building-infiltration lines.
      unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>(() => {
        if (!unit.isDestroyed && unit.isSpawned && !target.isDestroyed && target.isSpawned) {
          unit.disguiseTrait?.disguiseAs(target, unit, this.game);
        }
      }));
      return;
    }
    unit.unitOrderTrait.addTask(
      weapon ? new AttackTask(this.game, attackTarget, weapon)
        : new AttackMoveTask(this.game, target.tile, false, this.getScriptedMoveOptions(unit, target.tile)),
    );
  }

  private queueAttack(
    unit: ScenarioUnit,
    owner: ScenarioPlayer,
    filter: (target: ScenarioTarget) => boolean = () => true,
    visibleOnly = false,
    preference: ScenarioTargetPreference = 'nearest',
    includeNeutral = false,
    includeInsignificant = false,
    onEntered?: () => void,
    allowAlliedBridgeRepair = false,
    preselectedTarget?: ScenarioTarget,
  ): ScenarioTarget | undefined {
    // A GI which spent the preceding AreaGuard phase deployed cannot walk:
    // Infantry maps the Deployed stance to MoveTrait.disabled.  Native
    // TeamClass Attack/Hunt changes the mission and packs up this automatic
    // guard deployment before acquiring a distant quarry.  Limit this to the
    // campaign AI auto-deploy class so explicit Desolator deployments keep
    // their authored state.
    this.prepareAiAutoDeployedUnitForAttack(unit);
    // A PlayerControl TeamType is an order for a human-controlled unit to
    // acquire the requested quarry locally, not permission to cross the map
    // toward the nearest matching object.  SOV09 relies on this: the Yuris
    // remain at the drop point until the patrol IFV enters MindControl range.
    const target = preselectedTarget ?? this.selectQuarryTarget(unit, owner, {
      allowAlliedBridgeRepair,
      filter,
      includeInsignificant,
      includeNeutral,
      preference,
      visibleOnly,
    });
    if (!target) {
      this.scriptTargets.delete(unit.id);
      return undefined;
    }
    this.issueAttackOnKnownTarget(unit, target, onEntered);
    return target;
  }

  private continueAfterMissingAttackTarget(unit: ScenarioUnit, index: number): number {
    // Native TeamClass attack missions mark the current ScriptType line as
    // complete when no matching quarry can be selected.  Retrying that line
    // forever strands mixed AI teams when, for example, an `Attack 4`
    // (infantry) line precedes the vehicle/building fallbacks that are still
    // valid. ALL06/ALL10 use precisely that sequence for their recurring
    // assault teams. Yield one tick before advancing so a run of empty quarry
    // classes cannot drain an entire script in TaskRunner's current frame.
    //
    // PlayerControl campaign houses are the deliberate exception: their
    // local attack line can be a proximity trap, such as SOV09's Yuri waiting
    // at the landing point for the patrol IFV. Keep polling locally until that
    // scripted target enters acquisition range.
    const retry = unit.owner.scenarioPlayerControl;
    unit.unitOrderTrait.addTask(new WaitTicksTask(retry ? 15 : 1));
    return retry ? index : index + 1;
  }

  private queueAttackWaypoint(unit: ScenarioUnit, waypoint: number, onGarrisoned?: () => void): boolean {
    this.prepareAiAutoDeployedUnitForAttack(unit);
    this.waypointEngineerTargets.delete(unit);
    const tile = this.map.getTileAtWaypoint(waypoint);
    if (!tile) return false;
    const candidates = this.game.getAllPlayers()
      .flatMap((player) => player.getOwnedObjects())
      .filter((candidate) =>
        candidate !== unit && candidate.isSpawned && !candidate.isDestroyed &&
        (
        candidate.tile === tile ||
        (candidate.isBuilding() && this.game.map.tileOccupation
          .calculateTilesForGameObject(candidate.tile, candidate)
          .includes(tile))
        ),
      )
      // Offensive waypoint missions should still prefer an enemy if several
      // objects overlap the cell.  Friendly objects are considered only when
      // the selected weapon is a native support weapon (repair/electric
      // assault), never merely because force-fire permits friendly damage.
      .sort((left, right) =>
        Number(this.game.areFriendly(unit, left)) - Number(this.game.areFriendly(unit, right)) || left.id - right.id,
      );
    let target: ScenarioTarget | undefined;
    let attackTarget: ReturnType<ScenarioGame['createTarget']> | undefined;
    let weapon: ReturnType<NonNullable<ScenarioUnit['attackTrait']>['selectWeaponVersus']>;
    for (const candidate of candidates) {
      // InfantryClass::Mission_Attack checks building entry before choosing
      // a weapon. A passive civilian building can be occupied even when
      // it is friendly and would otherwise leave a force-fire cell target.
      if (candidate.isBuilding() && this.canGarrisonScenarioTarget(unit, candidate)) {
        unit.unitOrderTrait.addTask(GarrisonBuildingTask.forAi(this.game, candidate, onGarrisoned));
        return true;
      }
      if (candidate.rules.legalTarget === false) continue;
      const candidateTarget = this.game.createTarget(candidate, candidate.tile);
      const candidateWeapon = unit.attackTrait?.selectWeaponVersus(unit, candidateTarget, this.game, true);
      if (!candidateWeapon) {
        if (unit.owner.scenarioPlayerControl === false && this.canEngineerCaptureTarget(unit, candidate)) {
          // Coordinate_Attack restarts an illegal shot and resets the
          // engineer to Guard in between attacks on its retained object.
          // Guard is not Capture. Surviving a hit can queue Hunt, whose
          // infantry mission is responsible for the actual entry.
          this.waypointEngineerTargets.set(unit, candidate);
          this.scriptTargets.set(unit.id, {
            id: candidate.id,
            name: candidate.name,
            owner: candidate.owner.scenarioHouseName ?? candidate.owner.country?.name,
            rx: tile.rx,
            ry: tile.ry,
          });
          return false;
        }
        continue;
      }
      const friendly = this.game.areFriendly(unit, candidate);
      const friendlySupport = candidateWeapon.rules.damage < 0 || candidateWeapon.warhead.rules.electricAssault;
      if (friendly && !friendlySupport) continue;
      target = candidate;
      attackTarget = candidateTarget;
      weapon = candidateWeapon;
      break;
    }
    if (!attackTarget) {
      attackTarget = this.game.createTarget(undefined, tile);
      weapon = unit.attackTrait?.selectWeaponVersus(unit, attackTarget, this.game, true);
    }
    if (!weapon) {
      this.scriptTargets.delete(unit.id);
      return false;
    }
    this.scriptTargets.set(unit.id, {
      id: target?.id,
      name: target?.name ?? `waypoint:${waypoint}`,
      owner: target?.owner?.scenarioHouseName ?? target?.owner?.country?.name,
      rx: tile.rx,
      ry: tile.ry,
    });
    unit.unitOrderTrait.addTask(new AttackTask(this.game, attackTarget, weapon, { force: true }));
    return true;
  }

  private queueHunt(unit: ScenarioUnit, owner: ScenarioPlayer): void {
    this.huntingUnits.add(unit);
    this.queueHuntStep(unit, owner);
  }

  private queueDamagedGuardEngineer(object?: ScenarioTarget): void {
    if (!object || !this.isScenarioUnit(object) || !object.isInfantry() || !object.rules.engineer ||
      object.owner.scenarioPlayerControl !== false || object.isDestroyed || !object.isSpawned ||
      this.huntingUnits.has(object)) return;
    if (object.unitOrderTrait.isIdle() || this.waypointEngineerTargets.has(object)) {
      this.pendingEngineerHunts.add(object);
    }
  }

  private runHuntMissions(): void {
    for (const unit of this.pendingEngineerHunts) this.queueAiHunt(unit);
    this.pendingEngineerHunts.clear();
    for (const unit of this.huntingUnits) {
      if (unit.isDestroyed) {
        this.huntingUnits.delete(unit);
        this.scriptTargets.delete(unit.id);
        continue;
      }
      // Terror drones and transported units temporarily leave the map while
      // their object survives. Keep the persistent Hunt mission through that
      // limbo and resume it once the unit reappears with an empty order queue.
      if (unit.isSpawned && unit.unitOrderTrait.isIdle() && !this.memberInstanceByUnit.get(unit)?.nativeDamageRegroup) {
        this.queueHuntStep(unit, unit.owner);
      }
    }
  }

  private queueHuntStep(unit: ScenarioUnit, owner: ScenarioPlayer): void {
    if (unit.isDestroyed || !this.huntingUnits.has(unit)) {
      this.huntingUnits.delete(unit);
      return;
    }
    if (!unit.isSpawned) return;
    this.prepareAiAutoDeployedUnitForAttack(unit);
    if (unit.isInfantry?.() && unit.rules.engineer && this.queueEngineerHuntCapture(unit, owner)) return;
    // FootClass::Mission_Hunt selects a reachable quarry and approaches
    // the retained object. A movement order to a firing cell alone makes
    // hunters depend on incidental opportunity fire, even after arrival.
    const target = this.findEnemyTarget(
      owner,
      unit,
      () => true,
      false,
      undefined,
      owner.aiTriggerDifficulty ? 'hunt-threat' : 'nearest',
      false,
      true,
      false,
      undefined,
      undefined,
      this.getNativeGarrisonQuarryFilter(unit),
    );
    if (target && this.map.isWithinBounds?.(unit.tile) !== false) {
      this.issueAttackOnKnownTarget(unit, target, () => {
        // A successful entry consumes the Hunt mission. Scripts 63/64 own
        // the separate building seek that can survive a later ejection.
        this.huntingUnits.delete(unit);
        this.scriptTargets.delete(unit.id);
      });
    } else {
      this.scriptTargets.delete(unit.id);
      // The ordinary attack approach stays within the playable area. Keep
      // allocated edge routing until map-authored reinforcements enter it.
      const firingTile = target ? this.findReachableFiringTile(unit, target) : undefined;
      const player = this.game.getAllPlayers().find((candidate) => candidate.scenarioPlayerControl);
      const base = player && !this.game.alliances.areAllied(owner, player) ? this.alternateBaseCenters.get(player) : undefined;
      const destination = firingTile ?? (base !== unit.tile ? base : undefined);
      if (destination) {
        unit.unitOrderTrait.addTask(new AttackMoveTask(this.game, destination, false, this.getScriptedMoveOptions(unit, destination)));
      } else {
        unit.unitOrderTrait.addTask(new WaitTicksTask(15));
      }
    }
    // Yield even when the current destination is already occupied.  This
    // mirrors the scenario mission loop and prevents a same-tick callback
    // drain while continuously reacquiring the next enemy.
    unit.unitOrderTrait.addTask(new WaitTicksTask(1));
    unit.unitOrderTrait.addTask(new CallbackTask<ScenarioUnit>(() => this.queueHuntStep(unit, owner)));
  }

  private queueEngineerHuntCapture(unit: ScenarioUnit, owner: ScenarioPlayer): boolean {
    const waypointTarget = this.waypointEngineerTargets.get(unit);
    const target = waypointTarget && this.canEngineerCaptureTarget(unit, waypointTarget)
      ? waypointTarget
      : owner.aiTriggerDifficulty ? this.findNativeEngineerHuntTarget(unit, owner) : this.findEnemyTarget(
        owner, unit, (candidate) => this.canEngineerCaptureTarget(unit, candidate),
        false, undefined, 'nearest', true, false, true,
      );
    if (!target?.isBuilding()) return false;
    const onEntered = () => {
      this.huntingUnits.delete(unit);
      this.waypointEngineerTargets.delete(unit);
      for (const instance of this.instances.values()) {
        if (instance.scriptUnits.has(unit)) this.finishUnitScript(instance, unit);
      }
    };
    const entry = this.game.areFriendly(unit, target) ? RepairBuildingTask : CaptureBuildingTask;
    unit.unitOrderTrait.addTask(new entry(this.game, target, onEntered));
    return true;
  }

  private findNativeEngineerHuntTarget(unit: ScenarioUnit, owner: ScenarioPlayer): ScenarioTarget | undefined {
    const attack = unit.attackTrait;
    const rateTarget = attack?.getNativeHuntThreat;
    const conditionRed = this.game.rules.audioVisual.conditionRed;
    const lost = this.getNativeEngineerLostBuilding(owner, unit);
    if (lost) return lost;
    if (!attack || !rateTarget) return;
    let best: ScenarioTarget | undefined;
    let bestScore = 0;
    const buildings = this.game.getAllPlayers().flatMap(player => player.getOwnedObjects())
      .filter(target => target.isBuilding()).sort((left, right) => left.id - right.id);
    for (const target of buildings) {
      if (!this.game.isValidTarget(target) ||
        !nativeEngineerCandidate(target, owner, this.game.areFriendly(unit, target), conditionRed)) continue;
      const score = rateTarget.call(attack, unit, target, this.game);
      if (score > bestScore) {
        best = target;
        bestScore = score;
      }
    }
    return best;
  }

  private queueMoveToEnemy(
    unit: ScenarioUnit,
    owner: ScenarioPlayer,
    filter: (target: ScenarioTarget) => boolean = () => true,
    preference: ScenarioTargetPreference = 'nearest',
    includeInsignificant = false,
  ): void {
    this.prepareAiAutoDeployedUnitForMove(unit);
    const target = this.findEnemyTarget(owner, unit, filter, false, undefined, preference, false, false, includeInsignificant);
    if (!target) {
      this.scriptTargets.delete(unit.id);
      return;
    }
    this.scriptTargets.set(unit.id, {
      id: target.id,
      name: target.name,
      owner: target.owner?.scenarioHouseName ?? target.owner?.country?.name,
      rx: target.tile.rx,
      ry: target.tile.ry,
    });
    unit.unitOrderTrait.addTask(new MoveTask(this.game, target.tile, false, this.getScriptedMoveOptions(unit, target.tile)));
  }

  private findEnemyTarget(
    owner: ScenarioPlayer,
    origin?: ScenarioUnit,
    filter: (target: ScenarioTarget) => boolean = () => true,
    visibleOnly = false,
    maxDistance?: number,
    preference: ScenarioTargetPreference = 'nearest',
    includeNeutral = false,
    engageableOnly = false,
    includeInsignificant = false,
    threatAdjustment?: (target: ScenarioTarget) => number,
    threatOrigin?: NativeDefenseCoordinates,
    allowPassiveGarrison: boolean | ((target: ScenarioTarget) => boolean) = false,
  ): ScenarioTarget | undefined {
    const canEnterPassive = (target: ScenarioTarget) => !!(allowPassiveGarrison && origin &&
      (target.owner?.scenarioMultiplayPassive || target.owner?.country?.rules?.multiplayPassive) &&
      (typeof allowPassiveGarrison === 'function' ? allowPassiveGarrison(target) : this.canGarrisonScenarioTarget(origin, target)));
    const targets = this.game.getAllPlayers()
      .flatMap((candidate) => {
        if (candidate.defeated) return [];
        if (candidate !== owner && (includeNeutral || !candidate.isNeutral) &&
          !this.game.alliances.areAllied(owner, candidate)) return candidate.getOwnedObjects();
        // The type-specific TeamClass selector admits allied MultiplayPassive
        // houses. For occupiers this includes their own civilian buildings.
        return allowPassiveGarrison && origin && (candidate.scenarioMultiplayPassive || candidate.country?.rules?.multiplayPassive)
          ? Array.from(candidate.buildings).filter(canEnterPassive)
          : [];
      })
      // TeamType attack/hunt missions use RA2's combat-target pool.  Civilian
      // traffic such as SOV09's LIMO is a VehicleType, but Insignificant=yes
      // deliberately keeps it out of that pool; otherwise the dropped Yuris
      // walk across the map instead of waiting for the scripted IFV patrol.
      // Armed scenario objectives remain valid targets even when insignificant:
      // SOV05's CAPARS01 (the energized Eiffel Tower) is intentionally both.
      .filter((candidate) =>
        canEnterPassive(candidate) || (candidate.rules.legalTarget !== false &&
        (includeInsignificant || (!candidate.rules.insignificant && !candidate.rules.dontScore) || !!candidate.attackTrait ||
          (includeNeutral && candidate.isBuilding() && candidate.rules.capturable)) &&
        (!candidate.isBuilding() || !candidate.rules.invisibleInGame)))
      .filter(filter)
      .filter((candidate) => !visibleOnly || this.isVisibleTo(candidate, owner))
      .filter((candidate) =>
        !origin || maxDistance === undefined ||
        Math.hypot(candidate.tile.rx - origin.tile.rx, candidate.tile.ry - origin.tile.ry) <= maxDistance)
      .filter((candidate) => candidate.isSpawned && !candidate.isDestroyed);
    if (!origin) return targets[0];
    const attack = origin.attackTrait;
    const rateHuntThreat = attack?.getNativeHuntThreat;
    if (preference === 'hunt-threat' && rateHuntThreat) {
      const candidates = targets.map((target) => {
        const scanDistance = threatOrigin && nativeTeamDistance(threatOrigin, this.nativeRescueObjectCoords(target));
        return { target, score: rateHuntThreat.call(attack, origin, target, this.game, scanDistance) + (threatAdjustment?.(target) ?? 0) };
      });
      candidates.sort((left, right) => right.score - left.score || left.target.id - right.target.id);
      return candidates.find(({ target, score }) =>
        score > Number.NEGATIVE_INFINITY && (!engageableOnly || this.canEngageScenarioTarget(origin, target)),
      )?.target;
    }
    const distance = (target: ScenarioTarget) =>
      Math.hypot(target.tile.rx - origin.tile.rx, target.tile.ry - origin.tile.ry);
    const threat = (target: ScenarioTarget) =>
      (target.rules.threatPosed ?? 0) + (target.rules.specialThreatValue ?? 0);
    const sortedTargets = targets.sort((left, right) => {
      const distanceDelta = distance(left) - distance(right);
      switch (preference) {
        case 'farthest':
          return -distanceDelta;
        case 'greatest-threat':
          return threat(right) - threat(left) || distanceDelta;
        case 'least-threat':
          return threat(left) - threat(right) || distanceDelta;
        case 'nearest':
        default:
          return distanceDelta;
      }
    });
    return engageableOnly
      ? sortedTargets.find((target) => this.canEngageScenarioTarget(origin, target))
      : sortedTargets[0];
  }

  private canEngageScenarioTarget(unit: ScenarioUnit, target: ScenarioTarget): boolean {
    if (this.canGarrisonScenarioTarget(unit, target)) return true;
    if (this.canRepairScenarioBridge(unit, target)) return true;
    if (this.canEngineerCaptureTarget(unit, target)) return true;
    if (
      unit.c4 && target.isBuilding() && target.c4ChargeTrait &&
      !this.game.areFriendly(unit, target)
    ) return true;
    if (
      unit.isInfantry() && unit.rules.infiltrate && target.isBuilding() &&
      target.rules.spyable && !this.game.areFriendly(unit, target)
    ) return true;
    const attackTarget = this.game.createTarget(target, target.tile);
    const weapon = unit.attackTrait?.selectWeaponVersus(unit, attackTarget, this.game, false);
    if (!weapon) return false;
    return unit.rules.movementZone === MovementZone.Fly || !!this.findReachableFiringTile(unit, target, weapon);
  }

  private canEngineerCaptureTarget(unit: ScenarioUnit, target: ScenarioTarget): boolean {
    return !!unit.isInfantry?.() && target.isBuilding() && target.isSpawned &&
      CaptureBuildingTask.canCapture(this.game, unit, target);
  }

  private canGarrisonScenarioTarget(unit: ScenarioUnit, target: ScenarioTarget): boolean {
    return !unit.owner.scenarioPlayerControl && canGarrisonBuilding(unit, target, this.map);
  }

  private getNativeGarrisonQuarryFilter(unit: ScenarioUnit): ((target: ScenarioTarget) => boolean) | undefined {
    const attack = unit.attackTrait;
    const canAcquire = attack?.canAcquireNativeGarrison;
    if (!this.nativeThreat || !unit.owner.aiTriggerDifficulty || !unit.rules.occupier || !canAcquire) return;
    return (target) => canAcquire.call(attack, unit, target, this.game);
  }

  /** Mirrors RepairOrder's Engineer/CABHUT eligibility for scripted teams. */
  private canRepairScenarioBridge(unit: ScenarioUnit, target: ScenarioTarget): boolean {
    return unit.isInfantry() && !!unit.rules.engineer && target.isBuilding() &&
      !target.isDestroyed && !!target.cabHutTrait &&
      (!target.owner.isCombatant() || this.game.areFriendly(unit, target)) &&
      target.cabHutTrait.canRepairBridge();
  }

  private findScenarioBridgeRepairTarget(
    unit: ScenarioUnit,
    filter: (target: ScenarioTarget) => boolean,
    preference: ScenarioTargetPreference,
  ): ScenarioTarget | undefined {
    const candidates = this.game.getAllPlayers()
      .flatMap((player) => player.getOwnedObjects())
      .filter((target) => target !== unit && target.isSpawned && target.isBuilding?.())
      // Resolve the encoded BuildingTypes filter first.  A script aimed at a
      // power plant or factory must not even probe an unrelated CABHUT merely
      // because both are allied scenario buildings.
      .filter(filter)
      .filter((target) => this.canRepairScenarioBridge(unit, target));
    const distance = (target: ScenarioTarget) =>
      Math.hypot(target.tile.rx - unit.tile.rx, target.tile.ry - unit.tile.ry);
    const threat = (target: ScenarioTarget) =>
      (target.rules.threatPosed ?? 0) + (target.rules.specialThreatValue ?? 0);
    return candidates.sort((left, right) => {
      const distanceDelta = distance(left) - distance(right);
      switch (preference) {
        case 'farthest':
          return -distanceDelta;
        case 'greatest-threat':
          return threat(right) - threat(left) || distanceDelta;
        case 'least-threat':
          return threat(left) - threat(right) || distanceDelta;
        case 'nearest':
        default:
          return distanceDelta;
      }
    })[0];
  }

  /**
   * Returns a passable firing cell connected to the attacker's movement
   * region.  This matters most for ships: straight-line nearest-target
   * selection otherwise chooses an inland structure that a Destroyer can
   * never approach while ignoring reachable coastal targets.
   */
  private findReachableFiringTile(
    unit: ScenarioUnit,
    target: ScenarioTarget,
    selectedWeapon = unit.attackTrait?.selectWeaponVersus(
      unit,
      this.game.createTarget(target, target.tile),
      this.game,
      false,
    ),
  ): ScenarioTile | undefined {
    if (!selectedWeapon) return undefined;
    if (unit.rules.movementZone === MovementZone.Fly) return unit.tile;
    const terrain = this.game.map.terrain;
    // Stock reinforcements are marked on allocated edge cells even before
    // entering the playable area, so House Hunt can take over mid-entry.
    const startsOutside = this.map.isWithinBounds?.(unit.tile) === false;
    const islands = terrain.getIslandIdMap(unit.rules.speedType, unit.isInfantry(), false, startsOutside);
    const originIsland = islands.get(unit.tile, unit.onBridge);
    if (originIsland === undefined) return startsOutside ? undefined : unit.tile;
    const rangeHelper = new RangeHelper(this.game.map.tileOccupation);
    const losHelper = new LosHelper(this.game.map.tiles, this.game.map.tileOccupation);
    const { range } = rangeHelper.computeWeaponRangeVsTarget(
      unit,
      target,
      selectedWeapon,
      this.game.rules,
    );
    const foundation = target.isBuilding() ? target.getFoundation() : { width: 1, height: 1 };
    const firingTile = new RadialTileFinder(
      this.game.map.tiles,
      this.game.map.mapBounds,
      target.tile,
      foundation,
      0,
      Math.max(0, Math.ceil(range)),
      (candidate) =>
        islands.get(candidate, false) === originIsland &&
        terrain.getPassableSpeed(candidate, unit.rules.speedType, unit.isInfantry(), false, [unit]) > 0 &&
        rangeHelper.isInWeaponRange(unit, target, selectedWeapon, this.game.rules, candidate) &&
        losHelper.hasLineOfSight(candidate, target, selectedWeapon),
    ).getNextTile();
    return firingTile;
  }

  private isVisibleTo(target: ScenarioTarget, owner: ScenarioPlayer): boolean {
    const shroud = this.game.mapShroudTrait.getPlayerShroud(owner);
    if (!shroud) return true;
    if (!target.isBuilding()) return !shroud.isShrouded(target.tile, target.tileElevation);
    return this.game.map.tileOccupation
      .calculateTilesForGameObject(target.tile, target)
      .some((tile) => !shroud.isShrouded(tile, target.tileElevation));
  }

  /** RA2 ScriptType action 0 quarry IDs (anything/building/harvester/infantry/vehicle/...). */
  private createQuarryFilter(quarry: number): (target: ScenarioTarget) => boolean {
    switch (quarry) {
      case 0:
      case 1:
        return () => true;
      case 2:
        return (target) => target.isBuilding();
      case 3:
        return (target) => !!target.rules.harvester;
      case 4:
        return (target) => target.isInfantry();
      case 5:
        return (target) => target.isVehicle() && !target.rules.naval && !target.rules.consideredAircraft;
      case 6:
        return (target) => target.isBuilding() && !!target.rules.factory;
      case 7:
        return (target) => target.isBuilding() && !!target.attackTrait;
      case 8:
        return (target) => !!target.attackTrait || !!target.rules.harvester;
      case 9:
        return (target) => target.isBuilding() && target.rules.power > 0;
      case 10:
        return (target) => target.isBuilding() && target.rules.maxNumberOccupants > 0;
      case 11:
        return (target) => target.isBuilding() && !!target.rules.needsEngineer;
      default:
        return () => true;
    }
  }

  private getNativeQuarryFilter(quarry: number): (target: ScenarioTarget) => boolean {
    switch (quarry) {
      case 3:
        return (target) => (target.isBuilding() || target.isVehicle()) && !!target.rules.storage;
      case 5:
        return (target) => target.isVehicle();
      case 7:
        return (target) => target.isBuilding() && (target.garrisonTrait?.canBeOccupied()
          ? !!target.garrisonTrait.units.length
          : !!target.attackTrait);
      default:
        return this.createQuarryFilter(quarry === 8 ? 0 : quarry);
    }
  }

  /** Script actions 46/47 encode a BuildingTypes index in the low word and
   * a target preference (least threat/greatest threat/nearest/farthest) in
   * the high word. */
  private createBuildingTargetSelector(parameter: number): ScenarioBuildingTargetSelector {
    const property = Math.floor(parameter / 0x10000);
    const index = parameter % 0x10000;
    const preference = buildingTargetModes[property];
    // Native reads the ordinal in the registered BuildingType vector. INI
    // entry keys can be sparse, and repeated type names register only once.
    const name = property <= 3 && index >= 0 ? this.game.rules.buildingTypes.get(index) : undefined;
    return {
      filter: (target) => target.isBuilding() && !!name && target.name.toUpperCase() === name.toUpperCase(),
      preference: preference ?? 'nearest',
    };
  }

  private createBuildingTypeFilter(parameter: number): (target: ScenarioTarget) => boolean {
    return this.createBuildingTargetSelector(parameter).filter;
  }

  private queueDeploy(unit: ScenarioUnit, onResolved?: (deployed: boolean) => void): boolean {
    const deploysInto = unit.rules.deploysInto;
    if (!deploysInto) return false;
    const worker = this.game.getConstructionWorker(unit.owner);
    const native = !!unit.owner.aiTriggerDifficulty;
    const placement = { ignoreAdjacent: true, ignoreObjects: [unit], ignoreShroud: native };
    const canDeployAt = (tile: ScenarioTile) => worker.canPlaceAt(deploysInto, tile, placement);
    if (native) {
      // TeamClass::Script_Deploy (0x6ED4D0) first tests the member's actual
      // cell as the foundation origin. UnitClass::Deploy (0x7393C0) later
      // places from the building's shifted top-left cell.
      if (!worker.canPlaceAt(deploysInto, unit.tile, { ...placement, normalizedTile: true })) {
        this.flushNativeDeploymentSite(unit, deploysInto, unit.tile);
        return false;
      }
      unit.unitOrderTrait.addTask(new DeployIntoTask(this.game, (_target, replacement) => {
        if (!replacement && !canDeployAt(unit.tile)) {
          const art = this.game.art.getObject(deploysInto, ObjectType.Building);
          this.flushNativeDeploymentSite(unit, deploysInto, worker.normalizePlacementTileCoords(art, unit.tile));
        }
        onResolved?.(replacement !== undefined);
      }, { ignoreShroud: true }));
      return true;
    }
    const tile = canDeployAt(unit.tile) ? unit.tile : new RadialTileFinder(
      this.game.map.tiles,
      this.game.map.mapBounds,
      unit.tile,
      { width: 1, height: 1 },
      1,
      8,
      canDeployAt,
    ).getNextTile();
    if (!tile) return false;
    if (tile !== unit.tile) {
      // Deploying at a fallback tile is not an ordinary move order: accepting a
      // best-effort/CloseEnough result leaves the MCV on the obstructed cell and
      // makes DeployInto fail forever.  Require the exact legal deployment cell
      // before running the deploy task.
      unit.unitOrderTrait.addTask(new MoveTask(this.game, tile, false, {
        ...this.getScriptedMoveOptions(unit, tile),
        closeEnoughTiles: 0,
        strictCloseEnough: true,
      }));
    }
    unit.unitOrderTrait.addTask(new DeployIntoTask(
      this.game,
      (_target, replacement) => onResolved?.(replacement !== undefined),
    ));
    return true;
  }

  private flushNativeDeploymentSite(unit: ScenarioUnit, type: string, origin: { rx: number; ry: number }): void {
    const { width, height } = this.game.art.getObject(type, ObjectType.Building).foundation;
    const map = this.game.map;
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < height; y++) {
        const tile = map.tiles.getByMapCoords(origin.rx + x, origin.ry + y);
        if (!tile || !map.isWithinBounds(tile)) continue;
        const occupants = map.getGroundObjectsOnTile(tile).filter(object => object !== unit &&
          !object.isSmudge() && !(object.isBuilding() && object.rules.invisibleInGame));
        const first = occupants[0];
        if (!first) continue;
        if (!first.isUnit() || !this.isScenarioUnit(first) ||
            (first.owner !== unit.owner && !this.game.alliances.areAllied(first.owner, unit.owner))) return;
        const active = first.unitOrderTrait.getCurrentTask();
        if (active instanceof MoveTask && active.targetTile !== first.tile || first.moveTrait.currentWaypoint) continue;
        // Flush checks the first occupant. CellClass::Scatter_Objects then
        // visits the occupants together, including infantry in other subcells.
        for (const object of occupants) {
          if (!object.isUnit() || !this.isScenarioUnit(object) || object.moveTrait.isDisabled() ||
              object.moveTrait.currentWaypoint ||
              object.unitOrderTrait.getTasks().some(task => task instanceof ScatterTask)) continue;
          // Scatter must not take locomotor control from an in-flight move.
          // InfantryClass::Scatter (0x51D16E) drops forced scatter while moving.
          object.unitOrderTrait.addTaskToFront(new ScatterTask(this.game));
        }
      }
    }
  }

  private queueMoveToFriendly(unit: ScenarioUnit): void {
    this.prepareAiAutoDeployedUnitForMove(unit);
    const friendly = unit.owner.getOwnedObjects().filter(this.isScenarioUnit).find((candidate) => candidate !== unit);
    if (friendly) unit.unitOrderTrait.addTask(new MoveTask(this.game, friendly.tile, false, this.getScriptedMoveOptions(unit, friendly.tile)));
  }

  private queueMoveToOwnBuilding(unit: ScenarioUnit): void {
    this.prepareAiAutoDeployedUnitForMove(unit);
    const building = unit.owner.getOwnedObjects().find((candidate) => candidate.isBuilding());
    if (building) unit.unitOrderTrait.addTask(new MoveTask(this.game, building.tile, false, this.getScriptedMoveOptions(unit, building.tile)));
  }

  private findNativeScriptBuilding(
    unit: ScenarioUnit, selection: ScenarioBuildingTargetSelector, own: boolean, onlyRival: boolean,
    allowPassiveGarrison = false,
  ): ScenarioBuilding | undefined {
    const owner = unit.owner;
    const rival = this.getNativeTeamRival(owner);
    const spatial = this.nativeThreat?.spatial;
    const houses = own ? [owner] : onlyRival ? (rival ? [rival] : []) : this.game.getAllPlayers().filter((peer) =>
      (peer !== owner && !this.game.alliances.areAllied(owner, peer)) ||
        (peer.scenarioMultiplayPassive && (peer !== owner || allowPassiveGarrison)));
    const origin = unit.position.worldPosition;
    const mode = buildingTargetModes.indexOf(selection.preference);
    let best: ScenarioBuilding | undefined;
    let bestScore = -1;
    for (const house of houses) {
      for (const building of house.buildings) {
        if (!building.isSpawned || building.isDestroyed || !selection.filter(building)) continue;
        if (!own && house === owner && !this.canGarrisonScenarioTarget(unit, building)) continue;
        // 0x006EEC6D/0x006EEF02: modes 0/1 read the House grid at the
        // building footprint centre; 2/3 read the raw Location distance.
        const score = nativeBuildingTargetScore(mode, () => spatial?.at(owner, building.centerTile) ?? 0, () => {
          const point = building.position.worldPosition;
          return nativeTeamDistance([origin.x, origin.z, origin.y], [point.x, point.z, point.y]);
        });
        if (score > bestScore || (score === bestScore && best && building.id < best.id)) {
          bestScore = score;
          best = building;
        }
      }
    }
    return best;
  }

  private queueNativeTeamBuildingApproach(
    instance: ScenarioTeamInstance, script: ScenarioScriptType, index: number,
    selector: ScenarioBuildingTargetSelector, own: boolean,
  ): void {
    const unit = own ? this.findNativeTeamLeader(instance) : this.findNativeTeamHead(instance);
    const building = unit && this.findNativeScriptBuilding(unit, selector, own, instance.definition.onlyTargetHouseEnemy);
    const destination = unit && building && this.findNativeBuildingApproach(unit, building);
    this.queueNativeTeamMovement(instance, script, index, destination, building);
  }

  private findNativeBuildingApproach(unit: ScenarioUnit, building: ScenarioBuilding): ScenarioTile | undefined {
    const tile = this.findNativeTeamCell(unit, building.tile, false);
    return tile && (tile.rx !== 0 || tile.ry !== 0) ? tile : undefined;
  }

  private findNativeTeamCell(unit: ScenarioUnit, origin: Pick<ScenarioTile, 'rx' | 'ry'>, formation: boolean): ScenarioTile | undefined {
    const map = this.game.map;
    const { speedType } = unit.rules;
    const movementZone = formation ? MovementZone.Normal : unit.rules.movementZone;
    const zone = formation ? undefined : map.getNativeMovementZoneId(unit.tile, movementZone, unit.onBridge);
    const restrictZone = zone !== undefined && zone !== 0xffff && zone !== nativeNoBridgeRecord;
    const { width, height } = map.mapBounds.getFullSize();
    const cellAt = (rx: number, ry: number) => map.tiles.getByMapCoords(rx, ry);
    const bridgeFacts = new Map<ScenarioTile, ReturnType<typeof readNearbyCellBridge<ScenarioTile>>>();
    const bridgeAt = (tile: ScenarioTile) => {
      if (!bridgeFacts.has(tile)) bridgeFacts.set(tile, readNearbyCellBridge(tile, cellAt,
        candidate => map.getObjectsOnTile(candidate) as NearbyCellBridgeObject<ScenarioTile>[]));
      return bridgeFacts.get(tile)!;
    };
    // Actions 47/58 request one cell in the member's movement zone. Actions
    // 53/54 instead request a 3×3 rectangle, with no movement-zone filter.
    // Both exclude marked buildings, even along drivable factory exit lanes.
    const size = formation ? 3 : 1;
    return findNearbyPassableCell(origin, this.game.currentTick, {
      cellAt,
      radiusCap: (width + height) / 2,
      hasBridgeForwardSide: candidate => bridgeAt(candidate).forward,
      bridgeHeight: candidate => bridgeAt(candidate).height,
      admits: candidate => map.isWithinBounds(candidate),
      footprint: {
        width: size,
        height: size,
        admits: candidate => {
          if (speedType === SpeedType.Winged) return true;
          if (!candidate || (restrictZone && map.getNativeMovementZoneId(candidate, movementZone, false) !== zone)) return false;
          const occupants = map.tileOccupation.getGroundObjectsOnTile(candidate);
          const deck = bridgeAt(candidate).height !== undefined;
          const wall = occupants.find(object => object.isOverlay() && object.rules.wall);
          const crushWall = wall && (movementZone === MovementZone.Destroyer || movementZone === MovementZone.AmphibiousDestroyer ||
            movementZone === MovementZone.InfantryDestroyer || movementZone === MovementZone.CrusherAll ||
            wall.rules.crushable && (movementZone === MovementZone.Crusher || movementZone === MovementZone.AmphibiousCrusher));
          if (wall && !crushWall) return false;
          if (!deck) {
            const passable = formation
              ? map.terrain.getAllocatedTilePassableSpeed(candidate, speedType, unit.isInfantry(), false, [], true)
              : map.terrain.getPassableSpeed(candidate, speedType, unit.isInfantry(), false, [], true, undefined, !!crushWall);
            if (passable <= 0) return false;
          }
          return !occupants.some((object: typeof occupants[number] & { onBridge?: boolean }) =>
            object.isBuilding() || object.isTerrain?.() ? !deck :
              object.isUnit() && object.zone !== ZoneType.Air && !!object.onBridge === deck);
        },
      },
    });
  }

  private findNativeTeamHead(instance: ScenarioTeamInstance): ScenarioUnit | undefined {
    return [...instance.units].reverse().find((unit) => unit.isSpawned && !unit.isDestroyed);
  }

  private getNativeTeamRival(owner: ScenarioPlayer): ScenarioPlayer | undefined {
    return this.getNativeAiEnemy(owner) ?? this.getScenarioEnemyHouse(owner);
  }

  private findNativeTeamLeader(instance: ScenarioTeamInstance): ScenarioUnit | undefined {
    let best: ScenarioUnit | undefined;
    let leadership = -1;
    for (const unit of [...instance.units].reverse()) {
      if (!unit.isSpawned || unit.isDestroyed) continue;
      const rating = (unit.rules as typeof unit.rules & { leadershipRating?: number }).leadershipRating ?? 5;
      if (rating <= leadership) continue;
      best = unit;
      leadership = rating;
    }
    return best;
  }

  private dispatchIndexedSpeech(index: number): void {
    const ini = Engine.getIni(Engine.getFileNameVariant('eva.ini'));
    const id = [...(ini.getSection('DialogList')?.entries.values() ?? [])][index];
    if (typeof id === 'string') this.game.events.dispatch(new TriggerEvaEvent(id));
  }

  private dispatchIndexedSound(index: number, tile: ScenarioTile): void {
    const id = [...(Engine.getSoundIni().getSection('SoundList')?.entries.values() ?? [])][index];
    if (typeof id === 'string') this.game.events.dispatch(new TriggerSoundFxEvent(id, tile));
  }

  private readonly isScenarioUnit = (value: object): value is ScenarioUnit =>
    'unitOrderTrait' in value && 'owner' in value && 'name' in value && 'isSpawned' in value;
}
