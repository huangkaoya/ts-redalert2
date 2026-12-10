import type { ChannelType } from "../../../engine/sound/ChannelType";
import type { SoundKey } from "../../../engine/sound/SoundKey";
import type { SoundSpecLike } from "../../../engine/sound/SoundSpec";
import type {
  QueueStatus,
  QueueType,
} from "../../../game/player/production/ProductionQueue";
import type { MapTilePosition3d } from "../../../game/map/TileTypes";
import type { EventType } from "../../../game/event/EventType";
import type { GattlingReportEvent } from "../../../game/event/GattlingReportEvent";
import type { MindControlReleaseEvent } from "../../../game/event/MindControlReleaseEvent";
import type { MindControlOverloadEvent } from "../../../game/event/MindControlOverloadEvent";
import type { AllianceChangeEventPayload } from "../../../game/event/AllianceChangeEvent";
import type { BridgeRepairEventPayload } from "../../../game/event/BridgeRepairEvent";
import type { BuildingFailedPlaceEventPayload } from "../../../game/event/BuildingFailedPlaceEvent";
import type { BuildingCaptureEventPayload } from "../../../game/event/BuildingCaptureEvent";
import type { BuildingEvacuateEventPayload } from "../../../game/event/BuildingEvacuateEvent";
import type { BuildingGarrisonEventPayload } from "../../../game/event/BuildingGarrisonEvent";
import type { BuildingInfiltrationEventPayload } from "../../../game/event/BuildingInfiltrationEvent";
import type { BuildingPlaceEventPayload } from "../../../game/event/BuildingPlaceEvent";
import type { BuildingRepairFullEventPayload } from "../../../game/event/BuildingRepairFullEvent";
import type { BuildingRepairStartEventPayload } from "../../../game/event/BuildingRepairStartEvent";
import type { BuildStatusChangeEventPayload } from "../../../game/event/BuildStatusChangeEvent";
import type { CratePickupEventPayload } from "../../../game/event/CratePickupEvent";
import type { DeployNotAllowedEventPayload } from "../../../game/event/DeployNotAllowedEvent";
import type { EnterTransportEventPayload } from "../../../game/event/EnterTransportEvent";
import type { InsufficientFundsEventPayload } from "../../../game/event/InsufficientFundsEvent";
import type { LeaveTransportEventPayload } from "../../../game/event/LeaveTransportEvent";
import type { ObjectMorphEventPayload } from "../../../game/event/ObjectMorphEvent";
import type { ObjectDestroyEventPayload } from "../../../game/event/ObjectDestroyEvent";
import type { ObjectSellEventPayload } from "../../../game/event/ObjectSellEvent";
import type { ObjectSpawnEventPayload } from "../../../game/event/ObjectSpawnEvent";
import type { ObjectUnspawnEventPayload } from "../../../game/event/ObjectUnspawnEvent";
import type { PlayerDefeatedEventPayload } from "../../../game/event/PlayerDefeatedEvent";
import type { PlayerDroppedEventPayload } from "../../../game/event/PlayerDroppedEvent";
import type { PlayerResignedEventPayload } from "../../../game/event/PlayerResignedEvent";
import type { PowerLowEventPayload } from "../../../game/event/PowerLowEvent";
import type { PrimaryFactoryChangeEventPayload } from "../../../game/event/PrimaryFactoryChangeEvent";
import type { RadarOnOffEventPayload } from "../../../game/event/RadarOnOffEvent";
import type { RallyPointChangeEventPayload } from "../../../game/event/RallyPointChangeEvent";
import type { ShipSubmergeChangeEventPayload } from "../../../game/event/ShipSubmergeChangeEvent";
import type { StalemateDetectEventPayload } from "../../../game/event/StalemateDetectEvent";
import type { UnitPromoteEventPayload } from "../../../game/event/UnitPromoteEvent";
import type { UnitRecycleEventPayload } from "../../../game/event/UnitRecycleEvent";
import type { UnitRepairFinishEventPayload } from "../../../game/event/UnitRepairFinishEvent";
import type { UnitRepairStartEventPayload } from "../../../game/event/UnitRepairStartEvent";
import type { LandType } from "../../../game/type/LandType";
import type { UnitSelectionUpdate } from "./worldInteraction/UnitSelectionTypes";
import type {
  MessageListPlayer,
  MessageListState,
} from "./component/hud/viewmodel/MessageList";

/** Presence bag for SoundHandler branches that only test truthiness. */
export interface SoundHandlerPresenceTrait {}

