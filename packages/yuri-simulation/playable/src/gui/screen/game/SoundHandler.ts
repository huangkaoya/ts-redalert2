import * as __dep0 from "../../../game/order/OrderType";
import * as __dep1 from "../../../engine/sound/SoundKey";
import * as __dep2 from "../../../engine/sound/ChannelType";
import { CompositeDisposable } from "../../../util/disposable/CompositeDisposable";
import * as __dep4 from "../../../game/event/EventType";
import * as __dep5 from "../../../util/math";
import * as __dep6 from "./worldInteraction/UnitSelectionHandler";
import * as __dep7 from "../../../util/typeGuard";
import * as __dep8 from "../../../game/gameobject/Building";
import * as __dep9 from "../../../game/rules/TechnoRules";
import * as __dep10 from "../../../util/array";
import * as __dep11 from "../../../game/rules/general/RadarRules";
import * as __dep12 from "../../../game/player/production/ProductionQueue";
import * as __dep13 from "../../../engine/type/ObjectType";
import * as __dep14 from "../../../game/Coords";
import * as __dep15 from "../../../game/event/AllianceChangeEvent";
import * as __dep16 from "../../../game/gameobject/unit/VeteranLevel";
import * as __dep17 from "../../../game/order/OrderFeedbackType";
import * as __dep18 from "../../../game/gameopts/constants";
import * as __dep19 from "../../../game/gameobject/common/DeathType";
import * as __dep20 from "../../../game/WeaponType";
import * as __dep21 from "../../../game/gameobject/unit/ZoneType";
import * as __dep22 from "../../../game/type/SuperWeaponType";
import * as __dep23 from "../../../game/gameobject/infantry/StanceType";
import * as __dep24 from "../../../game/type/PowerupType";
import * as __dep25 from "../../../game/gameobject/unit/HealthLevel";
import * as __dep26 from "../../../game/trait/StalemateDetectTrait";
import * as __dep27 from "../../../engine/sound/SoundSpecs";
import * as NicknameCodecModule from "../../../util/nicknameCodec";

function displayPlayerName(name: string): string {
  const formatted = NicknameCodecModule.formatDisplayNickname?.(name);
  return typeof formatted === "string" && formatted ? formatted : name;
}
import type {
  SoundHandlerAllianceChangeEvent,
  SoundHandlerAudio,
  SoundHandlerBridgeRepairEvent,
  SoundHandlerBuildingCaptureEvent,
  SoundHandlerBuildingEvacuateEvent,
  SoundHandlerBuildingFailedPlaceEvent,
  SoundHandlerBuildingGarrisonEvent,
  SoundHandlerBuildingInfiltrationEvent,
  SoundHandlerBuildingPlaceEvent,
  SoundHandlerBuildingRepairFullEvent,
  SoundHandlerBuildStatusChangeEvent,
  SoundHandlerCratePickupEvent,
  SoundHandlerDeployNotAllowedEvent,
  SoundHandlerEnterTransportEvent,
  SoundHandlerEva,
  SoundHandlerEventBus,
  SoundHandlerGame,
  SoundHandlerGameEvent,
  SoundHandlerGattlingReportEvent,
  SoundHandlerInflictDamageEvent,
  SoundHandlerInsufficientFundsEvent,
  SoundHandlerOrderObject,
  SoundHandlerAvailableObject,
  SoundHandlerMessageList,
  SoundHandlerObjectMorphEvent,
  SoundHandlerObjectDestroyEvent,
  SoundHandlerObjectSpawnEvent,
  SoundHandlerObjectSellEvent,
  SoundHandlerPlaybackHandle,
  SoundHandlerPlayer,
  SoundHandlerPlayerDefeatedEvent,
  SoundHandlerPlayerDroppedEvent,
  SoundHandlerPlayerResignedEvent,
  SoundHandlerPowerLowEvent,
  SoundHandlerPrimaryFactoryChangeEvent,
  SoundHandlerRadarOnOffEvent,
  SoundHandlerRallyPointChangeEvent,
  SoundHandlerShipSubmergeChangeEvent,
  SoundHandlerSoundId,
  SoundHandlerRepairStartEvent,
  SoundHandlerProductionQueue,
  SoundHandlerSelectionChangeEvent,
  SoundHandlerStrings,
  SoundHandlerTile,
  SoundHandlerObjectUnspawnEvent,
  SoundHandlerObjectTeleportEvent,
  SoundHandlerObjectLandEvent,
  SoundHandlerObjectCrashingEvent,
  SoundHandlerObjectLiftOffEvent,
  SoundHandlerLightningStormManifestEvent,
  SoundHandlerLeaveTransportEvent,
  SoundHandlerRadarEvent,
  SoundHandlerRadarObject,
  SoundHandlerSuperWeaponActivateEvent,
  SoundHandlerSuperWeaponReadyEvent,
  SoundHandlerStalemateDetectEvent,
  SoundHandlerTriggerSoundFxEvent,
  SoundHandlerTriggerStopSoundFxEvent,
  SoundHandlerTriggerEvaEvent,
  SoundHandlerTriggerTextEvent,
  SoundHandlerTriggerSoundState,
  SoundHandlerWarheadDetonateEvent,
  SoundHandlerUnitDeployEvent,
  SoundHandlerUnitPromoteEvent,
  SoundHandlerUnitRecycleEvent,
  SoundHandlerUnitRepairFinishEvent,
  SoundHandlerWeaponFireEvent,
  SoundHandlerWorldSound,
} from "./SoundHandlerTypes";

const a = __dep0;
const N = __dep1;
const j = __dep2;
const L = __dep4;
const D = __dep5;
const o = __dep6;
const c = __dep7;
const F = __dep8;
const _ = __dep9;
const i = __dep10;
const U = __dep11;
const r = __dep12;
const s = __dep13;
const H = __dep14;
const G = __dep15;
const V = __dep16;
const n = __dep17;
const W = __dep18;
const z = __dep19;
const K = __dep20;
const q = __dep21;
const h = __dep22;
const $ = __dep23;
const Q = __dep24;
const u = __dep25;
const Y = __dep26;
const ae = __dep27;
const Z = new Map()
  .set(h.SuperWeaponType.MultiMissile, "EVA_NuclearSiloDetected")
  .set(h.SuperWeaponType.IronCurtain, "EVA_IronCurtainDetected")
  .set(h.SuperWeaponType.ChronoSphere, "EVA_ChronosphereDetected")
  .set(h.SuperWeaponType.LightningStorm, "EVA_WeatherDeviceReady")
  .set(h.SuperWeaponType.PsychicDominator, "EVA_PsychicDominatorDetected")
  .set(h.SuperWeaponType.GeneticConverter, "EVA_GeneticMutatorDetected");
