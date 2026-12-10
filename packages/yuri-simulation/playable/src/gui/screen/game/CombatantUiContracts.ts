import type { MapPanningMap } from '../../../engine/util/MapPanningHelper';
import type { CameraPan } from '../../../engine/renderable/CameraPan';
import type { MapLayerCamera } from '../../../engine/renderable/entity/map/MapLayerTypes';
import type { AlliancePlayer } from '../../../game/Alliances';
import type { EventType } from '../../../game/event/EventType';
import type { ObjectMorphEventPayload } from '../../../game/event/ObjectMorphEvent';
import type { GameEvent } from '../../../game/GameEventBus';
import type { Target } from '../../../game/Target';
import type { OrderTarget } from '../../../game/action/OrderUnitsAction';
import type { BoxedVar } from '../../../util/BoxedVar';
import type { EventLike } from '../../../util/event';
import type { SidebarCardClickEvent } from './component/hud/SidebarCard';
import { SidebarCategory } from './component/hud/viewmodel/SidebarModel';
import type {
  CombatantSidebarGame,
  CombatantSidebarModel,
  CombatantSidebarPlayer,
} from './component/hud/viewmodel/CombatantSidebarModel';
import type { PlacementBuildingRules, PlacementTile } from './worldInteraction/PlacementMode';
import type { PlacementConstructionWorker, PlacementGame, PlacementMode, PlacementPlayer } from './worldInteraction/PlacementMode';
import type { PendingPlacement, PendingPlacementGame, PendingPlacementHandler } from './worldInteraction/PendingPlacementHandler';
import type { SellMode, SellableObject } from './worldInteraction/SellMode';
import type { RepairMode } from './worldInteraction/RepairMode';
import type { BeaconMode } from './worldInteraction/BeaconMode';
import type { SpecialActionMode } from './worldInteraction/SpecialActionMode';
import type { PlanningMode } from './worldInteraction/PlanningMode';
import type { FollowRenderable } from './worldInteraction/keyboard/command/FollowUnitCmd';
import type {
  CombatantUnitSelectionHandler,
  UnitSelectionModel,
  UnitSelectionObject,
} from './worldInteraction/UnitSelectionTypes';

export type CombatantUiRules = Parameters<NonNullable<CombatantSidebarPlayer['production']>['getQueueForObject']>[0];
export type CombatantUiSpecialRules = Parameters<typeof SpecialActionMode.factory>[1];
export type CombatantUiPlacementMode = ReturnType<typeof PlacementMode.factory>;
export type CombatantUiPendingPlacementHandler = ReturnType<typeof PendingPlacementHandler.factory<PendingPlacement>>;
export type CombatantUiSellMode = ReturnType<typeof SellMode.factory>;
export type CombatantUiRepairMode = ReturnType<typeof RepairMode.factory>;
export type CombatantUiBeaconMode = ReturnType<typeof BeaconMode.factory>;
export type CombatantUiSpecialMode = ReturnType<typeof SpecialActionMode.factory>;
export type CombatantUiPlanningMode = InstanceType<typeof PlanningMode>;
export type CombatantUiQueuedPath = ReturnType<CombatantUiPlanningMode['exit']>[number];
export type CombatantUiOrderTarget = (InstanceType<typeof Target> & OrderTarget) | undefined;

export interface CombatantUiTile extends PlacementTile {
  x?: number;
  y?: number;
  z: number;
}

type CombatantUiPlanningUnit = ReturnType<ConstructorParameters<typeof PlanningMode>[5]['getSelectedUnits']>[number];

export type CombatantUiUnit = UnitSelectionObject & CombatantUiPlanningUnit & {
  id: number;
  name: string;
  owner: CombatantUiPlayer;
  rules: CombatantUiRules & {
    buildLimit: number;
    type: number;
  };
  transportTrait?: unknown;
  isSpawned: boolean;
  position: { subCell: number };
  tile: CombatantUiTile & { dx: number; dy: number };
  healthTrait: { health: number; level: number };
  isBuilding(): boolean;
  isTechno(): boolean;
  isVehicle(): boolean;
};

export interface CombatantUiAction {
  buildingId?: number;
  buildingRules?: PlacementBuildingRules;
  item?: CombatantUiRules;
  objectId?: number;
  orderType?: number;
  queue?: boolean;
  queueType?: number;
  quantity?: number;
  superWeaponType?: number;
  target?: unknown;
  tile?: { x: number; y: number };
  tile2?: { x: number; y: number };
  toPlayer?: AlliancePlayer;
  toggle?: boolean;
  unitIds?: number[];
  updateType?: number;
}