export interface SoundHandlerPoint extends ThreeVector3Like {}

export interface SoundHandlerTile extends MapTilePosition3d {}

export interface SoundHandlerPlayer extends MessageListPlayer {
  aiDifficulty: number;
  isAi: boolean;
  isObserver: boolean;
  name: string;
  resigned: boolean;
}

export interface SoundHandlerAudio {
  getSoundSpec(key: SoundHandlerSoundId): SoundSpecLike | undefined;
  play(
    key: SoundHandlerSoundId,
    channel: ChannelType,
  ): SoundHandlerPlaybackHandle | undefined;
}

export interface SoundHandlerPlaybackHandle {
  isPlaying(): boolean;
  stop(): void;
}

export type SoundHandlerSoundId = SoundKey | string;

export interface SoundHandlerWorldSoundObject {
  isBuilding(): boolean;
  isDisposed: boolean;
  isInfantry(): boolean;
  isUnit(): boolean;
  onBridge: boolean;
  owner: SoundHandlerPlayer;
  position: { worldPosition: SoundHandlerPoint };
  rules: {
    name: string;
  };
  tile: {
    onBridgeLandType?: LandType;
    rx: number;
    ry: number;
  };
  tileElevation: number;
}

export interface SoundHandlerWorldSound {
  playEffect(
    key: SoundHandlerSoundId,
    objectOrPosition: SoundHandlerWorldSoundObject | SoundHandlerPoint,
    player?: SoundHandlerPlayer,
    gain?: number,
  ): SoundHandlerPlaybackHandle | undefined;
}

export interface SoundHandlerEva {
  play(name: string, queue?: boolean): void;
  removeQueued(name: string): void;
}

export interface SoundHandlerMessageList extends MessageListState {
  addSystemMessage(
    text: string,
    playerOrColor: SoundHandlerPlayer | string,
    durationSeconds?: number,
    key?: string,
  ): void;
  addUiFeedbackMessage(text: string): void;
}

export interface SoundHandlerStrings {
  get(key: string, ...arguments_: Array<number | string>): string;
}

export interface SoundHandlerEventBus<Event> {
  subscribe(listener: (event: Event) => void): () => void;
}

export interface SoundHandlerGame {
  alliances: {
    areAllied(left: SoundHandlerPlayer, right: SoundHandlerPlayer): boolean;
  };
  map: {
    getGroundObjectsOnTile(tile: SoundHandlerTile): SoundHandlerRadarObject[];
    tileOccupation?: { getBridgeOnTile(tile: SoundHandlerTile): { tileElevation: number } | undefined };
  };
  rules: {
    audioVisual: {
      conditionRed: number;
      conditionYellow: number;
      impactLandSound: string;
      impactWaterSound: string;
      psychicDominatorActivateSound?: string;
      geneticMutatorActivateSound?: string;
      mindClearedSound?: string;
      masterMindOverloadDeathSound?: string;
      enterGrinderSound?: string;
    };
    crateRules: {
      healCrateSound: string;
    };
    ai: {
      buildTech: string[];
    };
  };
}

export interface SoundHandlerUnit extends SoundHandlerWorldSoundObject {
  gattlingTrait?: SoundHandlerPresenceTrait;
  isCrashing: boolean;
  rules: {
    name: string;
    chronoInSound?: string;
    chronoOutSound?: string;
    deploySound?: string;
    undeploySound?: string;
  };
}

export interface SoundHandlerUnitDeployEvent {
  deployType: string;
  unit: SoundHandlerUnit;
  animation?: { startSound?: string };
}

export interface SoundHandlerObjectTeleportEvent {
  isChronoshift: boolean;
  prevTile: SoundHandlerTile;
  target: SoundHandlerUnit;
}

export interface SoundHandlerWeapon {
  rules: {
    report: string[];
  };
  type: number;
  warhead: {
    rules: {
      electricAssault: boolean;
    };
  };
}

export interface SoundHandlerWeaponFireEvent {
  gameObject: SoundHandlerUnit;
  weapon: SoundHandlerWeapon;
}

export type SoundHandlerGattlingReportEvent = GattlingReportEvent<SoundHandlerUnit>;

export interface SoundHandlerDamageTarget extends SoundHandlerWorldSoundObject {
  healthTrait: {
    health: number;
    maxHitPoints: number;
  };
  isBuilding(): boolean;
  isTechno(): boolean;
  rules: {
    name: string;
    voiceFeedback?: string;
  };
  wallTrait?: SoundHandlerPresenceTrait;
}