const X = new Map()
  .set(h.SuperWeaponType.MultiMissile, "EVA_NuclearMissileReady")
  .set(h.SuperWeaponType.IronCurtain, "EVA_IronCurtainReady")
  .set(h.SuperWeaponType.ChronoSphere, "EVA_ChronosphereReady")
  .set(h.SuperWeaponType.LightningStorm, "EVA_LightningStormReady")
  .set(h.SuperWeaponType.ParaDrop, "EVA_ReinforcementsReady")
  .set(h.SuperWeaponType.AmerParaDrop, "EVA_ReinforcementsReady")
  .set(h.SuperWeaponType.PsychicDominator, "EVA_PsychicDominatorReady")
  .set(h.SuperWeaponType.GeneticConverter, "EVA_GeneticMutatorReady");
const J = new Map()
  .set(h.SuperWeaponType.MultiMissile, "EVA_NuclearMissileLaunched")
  .set(h.SuperWeaponType.IronCurtain, "EVA_IronCurtainActivated")
  .set(h.SuperWeaponType.ChronoSphere, "EVA_ChronosphereActivated")
  .set(h.SuperWeaponType.LightningStorm, "EVA_LightningStormCreated")
  .set(h.SuperWeaponType.PsychicDominator, "EVA_PsychicDominatorActivated")
  .set(h.SuperWeaponType.GeneticConverter, "EVA_GeneticMutatorActivated");
const ee = new Map().set(h.SuperWeaponType.MultiMissile, N.SoundKey.DigSound);
const te = new Map().set(
  h.SuperWeaponType.LightningStorm,
  "TXT_LIGHTNING_STORM_APPROACHING",
);
const ie = new Map([
  [Q.PowerupType.Veteran, N.SoundKey.CratePromoteSound],
  [Q.PowerupType.Money, N.SoundKey.CrateMoneySound],
  [Q.PowerupType.Reveal, N.SoundKey.CrateRevealSound],
  [Q.PowerupType.Firepower, N.SoundKey.CrateFireSound],
  [Q.PowerupType.Armor, N.SoundKey.CrateArmourSound],
  [Q.PowerupType.Speed, N.SoundKey.CrateSpeedSound],
  [Q.PowerupType.Unit, N.SoundKey.CrateUnitSound],
]);
const re = new Map([
  [Q.PowerupType.Armor, "EVA_UnitArmorUpgraded"],
  [Q.PowerupType.Firepower, "EVA_UnitFirePowerUpgraded"],
  [Q.PowerupType.Speed, "EVA_UnitSpeedUpgraded"],
]);
class d {
  private readonly game: SoundHandlerGame;
  private readonly worldSound: SoundHandlerWorldSound;
  private readonly eva: SoundHandlerEva;
  private readonly sound: SoundHandlerAudio;
  private readonly gameEvents: SoundHandlerEventBus<SoundHandlerGameEvent>;
  private readonly messageList: SoundHandlerMessageList;
  private readonly strings: SoundHandlerStrings;
  private player: SoundHandlerPlayer | undefined;
  private lastAvailableObjectNames: string[];
  private lastFeedbackTime: number | undefined;
  private lastQueueStatuses: Map<number, number>;
  private triggerSoundHandles: SoundHandlerTriggerSoundState["handles"];
  private triggerLoopSoundHandles: SoundHandlerTriggerSoundState["loops"];
  private readonly gattlingReports = new Map<object, SoundHandlerPlaybackHandle>();
  private readonly disposables: CompositeDisposable;