export interface CombatantUiActionFactory {
  create(actionType: number): CombatantUiAction;
}

export interface CombatantUiActionQueue {
  dequeueLast(): CombatantUiAction | undefined;
  getLast(): CombatantUiAction | undefined;
  push(action: CombatantUiAction): void;
}

export interface CombatantUiProduction extends NonNullable<CombatantSidebarPlayer['production']> {
  getAllQueues(): Array<{
    getFirst(): { rules: CombatantUiRules };
    status: number;
    type: number;
  }>;
}

export type CombatantUiPlayer = AlliancePlayer & Omit<CombatantSidebarPlayer, 'getOwnedObjectsByType' | 'superWeaponsTrait'> & PlacementPlayer & ConstructorParameters<typeof PlanningMode>[0] & {
  credits: number;
  production: CombatantUiProduction;
  startLocation: number;
  superWeaponsTrait: {
    getAll(): Array<{
      rules: CombatantUiSpecialRules;
      status: number;
    }>;
  };
  getOwnedObjects(): CombatantUiUnit[];
  getOwnedObjectsByType: ConstructorParameters<typeof PlanningMode>[0]['getOwnedObjectsByType'] & ((type: number, includeLimbo?: boolean) => CombatantUiUnit[]);
};

export interface CombatantUiWorld {
  onObjectRemoved: EventLike<CombatantUiUnit>;
  onObjectSpawned: EventLike<CombatantUiUnit>;
}

export interface CombatantUiGameEvents {
  subscribe(listener: (event: GameEvent) => void): () => void;
  subscribe(
    type: EventType.ObjectMorph,
    listener: (event: ObjectMorphEventPayload<CombatantUiUnit, CombatantUiUnit>) => void,
  ): () => void;
  subscribe(
    type: number,
    listener: (event: {
      drain?: number;
      power?: number;
      prevOwner: CombatantUiPlayer;
      source: CombatantUiUnit;
      target: CombatantUiUnit & CombatantUiPlayer;
      type?: number;
    }) => void,
  ): () => void;
}

export type CombatantUiGame = CombatantSidebarGame & PlacementGame & {
  alliances: {
    areAllied(left: CombatantUiPlayer, right: CombatantUiPlayer): boolean;
    canRequestAlliance(player: CombatantUiPlayer): boolean;
  };
  art: Parameters<CombatantSidebarModel['updateAvailableObjects']>[0] & PlacementGame['art'];
  events: CombatantUiGameEvents & PendingPlacementGame<PendingPlacement>['events'];
  sellTrait: CombatantSidebarGame['sellTrait'] & {
    computeRefundValue(gameObject: SellableObject): number;
  };
  getConstructionWorker: PlacementGame['getConstructionWorker'] & ((player: CombatantUiPlayer) => PlacementConstructionWorker);
  getUnitSelection(): UnitSelectionModel<CombatantUiUnit>;
  getWorld(): CombatantUiWorld;
  map: Omit<MapPanningMap, 'tiles'> & {
    startingLocations: Array<{ x: number; y: number }>;
    tiles: Omit<MapPanningMap['tiles'], 'getByMapCoords'> & {
      getByMapCoords(x: number, y: number): CombatantUiTile;
    };
    getObjectsOnTile(tile: PlacementTile): CombatantUiUnit[];
  };
  mapShroudTrait: {
    revealMap(player: CombatantUiPlayer, game: CombatantUiGame): void;
  };
  rules: CombatantSidebarGame['rules'] & {
    audioVisual: {
      creditTicks: readonly [string, string];
    };
    general: {
      maxWaypointPathLength: number;
      padAircraft: string[];
      prerequisiteProcAlternate?: string[];
    };
    mpDialogSettings: {
      alliesAllowed: boolean;
      allyChangeAllowed: boolean;
    };
    superWeaponRules: Parameters<typeof SpecialActionMode.factory>[0];
  };
};

export type CombatantUiSelectionHandler = CombatantUnitSelectionHandler<UnitSelectionObject> & {
  deselectAll(): void;
  getHash(): number;
};

export type CombatantUiWorldInteraction = InstanceType<
  typeof import('./worldInteraction/WorldInteraction').WorldInteraction
>;