export interface SoundHandlerInflictDamageEvent {
  damageHitPoints: number;
  target: SoundHandlerDamageTarget;
}

export interface SoundHandlerRadarObject {
  isBuilding(): boolean;
  superWeaponTrait?: {
    getSuperWeapon(object: SoundHandlerRadarObject):
      | {
          rules: { type: number | undefined };
        }
      | undefined;
  };
}

export interface SoundHandlerRadarEvent {
  radarEventType: number;
  target: SoundHandlerPlayer;
  tile: SoundHandlerTile;
}

export interface SoundHandlerSuperWeaponReadyEvent {
  target: {
    owner: SoundHandlerPlayer;
    rules: { type: number | undefined };
  };
}

export interface SoundHandlerSuperWeaponActivateEvent {
  atTile: SoundHandlerTile;
  noSfxWarning: boolean;
  owner: SoundHandlerPlayer;
  target: number;
}

export interface SoundHandlerLightningStormManifestEvent {
  target: SoundHandlerTile;
}

export interface SoundHandlerWarheadDetonateEvent {
  isLightningStrike: boolean;
  position: SoundHandlerPoint;
}

export interface SoundHandlerAuxSoundObject extends SoundHandlerWorldSoundObject {
  rules: {
    name: string;
    auxSound1?: string;
    auxSound2?: string;
  };
}

export interface SoundHandlerObjectLiftOffEvent {
  gameObject: SoundHandlerAuxSoundObject;
}

export interface SoundHandlerObjectLandEvent {
  gameObject: SoundHandlerAuxSoundObject;
}

export interface SoundHandlerObjectCrashingEvent {
  gameObject: SoundHandlerWorldSoundObject & {
    rules: { name: string; crashingSound?: string; voiceCrashing?: string };
  };
}

export interface SoundHandlerLifecycleObject
  extends SoundHandlerWorldSoundObject {
  isBuilding(): boolean;
  isInfantry(): boolean;
  isTechno(): boolean;
  rules: {
    name: string;
    createSound?: string;
    spySat?: boolean;
  };
  stance: number;
}

export type SoundHandlerObjectSpawnEvent = ObjectSpawnEventPayload<SoundHandlerLifecycleObject>;

export type SoundHandlerObjectUnspawnEvent = ObjectUnspawnEventPayload<SoundHandlerLifecycleObject>;

export type SoundHandlerObjectMorphEvent = ObjectMorphEventPayload<
  unknown,
  SoundHandlerLifecycleObject
>;

export type SoundHandlerShipSubmergeChangeEvent = ShipSubmergeChangeEventPayload<SoundHandlerWorldSoundObject>;

export type SoundHandlerBridgeRepairEvent = BridgeRepairEventPayload<
  SoundHandlerPlayer,
  SoundHandlerTile
>;

export interface SoundHandlerBuildingSoundObject
  extends SoundHandlerWorldSoundObject {
  isBuilding(): boolean;
  poweredTrait?: SoundHandlerPresenceTrait;
  rules: {
    name: string;
    notWorkingSound?: string;
    spySat?: boolean;
    wall?: boolean;
  };
}

export type SoundHandlerBuildStatusChangeEvent = BuildStatusChangeEventPayload<
  SoundHandlerBuildingSoundObject,
  number
>;

export type SoundHandlerBuildingPlaceEvent = BuildingPlaceEventPayload<SoundHandlerBuildingSoundObject>;

export type SoundHandlerBuildingFailedPlaceEvent = BuildingFailedPlaceEventPayload<
  SoundHandlerPlayer,
  SoundHandlerTile
>;

export type SoundHandlerObjectSellEvent = ObjectSellEventPayload<SoundHandlerBuildingSoundObject>;

export type SoundHandlerBuildingRepairFullEvent = BuildingRepairFullEventPayload<
  SoundHandlerWorldSoundObject,
  SoundHandlerPlayer
>;

export interface SoundHandlerBuildingCaptureTarget {
  owner: SoundHandlerPlayer;
  rules: { needsEngineer: boolean };
}

export type SoundHandlerBuildingCaptureEvent = BuildingCaptureEventPayload<SoundHandlerBuildingCaptureTarget, SoundHandlerPlayer>;