  constructor(
    game: SoundHandlerGame,
    worldSound: SoundHandlerWorldSound,
    eva: SoundHandlerEva,
    sound: SoundHandlerAudio,
    gameEvents: SoundHandlerEventBus<SoundHandlerGameEvent>,
    messageList: SoundHandlerMessageList,
    strings: SoundHandlerStrings,
    player: SoundHandlerPlayer | undefined,
  ) {
    ((this.game = game),
      (this.worldSound = worldSound),
      (this.eva = eva),
      (this.sound = sound),
      (this.gameEvents = gameEvents),
      (this.messageList = messageList),
      (this.strings = strings),
      (this.player = player),
      (this.lastAvailableObjectNames = []),
      (this.lastFeedbackTime = undefined),
      (this.lastQueueStatuses = new Map()),
      (this.triggerSoundHandles = new Map()),
      (this.triggerLoopSoundHandles = new Map()),
      (this.disposables = new CompositeDisposable()));
  }
  changeLocalPlayer(player: SoundHandlerPlayer): void {
    this.player = player;
    this.lastAvailableObjectNames = [];
    this.lastFeedbackTime = undefined;
    this.lastQueueStatuses.clear();
  }
  init() {
    this.disposables.add(
      this.gameEvents.subscribe((e) => this.handleGameEvent(e)),
    );
  }
  dispose() {
    this.disposables.dispose();
    for (const handle of this.gattlingReports.values()) handle.stop();
    this.gattlingReports.clear();
  }
  getTriggerSoundTileKey(e: SoundHandlerTile): string {
    return `${e.rx},${e.ry},${e.z}`;
  }
  private handleCheer(): void {
    this.sound.play(N.SoundKey.CheerSound, j.ChannelType.Effect);
  }
  private handleUnitDeployUndeploy(event: SoundHandlerUnitDeployEvent): void {
    const sound =
      event.animation ? event.animation.startSound : event.deployType === "undeploy"
        ? event.unit.rules.undeploySound
        : event.unit.rules.deploySound;
    if (sound) this.worldSound.playEffect(sound, event.unit, event.unit.owner);
  }
  private handleObjectTeleport(event: SoundHandlerObjectTeleportEvent): void {
    if (!event.isChronoshift) return;
    if (event.target.rules.chronoInSound)
      this.worldSound.playEffect(
        event.target.rules.chronoInSound,
        event.target,
        event.target.owner,
      );
    if (event.target.rules.chronoOutSound) {
      const previousPosition = H.Coords.tile3dToWorld(
        event.prevTile.rx + 0.5,
        event.prevTile.ry + 0.5,
        event.prevTile.z,
      );
      this.worldSound.playEffect(
        event.target.rules.chronoOutSound,
        previousPosition,
        event.target.owner,
      );
    }
  }
  private handleWeaponFire(event: SoundHandlerWeaponFireEvent): void {
    if (
      event.weapon.type === K.WeaponType.DeathWeapon &&
      event.gameObject.isCrashing
    )
      return;
    if (event.gameObject.gattlingTrait && event.weapon.type !== K.WeaponType.DeathWeapon) return;
    const reports = event.weapon.rules.report;
    if (reports.length) {
      const gain = event.weapon.warhead.rules.electricAssault ? 0.25 : 1;
      this.worldSound.playEffect(
        reports[D.getRandomInt(0, reports.length - 1)],
        event.gameObject.position.worldPosition,
        event.gameObject.owner,
        gain,
      );
    }
  }
  private handleGattlingReport(event: SoundHandlerGattlingReportEvent): void {
    const { gameObject, reports } = event;
    this.stopGattlingReport(gameObject);
    if (!reports.length) return;
    const report = reports[D.getRandomInt(0, reports.length - 1)];
    const handle = this.worldSound.playEffect(report, gameObject, gameObject.owner);
    if (handle) this.gattlingReports.set(gameObject, handle);
  }
  private stopGattlingReport(gameObject: object): void {
    this.gattlingReports.get(gameObject)?.stop();
    this.gattlingReports.delete(gameObject);
  }
  private handleInflictDamage(event: SoundHandlerInflictDamageEvent): void {
    const { target } = event;
    const health = target.healthTrait.health;
    if (!health || !target.isTechno()) return;
    if (target.isBuilding()) {
      if (target.wallTrait) return;
      const damagePercentage =
        (event.damageHitPoints / target.healthTrait.maxHitPoints) * 100;
      const { conditionRed, conditionYellow } = this.game.rules.audioVisual;
      const redThreshold = 100 * conditionRed;
      const yellowThreshold = 100 * conditionYellow;
      if (
        (health <= yellowThreshold &&
          yellowThreshold < health + damagePercentage) ||
        (health <= redThreshold && redThreshold < health + damagePercentage)
      )
        this.worldSound.playEffect(
          N.SoundKey.BuildingDamageSound,
          target,
          target.owner,
        );
      return;
    }
    const feedbackSound = target.rules.voiceFeedback;
    if (target.owner === this.player && feedbackSound && Math.random() > 0.9)
      this.worldSound.playEffect(feedbackSound, target, target.owner);
  }
  private handleRadarEvent(event: SoundHandlerRadarEvent): void {
    if (event.radarEventType === U.RadarEventType.BaseUnderAttack) {
      if (event.target === this.player) {
        this.eva.play("EVA_OurBaseIsUnderAttack");
        this.sound.play(N.SoundKey.BaseUnderAttackSound, j.ChannelType.Effect);
      } else if (
        this.player &&
        this.game.alliances.areAllied(this.player, event.target)
      ) {
        this.eva.play("EVA_OurAllyIsUnderAttack");
        this.sound.play(N.SoundKey.BaseUnderAttackSound, j.ChannelType.Effect);
      }
      return;
    }
    if (event.radarEventType === U.RadarEventType.HarvesterUnderAttack) {
      if (event.target === this.player)
        this.eva.play("EVA_OreMinerUnderAttack");
      return;
    }
    if (
      event.radarEventType !== U.RadarEventType.EnemyObjectSensed ||
      event.target !== this.player
    )
      return;
    const objects = this.game.map.getGroundObjectsOnTile(event.tile);
    const superWeaponBuilding = objects.find(
      (object) => object.isBuilding() && object.superWeaponTrait,
    );
    const superWeaponType =
      superWeaponBuilding?.superWeaponTrait?.getSuperWeapon(superWeaponBuilding)
        ?.rules.type;
    if (superWeaponType !== undefined) {
      const eva = Z.get(superWeaponType);
      if (eva) this.eva.play(eva);
    }
  }
  private handleSuperWeaponReady(
    event: SoundHandlerSuperWeaponReadyEvent,
  ): void {
    if (event.target.owner !== this.player) return;
    const eva =
      event.target.rules.type !== undefined
        ? X.get(event.target.rules.type)
        : undefined;
    if (eva) this.eva.play(eva);
  }
  private handleSuperWeaponActivate(
    event: SoundHandlerSuperWeaponActivateEvent,
  ): void {
    if (!event.noSfxWarning) {
      const eva = J.get(event.target);
      if (eva) this.eva.play(eva, true);
      const av = this.game.rules.audioVisual;
      const launchSound = event.target === h.SuperWeaponType.PsychicDominator
        ? av.psychicDominatorActivateSound
        : event.target === h.SuperWeaponType.GeneticConverter ? av.geneticMutatorActivateSound : undefined;
      if (launchSound) {
        const tile = event.atTile;
        const deck = event.target === h.SuperWeaponType.GeneticConverter
          ? this.game.map.tileOccupation?.getBridgeOnTile(tile)?.tileElevation ?? 0 : 0;
        this.worldSound.playEffect(launchSound, H.Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z + deck), event.owner);
      }
      const sound = ee.get(event.target);
      if (sound)
        this.worldSound.playEffect(
          sound,
          H.Coords.tile3dToWorld(
            event.atTile.rx,
            event.atTile.ry,
            event.atTile.z,
          ),
          event.owner,
        );
    }
    if (
      event.owner === this.player &&
      (event.target === h.SuperWeaponType.PsychicDominator || event.target === h.SuperWeaponType.GeneticConverter)
    ) {
      const readyEva = X.get(event.target);
      if (readyEva) this.eva.removeQueued(readyEva);
    }
    const message = te.get(event.target);
    if (message) this.keyedMessage(message, this.player ?? "grey");
  }
  private handleLightningStormManifest(
    event: SoundHandlerLightningStormManifestEvent,
  ): void {
    this.keyedMessage("TXT_LIGHTNING_STORM", this.player ?? "grey");
    this.worldSound.playEffect(
      N.SoundKey.StormSound,
      H.Coords.tile3dToWorld(event.target.rx, event.target.ry, event.target.z),
    );
  }
  private handleWarheadDetonate(event: SoundHandlerWarheadDetonateEvent): void {
    if (event.isLightningStrike)
      this.worldSound.playEffect(N.SoundKey.LightningSounds, event.position);
  }
  private handleObjectLiftOff(event: SoundHandlerObjectLiftOffEvent): void {
    const sound = event.gameObject.rules.auxSound1;
    if (sound)
      this.worldSound.playEffect(
        sound,
        event.gameObject,
        event.gameObject.owner,
      );
  }
  private handleObjectLand(event: SoundHandlerObjectLandEvent): void {
    const sound = event.gameObject.rules.auxSound2;
    if (sound)
      this.worldSound.playEffect(
        sound,
        event.gameObject,
        event.gameObject.owner,
      );
  }
  private handleObjectCrashing(event: SoundHandlerObjectCrashingEvent): void {
    const object = event.gameObject;
    const crashingSound = object.rules.crashingSound;
    if (crashingSound)
      this.worldSound.playEffect(
        crashingSound,
        object.position.worldPosition,
        object.owner,
      );
    const voiceCrashing = object.rules.voiceCrashing;
    if (object.owner === this.player && voiceCrashing)
      this.worldSound.playEffect(
        voiceCrashing,
        object.position.worldPosition,
        object.owner,
      );
  }
  private handleObjectDestroy(event: SoundHandlerObjectDestroyEvent): void {
    const target = event.target;
    this.stopGattlingReport(target);
    let sound;
    if (target.isUnit() && !target.isInfantry() && target.isCrashing)
      sound =
        target.zone === q.ZoneType.Water
          ? this.game.rules.audioVisual.impactWaterSound
          : (target.rules.impactLandSound ??
            this.game.rules.audioVisual.impactLandSound);
    else if (
      target.deathType === z.DeathType.Temporal ||
      target.deathType === z.DeathType.None
    )
      sound = undefined;
    else if (target.deathType === z.DeathType.Crush)
      sound = target.rules.crushSound;
    else if (target.isVehicle() && target.zone === q.ZoneType.Water && target.isSinker)
      sound = N.SoundKey.SinkingSound;
    else if (target.isTechno()) {
      sound = target.rules.dieSound;
      if (!sound && target.isBuilding()) sound = N.SoundKey.BuildingDieSound;
    } else if (target.isProjectile()) {
      if (target.fromWeapon.warhead.rules.ivanBomb)
        sound = N.SoundKey.BombAttachSound;
      else if (target.fromWeapon.warhead.rules.mindControl)
        sound = N.SoundKey.YuriMindControlSound;
    }
    if (sound) {
      const player = target.isTechno()
        ? target.owner
        : target.isProjectile()
          ? target.fromPlayer
          : undefined;
      this.worldSound.playEffect(sound, target.position.worldPosition, player);
    }
    if (
      target.isUnit() &&
      !target.rules.spawned &&
      target.owner === this.player
    )
      this.eva.play("EVA_UnitLost");
  }
  private handleObjectSpawn(event: SoundHandlerObjectSpawnEvent): void {
    const object = event.gameObject;
    if (object.isTechno() && object.rules.createSound)
      this.worldSound.playEffect(
        object.rules.createSound,
        object,
        object.owner,
      );
    if (object.isInfantry() && object.stance === $.StanceType.Paradrop)
      this.worldSound.playEffect(N.SoundKey.ChuteSound, object, object.owner);
  }
  private handleObjectUnspawn(event: SoundHandlerObjectUnspawnEvent): void {
    const object = event.gameObject;
    this.stopGattlingReport(object);
    if (object.isBuilding() && object.rules.spySat)
      this.worldSound.playEffect(
        N.SoundKey.SpySatDeactivationSound,
        object,
        object.owner,
      );
  }
  private handleObjectMorph(event: SoundHandlerObjectMorphEvent): void {
    const object = event.to;
    if (object.isBuilding())
      this.worldSound.playEffect(N.SoundKey.BuildingDrop, object, object.owner);
  }
  private handleShipSubmergeChange(
    event: SoundHandlerShipSubmergeChangeEvent,
  ): void {
    this.worldSound.playEffect(
      N.SoundKey.CloakSound,
      event.target,
      event.target.owner,
    );
  }
  private handleBridgeRepair(event: SoundHandlerBridgeRepairEvent): void {
    if (event.source === this.player) this.eva.play("EVA_BridgeRepaired");
  }
  private handleBuildStatusChange(
    event: SoundHandlerBuildStatusChangeEvent,
  ): void {
    if (event.status !== F.BuildStatus.BuildDown) return;
    const target = event.target;
    this.worldSound.playEffect(
      N.SoundKey.SellSound,
      target.position.worldPosition,
      target.owner,
    );
    const sound = target.rules.notWorkingSound;
    if (target.poweredTrait && sound)
      this.worldSound.playEffect(sound, target, target.owner);
  }
  private handleBuildingPlace(event: SoundHandlerBuildingPlaceEvent): void {
    const target = event.target;
    this.worldSound.playEffect(N.SoundKey.BuildingSlam, target, target.owner);
    if (target.rules.spySat)
      this.worldSound.playEffect(
        N.SoundKey.SpySatActivationSound,
        target,
        target.owner,
      );
  }
  private handleBuildingFailedPlace(
    event: SoundHandlerBuildingFailedPlaceEvent,
  ): void {
    if (this.player === event.player) this.eva.play("EVA_CannotDeployHere");
  }
  private handleObjectSell(event: SoundHandlerObjectSellEvent): void {
    const target = event.target;
    if (target.rules.wall)
      this.worldSound.playEffect(
        N.SoundKey.SellSound,
        target.position.worldPosition,
        target.owner,
      );
    if (this.player === target.owner)
      this.eva.play(
        target.isBuilding() ? "EVA_StructureSold" : "EVA_UnitSold",
        true,
      );
  }
  private handleBuildingRepairFull(
    event: SoundHandlerBuildingRepairFullEvent,
  ): void {
    if (event.source === this.player)
      this.worldSound.playEffect(
        N.SoundKey.BuildingRepairedSound,
        event.target,
        event.source,
      );
  }
  private handleBuildingCapture(
    event: SoundHandlerBuildingCaptureEvent,
  ): void {
    if (event.mindControlFrom === this.player && this.player) {
      this.eva.play(event.target.rules.needsEngineer ? 'EVA_TechBuildingLost' : 'EVA_BuildingCaptured');
      return;
    }
    if (event.target.owner === this.player)
      this.eva.play(
        event.target.rules.needsEngineer
          ? "EVA_TechBuildingCaptured"
          : "EVA_BuildingCaptured",
      );
  }
  private handleBuildingInfiltration(
    event: SoundHandlerBuildingInfiltrationEvent,
  ): void {
    const { source, target } = event;
    if (
      this.player &&
      !this.player.isObserver &&
      target.owner !== this.player &&
      source.owner !== this.player
    )
      return;
    const targetIsOwnedByPlayer = target.owner === this.player;
    if (!target.rules.radar && !targetIsOwnedByPlayer)
      this.eva.play("EVA_BuildingInfiltrated");
    let eva: string | undefined;
    if (target.rules.radar)
      eva = targetIsOwnedByPlayer
        ? "EVA_RadarSabotaged"
        : "EVA_BuildingInfRadarSabotaged";
    if (target.rules.power > 0)
      eva = targetIsOwnedByPlayer
        ? "EVA_PowerSabotaged"
        : "EVA_EnemyBasePoweredDown";
    if (target.rules.storage)
      eva = targetIsOwnedByPlayer
        ? "EVA_CashStolen"
        : "EVA_BuildingInfCashStolen";
    const factoryType = target.factoryTrait?.type;
    if (
      this.game.rules.ai.buildTech.includes(target.name) ||
      (factoryType !== undefined &&
        [_.FactoryType.InfantryType, _.FactoryType.UnitType].includes(
          factoryType,
        ))
    )
      eva = targetIsOwnedByPlayer
        ? "EVA_TechnologyStolen"
        : "EVA_NewTechnologyAcquired";
    if (eva) this.eva.play(eva);
  }
  private handleBuildingGarrison(
    event: SoundHandlerBuildingGarrisonEvent,
  ): void {
    this.worldSound.playEffect(
      N.SoundKey.BuildingGarrisonedSound,
      event.target,
      event.target.owner,
    );
    if (event.target.owner === this.player)
      this.eva.play("EVA_StructureGarrisoned");
  }
  private handleBuildingEvacuate(
    event: SoundHandlerBuildingEvacuateEvent,
  ): void {
    if (event.player === this.player) this.eva.play("EVA_StructureAbandoned");
  }
  private handleRepairStart(event: SoundHandlerRepairStartEvent): void {
    if (event.target.owner === this.player) this.eva.play("EVA_Repairing");
  }
  private handleUnitRepairFinish(
    event: SoundHandlerUnitRepairFinishEvent,
  ): void {
    const { from, target } = event;
    if (target.owner !== this.player) return;
    this.eva.play("EVA_UnitRepaired");
    if (from.rules.hospital)
      this.worldSound.playEffect(
        this.game.rules.crateRules.healCrateSound,
        target,
        target.owner,
      );
  }
  private keyedMessage(
    key: string,
    playerOrColor: SoundHandlerPlayer | string,
    ...values: Array<string | number>
  ): void {
    this.messageList.addSystemMessage(this.strings.get(key, ...values), playerOrColor, undefined, key);
  }

  private getPlayerDisplayName(player: SoundHandlerPlayer): string {
    return player.isAi && W.aiUiNames.get(player.aiDifficulty)
      ? this.strings.get(W.aiUiNames.get(player.aiDifficulty) as string)
      : displayPlayerName(player.name);
  }
  private handlePlayerDefeated(
    event: SoundHandlerPlayerDefeatedEvent,
  ): void {
    const player = event.target;
    if (player.resigned || (player === this.player && !player.isObserver)) return;
    const name = this.getPlayerDisplayName(player);
    this.eva.play(
      player !== this.player ? "EVA_PlayerDefeated" : "EVA_YouHaveLost",
    );
    this.keyedMessage("TXT_PLAYER_DEFEATED", player, name);
  }
  private handlePlayerResigned(
    event: SoundHandlerPlayerResignedEvent,
  ): void {
    const player = event.target;
    const name = this.getPlayerDisplayName(player);
    this.eva.play("EVA_PlayerResigned");
    this.keyedMessage(player.isObserver ? "TXT_PLAYER_DEFEATED" : "TXT_LEFT_GAME", player, name);
    if (event.assetsRedistributed)
      this.keyedMessage("TS:PlayerAssetsSplit", player, displayPlayerName(player.name));
  }
  private handlePlayerDropped(event: SoundHandlerPlayerDroppedEvent): void {
    const player = event.target;
    const name = displayPlayerName(player.name);
    this.keyedMessage("TXT_CONNECTION_LOST", "grey", name);
    if (event.assetsRedistributed) this.keyedMessage("TS:PlayerAssetsSplit", player, name);
  }
  private handleDeployNotAllowed(
    event: SoundHandlerDeployNotAllowedEvent,
  ): void {
    if (event.target.owner === this.player) this.eva.play("EVA_CannotDeployHere");
  }
  private handlePowerLow(event: SoundHandlerPowerLowEvent): void {
    if (event.target !== this.player) return;
    this.eva.play("EVA_LowPower");
    this.keyedMessage("TXT_LOW_POWER", event.target);
  }
  private handleRadarOnOff(event: SoundHandlerRadarOnOffEvent): void {
    if (event.target === this.player)
      this.sound.play(
        event.radarEnabled ? N.SoundKey.RadarOn : N.SoundKey.RadarOff,
        j.ChannelType.Effect,
      );
  }
  private handleInsufficientFunds(
    event: SoundHandlerInsufficientFundsEvent,
  ): void {
    if (event.target === this.player) this.eva.play("EVA_InsufficientFunds");
  }
  private handleRallyPointChange(
    event: SoundHandlerRallyPointChangeEvent,
  ): void {
    if (event.target.owner === this.player)
      this.eva.play("EVA_NewRallyPointEstablished");
  }
  private handlePrimaryFactoryChange(
    event: SoundHandlerPrimaryFactoryChangeEvent,
  ): void {
    if (event.target.owner === this.player)
      this.eva.play("EVA_PrimaryBuildingSelected");
  }
  private handleAllianceChange(
    event: SoundHandlerAllianceChangeEvent,
  ): void {
    const { alliance, changeType, from } = event;
    const { first, second } = alliance.players;
    if (changeType === G.AllianceEventType.Formed) {
      if (
        !this.player ||
        this.player.isObserver ||
        alliance.players.has(this.player) ||
        (this.game.alliances.areAllied(this.player, first) &&
          this.game.alliances.areAllied(this.player, second))
      )
        this.eva.play("EVA_AllianceFormed");
      else this.eva.play("EVA_EnemyAllianceFormed");
      this.keyedMessage("TXT_HAS_ALLIED", "white", displayPlayerName(second.name), displayPlayerName(first.name));
      return;
    }
    if (changeType === G.AllianceEventType.Requested) {
      if (this.player === first) this.eva.play("EVA_RequestingAlliance");
      else if (this.player === second) this.eva.play("EVA_AllianceRequested");
      this.keyedMessage("TXT_HAS_ALLIED", "lightgrey", displayPlayerName(first.name), displayPlayerName(second.name));
      return;
    }
    if (changeType === G.AllianceEventType.Broken) {
      this.eva.play("EVA_AllianceBroken");
      this.keyedMessage(
        "TXT_AT_WAR",
        "white",
        displayPlayerName(from.name),
        displayPlayerName((from === first ? second : first).name),
      );
    }
  }
  private handleUnitPromote(event: SoundHandlerUnitPromoteEvent): void {
    if (event.target.owner !== this.player) return;
    this.sound.play(
      event.target.veteranLevel === V.VeteranLevel.Elite
        ? N.SoundKey.UpgradeEliteSound
        : N.SoundKey.UpgradeVeteranSound,
      j.ChannelType.Effect,
    );
    this.eva.play("EVA_UnitPromoted", true);
  }
  private handleEnterTransport(event: SoundHandlerEnterTransportEvent): void {
    const sound = event.target.rules.enterTransportSound;
    if (sound)
      this.worldSound.playEffect(sound, event.target, event.target.owner);
  }
  private handleLeaveTransport(event: SoundHandlerLeaveTransportEvent): void {
    const sound = event.target.rules.leaveTransportSound;
    if (sound)
      this.worldSound.playEffect(sound, event.target, event.target.owner);
  }
  private handleUnitRecycle(event: SoundHandlerUnitRecycleEvent): void {
    const sound = event.target.rules.dieSound;
    if (sound)
      this.worldSound.playEffect(
        sound,
        event.target.position.worldPosition,
        event.target.owner,
      );
    const grindingSound = this.game.rules.audioVisual.enterGrinderSound;
    if (event.grinding && grindingSound) {
      this.worldSound.playEffect(grindingSound, event.target.position.worldPosition);
    }
  }
  private handleCratePickup(event: SoundHandlerCratePickupEvent): void {
    let sound: SoundHandlerSoundId | undefined = ie.get(event.target.type);
    if (!sound && event.target.type === Q.PowerupType.HealBase)
      sound = this.game.rules.crateRules.healCrateSound;
    const eva = re.get(event.target.type);
    if (
      this.player &&
      !this.player.isObserver &&
      event.player !== this.player &&
      !this.game.alliances.areAllied(event.player, this.player)
    )
      return;
    if (sound)
      this.worldSound.playEffect(
        sound,
        H.Coords.tile3dToWorld(event.tile.rx, event.tile.ry, event.tile.z),
        event.player,
      );
    if (eva) this.eva.play(eva);
  }
  private handleStalemateDetect(
    _event: SoundHandlerStalemateDetectEvent,
  ): void {
    const minutes = Math.floor(Y.StalemateDetectTrait.graceMinutes);
    this.messageList.addSystemMessage(
      this.strings.get("TS:StalemateWarning", minutes),
      "white",
      20,
      "TS:StalemateWarning",
    );
    this.eva.play(
      minutes > 1 ? `EVA_${minutes}MinutesRemaining` : "EVA_1MinuteRemaining",
    );
  }
  private handleTriggerSoundFx(event: SoundHandlerTriggerSoundFxEvent): void {
    const tile = event.tile;
    if (!tile) {
      this.sound.play(event.soundId, j.ChannelType.Effect);
      return;
    }
    const key = this.getTriggerSoundTileKey(tile);
    const spec = this.sound.getSoundSpec(event.soundId);
    const isLoop =
      !!spec &&
      (spec.control.has(ae.SoundControl.Loop) ||
        spec.control.has(ae.SoundControl.Ambient));
    const loopHandles = this.triggerLoopSoundHandles as Map<
      string,
      Map<typeof spec, { isPlaying(): boolean }>
    >;
    const previous = isLoop ? loopHandles.get(key)?.get(spec) : undefined;
    if (previous?.isPlaying()) return;
    previous && loopHandles.get(key)?.delete(spec);
    const handle = this.worldSound.playEffect(
      event.soundId,
      H.Coords.tile3dToWorld(tile.rx, tile.ry, tile.z),
    );
    if (!handle) return;
    const handles = (this.triggerSoundHandles
      .get(key)
      ?.filter((value) => value.isPlaying()) ?? []) as Array<typeof handle>;
    handles.push(handle);
    this.triggerSoundHandles.set(key, handles);
    if (isLoop) {
      let indexed = loopHandles.get(key);
      if (!indexed) {
        indexed = new Map();
        loopHandles.set(key, indexed);
      }
      indexed.set(spec, handle);
    }
  }
  private handleTriggerStopSoundFx(
    event: SoundHandlerTriggerStopSoundFxEvent,
  ): void {
    const key = this.getTriggerSoundTileKey(event.tile);
    const handles = this.triggerSoundHandles.get(key);
    if (handles) {
      for (const handle of handles) handle.isPlaying() && handle.stop();
      this.triggerSoundHandles.delete(key);
    }
    this.triggerLoopSoundHandles.delete(key);
  }
  private handleTriggerEva(event: SoundHandlerTriggerEvaEvent): void {
    this.eva.play(event.soundId);
  }
  private handleTriggerText(event: SoundHandlerTriggerTextEvent): void {
    this.keyedMessage(event.label, this.player ?? "grey");
  }
  handleGameEvent(r: SoundHandlerGameEvent): void {
    switch (r.type) {
      case L.EventType.Cheer:
        this.handleCheer();
        break;
      case L.EventType.UnitDeployUndeploy:
        this.handleUnitDeployUndeploy(r);
        break;
      case L.EventType.ObjectTeleport:
        this.handleObjectTeleport(r);
        break;
      case L.EventType.WeaponFire:
        this.handleWeaponFire(r);
        break;
      case L.EventType.GattlingReport:
        this.handleGattlingReport(r);
        break;
      case L.EventType.MindControlRelease: {
        const sound = r.soundOverride && this.sound.getSoundSpec(r.soundOverride)
          ? r.soundOverride : this.game.rules.audioVisual.mindClearedSound;
        if (sound) this.worldSound.playEffect(sound, r.position);
        break;
      }
      case L.EventType.MindControlOverload: {
        const sound = this.game.rules.audioVisual.masterMindOverloadDeathSound;
        if (r.deathSound && sound) this.worldSound.playEffect(sound, r.position);
        break;
      }
      case L.EventType.InflictDamage:
        this.handleInflictDamage(r);
        break;
      case L.EventType.RadarEvent:
        this.handleRadarEvent(r);
        break;
      case L.EventType.SuperWeaponReady:
        this.handleSuperWeaponReady(r);
        break;
      case L.EventType.SuperWeaponActivate:
        this.handleSuperWeaponActivate(r);
        break;
      case L.EventType.SuperWeaponBusy:
        if (r.target === h.SuperWeaponType.PsychicDominator && r.player === this.player)
          this.keyedMessage("Msg:DominatorActive", r.player);
        break;
      case L.EventType.LightningStormManifest:
        this.handleLightningStormManifest(r);
        break;
      case L.EventType.WarheadDetonate:
        this.handleWarheadDetonate(r);
        break;
      case L.EventType.ObjectLiftOff:
        this.handleObjectLiftOff(r);
        break;
      case L.EventType.ObjectLand:
        this.handleObjectLand(r);
        break;
      case L.EventType.ObjectCrashing:
        this.handleObjectCrashing(r);
        break;
      case L.EventType.ObjectDestroy:
        this.handleObjectDestroy(r);
        break;
      case L.EventType.ObjectSpawn:
        this.handleObjectSpawn(r);
        break;
      case L.EventType.ObjectUnspawn:
        this.handleObjectUnspawn(r);
        break;
      case L.EventType.ObjectMorph:
        this.handleObjectMorph(r);
        break;
      case L.EventType.ShipSubmergeChange:
        this.handleShipSubmergeChange(r);
        break;
      case L.EventType.BridgeRepair:
        this.handleBridgeRepair(r);
        break;
      case L.EventType.BuildStatusChange:
        this.handleBuildStatusChange(r);
        break;
      case L.EventType.BuildingPlace:
        this.handleBuildingPlace(r);
        break;
      case L.EventType.BuildingFailedPlace:
        this.handleBuildingFailedPlace(r);
        break;
      case L.EventType.ObjectSell:
        this.handleObjectSell(r);
        break;
      case L.EventType.BuildingRepairFull:
        this.handleBuildingRepairFull(r);
        break;
      case L.EventType.BuildingCapture:
        this.handleBuildingCapture(r);
        break;
      case L.EventType.BuildingInfiltration:
        this.handleBuildingInfiltration(r);
        break;
      case L.EventType.BuildingGarrison:
        this.handleBuildingGarrison(r);
        break;
      case L.EventType.BuildingEvacuate:
        this.handleBuildingEvacuate(r);
        break;
      case L.EventType.BuildingRepairStart:
      case L.EventType.UnitRepairStart:
        this.handleRepairStart(r);
        break;
      case L.EventType.UnitRepairFinish:
        this.handleUnitRepairFinish(r);
        break;
      case L.EventType.PlayerDefeated:
        this.handlePlayerDefeated(r);
        break;
      case L.EventType.PlayerResigned:
        this.handlePlayerResigned(r);
        break;
      case L.EventType.PlayerDropped:
        this.handlePlayerDropped(r);
        break;
      case L.EventType.DeployNotAllowed:
        this.handleDeployNotAllowed(r);
        break;
      case L.EventType.PowerLow:
        this.handlePowerLow(r);
        break;
      case L.EventType.RadarOnOff:
        this.handleRadarOnOff(r);
        break;
      case L.EventType.InsufficientFunds:
        this.handleInsufficientFunds(r);
        break;
      case L.EventType.RallyPointChange:
        this.handleRallyPointChange(r);
        break;
      case L.EventType.PrimaryFactoryChange:
        this.handlePrimaryFactoryChange(r);
        break;
      case L.EventType.AllianceChange:
        this.handleAllianceChange(r);
        break;
      case L.EventType.UnitPromote:
        this.handleUnitPromote(r);
        break;
      case L.EventType.EnterTransport:
        this.handleEnterTransport(r);
        break;
      case L.EventType.LeaveTransport:
        this.handleLeaveTransport(r);
        break;
      case L.EventType.UnitRecycle:
        this.handleUnitRecycle(r);
        break;
      case L.EventType.CratePickup:
        this.handleCratePickup(r);
        break;
      case L.EventType.StalemateDetect:
        this.handleStalemateDetect(r);
        break;
      case L.EventType.TriggerSoundFx:
        this.handleTriggerSoundFx(r);
        break;
      case L.EventType.TriggerStopSoundFx:
        this.handleTriggerStopSoundFx(r);
        break;
      case L.EventType.TriggerEva:
        this.handleTriggerEva(r);
        break;
      case L.EventType.TriggerText:
        this.handleTriggerText(r);
    }
  }
  handleOrderPushed(
    object: SoundHandlerOrderObject | undefined,
    orderType: number,
    feedbackType: number,
  ): void {
    const now = Date.now();
    if (this.lastFeedbackTime && now - this.lastFeedbackTime < 250) return;
    let sound;
    if (orderType === a.OrderType.Stop) sound = N.SoundKey.StopSound;
    else if (orderType === a.OrderType.Guard) sound = N.SoundKey.GuardSound;
    else if (orderType === a.OrderType.Scatter) sound = N.SoundKey.ScatterSound;
    else
      switch (feedbackType) {
        case n.OrderFeedbackType.Attack:
          sound = object!.rules.voiceAttack;
          break;
        case n.OrderFeedbackType.Move:
          sound = object!.rules.voiceMove;
          break;
        case n.OrderFeedbackType.Capture:
          sound = object!.rules.voiceCapture || object!.rules.voiceSpecialAttack;
          break;
        case n.OrderFeedbackType.SpecialAttack:
          sound = object!.rules.voiceSpecialAttack;
          break;
        case n.OrderFeedbackType.Enter:
          sound = object!.rules.voiceEnter ?? object!.rules.voiceMove;
          break;
        case n.OrderFeedbackType.None:
      }
    if (sound) {
      this.sound.play(sound, j.ChannelType.Effect);
      this.lastFeedbackTime = now;
    }
  }
  handleSelectionChangeEvent({
    selection,
    queryType,
    veteranLevel,
    healthLevel,
  }: SoundHandlerSelectionChangeEvent): void {
    if (selection.length && selection[0].owner !== this.player) return;
    const now = Date.now();
    const canGiveFeedback =
      !this.lastFeedbackTime || now - this.lastFeedbackTime >= 250;
    if (canGiveFeedback) this.lastFeedbackTime = now;
    const selectionVoice = (object: (typeof selection)[number]) =>
      object.slaveOwner ? object.rules.voiceSelectEnslaved : object.rules.voiceSelect;
    if (!queryType) {
      if (canGiveFeedback) {
        const sound = selection.map(selectionVoice).find(Boolean);
        if (sound) this.sound.play(sound, j.ChannelType.Effect);
      }
      return;
    }
    if (canGiveFeedback) {
      const counts = new Map<string, number>();
      for (const sound of selection
        .map(selectionVoice)
        .filter((sound): sound is string => sound !== undefined))
        counts.set(sound, (counts.get(sound) ?? 0) + 1);
      counts.forEach((count, sound) => {
        const spec = this.sound.getSoundSpec(sound);
        if (!spec) return;
        for (let index = 0; index < Math.min(spec.limit, count); index++)
          this.sound.play(sound, j.ChannelType.Effect);
      });
    }
    if (
      !selection.length &&
      ![o.QueryType.Veteran, o.QueryType.Health].includes(queryType)
    ) {
      this.messageList.addUiFeedbackMessage(
        this.strings.get("Msg:NothingSelected"),
      );
      return;
    }
    let message: string | undefined;
    switch (queryType) {
      case o.QueryType.OnScreen:
        message = this.strings.get("Msg:SelAcrossScreen");
        break;
      case o.QueryType.OnMap:
        message = this.strings.get("Msg:SelAcrossMap");
        break;
      case o.QueryType.Veteran:
      case o.QueryType.Health: {
        if (
          !selection.length &&
          ((queryType === o.QueryType.Veteran && veteranLevel === undefined) ||
            (queryType === o.QueryType.Health && healthLevel === undefined))
        ) {
          message = this.strings.get("Msg:NavEmpty");
          break;
        }
        let descriptor: string | undefined;
        if (queryType === o.QueryType.Veteran)
          switch (veteranLevel) {
            case V.VeteranLevel.Elite:
              descriptor = this.strings.get("Msg:Elite");
              break;
            case V.VeteranLevel.Veteran:
              descriptor = this.strings.get("Msg:Veteran");
              break;
            case V.VeteranLevel.None:
              descriptor = this.strings.get("Msg:LittleExperience");
          }
        else if (queryType === o.QueryType.Health)
          switch (healthLevel) {
            case u.HealthLevel.Green:
              descriptor = this.strings.get("Msg:Healthy");
              break;
            case u.HealthLevel.Yellow:
              descriptor = this.strings.get("Msg:HeavilyDamaged");
              break;
            case u.HealthLevel.Red:
              descriptor = this.strings.get("Msg:Critical");
          }
        if (descriptor !== undefined) {
          descriptor = descriptor.toUpperCase();
          message = selection.length
            ? this.strings.get(
                "Msg:UnitsWorth",
                selection.length,
                descriptor,
                selection.reduce((total, object) => total + object.rules.cost, 0),
              )
            : this.strings.get("Msg:NoUnitsSel", descriptor);
        }
        break;
      }
    }
    if (message) this.messageList.addUiFeedbackMessage(message);
  }
  handleAvailableObjectsUpdate(
    objects: SoundHandlerAvailableObject[],
  ): void {
    const names = objects.map((object) => object.name);
    if (
      !i.equals(this.lastAvailableObjectNames, names) &&
      names.length > this.lastAvailableObjectNames.length
    ) {
      this.lastAvailableObjectNames = names;
      this.eva.play("EVA_NewConstructionOptions");
    }
  }
  handleProductionQueueUpdate(queue: SoundHandlerProductionQueue): void {
    const previousStatus = this.lastQueueStatuses.get(queue.type);
    if (previousStatus !== undefined && queue.status === previousStatus) return;
    this.lastQueueStatuses.set(queue.type, queue.status);
    switch (queue.status) {
      case r.QueueStatus.Ready:
        queue.getFirst()!.rules.type === s.ObjectType.Building
          ? this.eva.play("EVA_ConstructionComplete")
          : this.eva.play("EVA_UnitReady");
        break;
      case r.QueueStatus.Active:
        queue.getFirst()!.rules.type === s.ObjectType.Building
          ? this.eva.play("EVA_Building")
          : previousStatus === r.QueueStatus.Idle && this.eva.play("EVA_Training");
        break;
      case r.QueueStatus.OnHold:
        this.eva.play("EVA_OnHold");
    }
  }
}
export { d as SoundHandler };