export interface CombatantUiWorldInteractionFactory {
  create(): CombatantUiWorldInteraction;
}

export interface CombatantUiHud {
  onCommandBarButtonClick: EventLike<number>;
  onCreditsTick: EventLike<string>;
  onMessagesTick: EventLike<void>;
  onRepairButtonClick: EventLike<void>;
  onScrollButtonClick: EventLike<boolean>;
  onSellButtonClick: EventLike<void>;
  onSidebarSlotClick: EventLike<CombatantUiSidebarSlotClick>;
  onSidebarTabClick: EventLike<SidebarCategory>;
}

export interface CombatantUiRenderer {
  onFrame: EventLike<number>;
}

export interface CombatantUiWorldScene {
  add(object: unknown): void;
  /** Unique MapLayerCamera — PlacementGrid / PendingPlacement. */
  camera: MapLayerCamera;
  cameraPan: InstanceType<typeof CameraPan>;
  onBeforeCameraUpdate: EventLike<number>;
  remove(object: unknown): void;
}

export interface CombatantUiSound {
  play(sound: number | string, channel: number): void;
}

export interface CombatantUiSoundHandler {
  handleAvailableObjectsUpdate(objects: unknown): void;
  handleOrderPushed(unit: import('./SoundHandlerTypes').SoundHandlerOrderObject | undefined, orderType: number, feedbackType: number): void;
  handleProductionQueueUpdate(queue: unknown): void;
  handleSelectionChangeEvent(event: unknown): void;
}

export interface CombatantUiMessageList {
  addUiFeedbackMessage(message: string): void;
}

export interface CombatantUiStrings {
  get(key: string): string;
}

export interface CombatantUiGameMenu {
  onToggleAlliance: EventLike<boolean, AlliancePlayer>;
  open(): void;
  openDiplo(): void;
}

export interface CombatantUiPointer {
  hasPointerType(pointerType: number): boolean;
  setPointerType(pointerType: number, frameNumber?: number, showUnlockedCursor?: boolean): void;
}

export interface CombatantUiTauntHandler {
  sendTaunt(index: number): void;
}

export interface CombatantUiRenderableManager {
  getRenderableByGameObject(unit: UnitSelectionObject): FollowRenderable | undefined;
}

export interface CombatantUiSuperWeaponFxHandler {
  createChronoSphereAnim(tile: CombatantUiTile): void;
  disposeChronoSphereAnim(): void;
}

export interface CombatantUiBeaconFxHandler {
  canPingLocation(player: CombatantUiPlayer, tile: PlacementTile): boolean;
}

export interface CombatantUiMessageBoxApi {
  show(content: unknown, buttonText: string): void;
}

export type CombatantUiSidebarSlotClick = SidebarCardClickEvent;

export interface CombatantUiRuntimeVars {
  cheatsEnabled: BoxedVar<boolean>;
  fps: BoxedVar<boolean>;
  persistentHoverTags: BoxedVar<boolean>;
}

export interface CombatantUiInstance {
  init(hud: CombatantUiHud): void;
  handleHudChange(hud: CombatantUiHud): void;
  dispose(): void;
  readonly worldInteraction: CombatantUiWorldInteraction;
}

export interface CombatantUiConstructor {
  new (
    game: CombatantUiGame,
    player: CombatantUiPlayer,
    isSinglePlayer: boolean,
    actionQueue: CombatantUiActionQueue,
    actionFactory: CombatantUiActionFactory,
    sidebarModel: CombatantSidebarModel,
    renderer: CombatantUiRenderer,
    worldScene: CombatantUiWorldScene,
    soundHandler: CombatantUiSoundHandler,
    messageList: CombatantUiMessageList,
    sound: CombatantUiSound,
    eva: { play(sound: string): void },
    worldInteractionFactory: CombatantUiWorldInteractionFactory,
    gameMenu: CombatantUiGameMenu,
    pointer: CombatantUiPointer,
    runtimeVars: CombatantUiRuntimeVars,
    speedCheat: BoxedVar<boolean>,
    strings: CombatantUiStrings,
    tauntHandler: CombatantUiTauntHandler | undefined,
    renderableManager: CombatantUiRenderableManager,
    superWeaponFxHandler: CombatantUiSuperWeaponFxHandler,
    beaconFxHandler: CombatantUiBeaconFxHandler,
    messageBoxApi: CombatantUiMessageBoxApi,
    discordUrl: string | undefined,
  ): CombatantUiInstance;
}