export interface SoundHandlerBuildingInfiltrationTarget {
  factoryTrait?: { type: number };
  name: string;
  owner: SoundHandlerPlayer;
  rules: {
    power: number;
    radar: boolean;
    storage: boolean;
  };
}

export interface SoundHandlerBuildingInfiltrationSource {
  owner: SoundHandlerPlayer;
}

export type SoundHandlerBuildingInfiltrationEvent = BuildingInfiltrationEventPayload<
  SoundHandlerBuildingInfiltrationTarget,
  SoundHandlerBuildingInfiltrationSource
>;

export type SoundHandlerBuildingGarrisonEvent = BuildingGarrisonEventPayload<SoundHandlerWorldSoundObject>;

export type SoundHandlerBuildingEvacuateEvent = BuildingEvacuateEventPayload<
  unknown,
  SoundHandlerPlayer
>;

export type SoundHandlerRepairStartEvent =
  | BuildingRepairStartEventPayload<SoundHandlerWorldSoundObject>
  | UnitRepairStartEventPayload<SoundHandlerWorldSoundObject>;

export interface SoundHandlerRepairSource {
  rules: { hospital: boolean };
}

export type SoundHandlerUnitRepairFinishEvent = UnitRepairFinishEventPayload<
  SoundHandlerWorldSoundObject,
  SoundHandlerRepairSource
>;

export type SoundHandlerPlayerDefeatedEvent = PlayerDefeatedEventPayload<SoundHandlerPlayer>;

export type SoundHandlerPlayerResignedEvent = PlayerResignedEventPayload<SoundHandlerPlayer>;

export type SoundHandlerPlayerDroppedEvent = PlayerDroppedEventPayload<SoundHandlerPlayer>;

export type SoundHandlerDeployNotAllowedEvent = DeployNotAllowedEventPayload<SoundHandlerWorldSoundObject>;

export type SoundHandlerPowerLowEvent = PowerLowEventPayload<SoundHandlerPlayer>;

export type SoundHandlerRadarOnOffEvent = RadarOnOffEventPayload<SoundHandlerPlayer>;

export type SoundHandlerInsufficientFundsEvent = InsufficientFundsEventPayload<SoundHandlerPlayer>;

export type SoundHandlerRallyPointChangeEvent = RallyPointChangeEventPayload<SoundHandlerWorldSoundObject>;

export type SoundHandlerPrimaryFactoryChangeEvent = PrimaryFactoryChangeEventPayload<SoundHandlerWorldSoundObject>;

export interface SoundHandlerAlliance {
  players: {
    first: SoundHandlerPlayer;
    has(player: SoundHandlerPlayer): boolean;
    second: SoundHandlerPlayer;
  };
}

export type SoundHandlerAllianceChangeEvent = AllianceChangeEventPayload<
  SoundHandlerAlliance,
  SoundHandlerPlayer
>;

export interface SoundHandlerPromotedUnit {
  owner: SoundHandlerPlayer;
  veteranLevel: number;
}

export type SoundHandlerUnitPromoteEvent = UnitPromoteEventPayload<SoundHandlerPromotedUnit>;

export interface SoundHandlerTransportSoundObject
  extends SoundHandlerWorldSoundObject {
  rules: {
    name: string;
    enterTransportSound?: string;
    leaveTransportSound?: string;
  };
}

export type SoundHandlerEnterTransportEvent = EnterTransportEventPayload<SoundHandlerTransportSoundObject>;

export type SoundHandlerLeaveTransportEvent = LeaveTransportEventPayload<SoundHandlerTransportSoundObject>;

export interface SoundHandlerRecycleUnit extends SoundHandlerWorldSoundObject {
  rules: { name: string; dieSound?: string };
}

export type SoundHandlerUnitRecycleEvent = UnitRecycleEventPayload<SoundHandlerRecycleUnit>;

export interface SoundHandlerCratePowerup {
  type: number;
}

export type SoundHandlerCratePickupEvent = CratePickupEventPayload<
  SoundHandlerCratePowerup,
  SoundHandlerPlayer,
  unknown,
  SoundHandlerTile
>;

export type SoundHandlerStalemateDetectEvent = StalemateDetectEventPayload;

export interface SoundHandlerDestroyTarget {
  deathType: number;
  fromPlayer: SoundHandlerPlayer;
  fromWeapon: {
    warhead: { rules: { ivanBomb: boolean; mindControl: boolean } };
  };
  isBuilding(): boolean;
  isInfantry(): boolean;
  isProjectile(): boolean;
  isSinker: boolean;
  isTechno(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
  isCrashing: boolean;
  owner: SoundHandlerPlayer;
  position: { worldPosition: SoundHandlerPoint };
  rules: {
    crushSound?: SoundHandlerSoundId;
    dieSound?: SoundHandlerSoundId;
    impactLandSound?: SoundHandlerSoundId;
    spawned?: boolean;
  };
  zone: number;
}

export type SoundHandlerObjectDestroyEvent = ObjectDestroyEventPayload<
  SoundHandlerDestroyTarget,
  unknown
>;

export interface SoundHandlerOrderObject {
  rules: {
    voiceAttack?: SoundHandlerSoundId;
    voiceCapture?: SoundHandlerSoundId;
    voiceEnter?: SoundHandlerSoundId;
    voiceMove?: SoundHandlerSoundId;
    voiceSpecialAttack?: SoundHandlerSoundId;
  };
}

export interface SoundHandlerSelectionObject {
  owner: SoundHandlerPlayer;
  slaveOwner?: object;
  rules: {
    cost: number;
    voiceSelect?: string;
    voiceSelectEnslaved?: string;
  };
}

export type SoundHandlerSelectionChangeEvent = UnitSelectionUpdate<SoundHandlerSelectionObject>;

export interface SoundHandlerAvailableObject {
  name: string;
}

export interface SoundHandlerProductionQueue {
  getFirst(): { rules: { type: number } } | undefined;
  status: QueueStatus;
  type: QueueType;
}

type SoundHandlerTypedEvent<Type extends EventType, Payload extends object = {}> =
  Payload & { type: Type };

export type SoundHandlerGameEvent =
  | SoundHandlerTypedEvent<EventType.Cheer>
  | SoundHandlerTypedEvent<
      EventType.UnitDeployUndeploy,
      SoundHandlerUnitDeployEvent
    >
  | SoundHandlerTypedEvent<EventType.ObjectTeleport, SoundHandlerObjectTeleportEvent>
  | SoundHandlerTypedEvent<EventType.WeaponFire, SoundHandlerWeaponFireEvent>
  | SoundHandlerGattlingReportEvent
  | MindControlReleaseEvent
  | MindControlOverloadEvent
  | SoundHandlerTypedEvent<EventType.InflictDamage, SoundHandlerInflictDamageEvent>
  | SoundHandlerTypedEvent<EventType.RadarEvent, SoundHandlerRadarEvent>
  | SoundHandlerTypedEvent<
      EventType.SuperWeaponReady,
      SoundHandlerSuperWeaponReadyEvent
    >
  | SoundHandlerTypedEvent<
      EventType.SuperWeaponActivate,
      SoundHandlerSuperWeaponActivateEvent
    >
  | SoundHandlerTypedEvent<EventType.SuperWeaponBusy, { target: number; player: SoundHandlerPlayer }>
  | SoundHandlerTypedEvent<
      EventType.LightningStormManifest,
      SoundHandlerLightningStormManifestEvent
    >
  | SoundHandlerTypedEvent<EventType.WarheadDetonate, SoundHandlerWarheadDetonateEvent>
  | SoundHandlerTypedEvent<EventType.ObjectLiftOff, SoundHandlerObjectLiftOffEvent>
  | SoundHandlerTypedEvent<EventType.ObjectLand, SoundHandlerObjectLandEvent>
  | SoundHandlerTypedEvent<EventType.ObjectCrashing, SoundHandlerObjectCrashingEvent>
  | SoundHandlerTypedEvent<EventType.ObjectDestroy, SoundHandlerObjectDestroyEvent>
  | SoundHandlerTypedEvent<EventType.ObjectSpawn, SoundHandlerObjectSpawnEvent>
  | SoundHandlerTypedEvent<EventType.ObjectUnspawn, SoundHandlerObjectUnspawnEvent>
  | SoundHandlerTypedEvent<EventType.ObjectMorph, SoundHandlerObjectMorphEvent>
  | SoundHandlerTypedEvent<
      EventType.ShipSubmergeChange,
      SoundHandlerShipSubmergeChangeEvent
    >
  | SoundHandlerTypedEvent<EventType.BridgeRepair, SoundHandlerBridgeRepairEvent>
  | SoundHandlerTypedEvent<
      EventType.BuildStatusChange,
      SoundHandlerBuildStatusChangeEvent
    >
  | SoundHandlerTypedEvent<EventType.BuildingPlace, SoundHandlerBuildingPlaceEvent>
  | SoundHandlerTypedEvent<
      EventType.BuildingFailedPlace,
      SoundHandlerBuildingFailedPlaceEvent
    >
  | SoundHandlerTypedEvent<EventType.ObjectSell, SoundHandlerObjectSellEvent>
  | SoundHandlerTypedEvent<
      EventType.BuildingRepairFull,
      SoundHandlerBuildingRepairFullEvent
    >
  | SoundHandlerTypedEvent<
      EventType.BuildingCapture,
      SoundHandlerBuildingCaptureEvent
    >
  | SoundHandlerTypedEvent<
      EventType.BuildingInfiltration,
      SoundHandlerBuildingInfiltrationEvent
    >
  | SoundHandlerTypedEvent<
      EventType.BuildingGarrison,
      SoundHandlerBuildingGarrisonEvent
    >
  | SoundHandlerTypedEvent<
      EventType.BuildingEvacuate,
      SoundHandlerBuildingEvacuateEvent
    >
  | SoundHandlerTypedEvent<EventType.BuildingRepairStart, SoundHandlerRepairStartEvent>
  | SoundHandlerTypedEvent<EventType.UnitRepairStart, SoundHandlerRepairStartEvent>
  | SoundHandlerTypedEvent<
      EventType.UnitRepairFinish,
      SoundHandlerUnitRepairFinishEvent
    >
  | SoundHandlerTypedEvent<EventType.PlayerDefeated, SoundHandlerPlayerDefeatedEvent>
  | SoundHandlerTypedEvent<EventType.PlayerResigned, SoundHandlerPlayerResignedEvent>
  | SoundHandlerTypedEvent<EventType.PlayerDropped, SoundHandlerPlayerDroppedEvent>
  | SoundHandlerTypedEvent<
      EventType.DeployNotAllowed,
      SoundHandlerDeployNotAllowedEvent
    >
  | SoundHandlerTypedEvent<EventType.PowerLow, SoundHandlerPowerLowEvent>
  | SoundHandlerTypedEvent<EventType.RadarOnOff, SoundHandlerRadarOnOffEvent>
  | SoundHandlerTypedEvent<
      EventType.InsufficientFunds,
      SoundHandlerInsufficientFundsEvent
    >
  | SoundHandlerTypedEvent<
      EventType.RallyPointChange,
      SoundHandlerRallyPointChangeEvent
    >
  | SoundHandlerTypedEvent<
      EventType.PrimaryFactoryChange,
      SoundHandlerPrimaryFactoryChangeEvent
    >
  | SoundHandlerTypedEvent<EventType.AllianceChange, SoundHandlerAllianceChangeEvent>
  | SoundHandlerTypedEvent<EventType.UnitPromote, SoundHandlerUnitPromoteEvent>
  | SoundHandlerTypedEvent<EventType.EnterTransport, SoundHandlerEnterTransportEvent>
  | SoundHandlerTypedEvent<EventType.LeaveTransport, SoundHandlerLeaveTransportEvent>
  | SoundHandlerTypedEvent<EventType.UnitRecycle, SoundHandlerUnitRecycleEvent>
  | SoundHandlerTypedEvent<EventType.CratePickup, SoundHandlerCratePickupEvent>
  | SoundHandlerTypedEvent<EventType.StalemateDetect, SoundHandlerStalemateDetectEvent>
  | SoundHandlerTypedEvent<EventType.TriggerSoundFx, SoundHandlerTriggerSoundFxEvent>
  | SoundHandlerTypedEvent<
      EventType.TriggerStopSoundFx,
      SoundHandlerTriggerStopSoundFxEvent
    >
  | SoundHandlerTypedEvent<EventType.TriggerEva, SoundHandlerTriggerEvaEvent>
  | SoundHandlerTypedEvent<EventType.TriggerText, SoundHandlerTriggerTextEvent>;

export interface SoundHandlerTriggerSoundFxEvent {
  soundId: string;
  tile: SoundHandlerTile | undefined;
}

export interface SoundHandlerTriggerStopSoundFxEvent {
  tile: SoundHandlerTile;
}

export interface SoundHandlerTriggerEvaEvent {
  soundId: string;
}

export interface SoundHandlerTriggerTextEvent {
  label: string;
}

export interface SoundHandlerTriggerSoundState {
  handles: Map<string, SoundHandlerPlaybackHandle[]>;
  loops: Map<string, Map<SoundSpecLike, SoundHandlerPlaybackHandle>>;
}
