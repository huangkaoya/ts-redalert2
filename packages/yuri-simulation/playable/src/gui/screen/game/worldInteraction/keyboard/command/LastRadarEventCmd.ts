import type { CameraPanController, MapPanningHelper, MapTilePosition } from './CenterCameraTypes';
import type { GameEvent } from '../../../../../../game/GameEventBus';
import type { BridgeRepairEventPayload } from '../../../../../../game/event/BridgeRepairEvent';
import { EventType } from '../../../../../../game/event/EventType';
import type { FactoryProduceUnitEventPayload } from '../../../../../../game/event/FactoryProduceUnitEvent';
import type { LightningStormManifestEventPayload } from '../../../../../../game/event/LightningStormManifestEvent';
import type { ObjectDestroyEventPayload } from '../../../../../../game/event/ObjectDestroyEvent';
import type { PingLocationEventPayload } from '../../../../../../game/event/PingLocationEvent';
import type { RadarEventPayload } from '../../../../../../game/event/RadarEvent';
import type { SuperWeaponActivateEventPayload } from '../../../../../../game/event/SuperWeaponActivateEvent';
import { SuperWeaponType } from '../../../../../../game/type/SuperWeaponType';

type LastRadarPlayer = object;
type LastRadarDestroyTarget = {
  isUnit(): boolean;
  isProjectile(): boolean;
  owner: LastRadarPlayer;
  isNuke: boolean;
  tile: MapTilePosition;
};

let __export_LastRadarEventCmd: typeof LastRadarEventCmd;
class LastRadarEventCmd {
  player: LastRadarPlayer;
  mapPanningHelper: MapPanningHelper;
  cameraPan: CameraPanController;
  eventHistory: MapTilePosition[];
  eventPointer: number;
  lastRun: number | undefined;

  constructor(player: LastRadarPlayer, mapPanningHelper: MapPanningHelper, cameraPan: CameraPanController) {
    ((this.player = player),
      (this.mapPanningHelper = mapPanningHelper),
      (this.cameraPan = cameraPan),
      (this.eventHistory = []),
      (this.eventPointer = -1));
  }

  execute(): void {
    let now: number;
    let elapsed: number;
    let eventTile: MapTilePosition | undefined;
    this.eventHistory.length &&
      (this.lastRun
        ? ((elapsed = (now = Date.now()) - this.lastRun),
          (this.lastRun = now),
          400 < elapsed
            ? (this.eventPointer = this.eventHistory.length - 1)
            : (this.eventPointer--, this.eventPointer < 0 && (this.eventPointer = this.eventHistory.length - 1)))
        : (this.lastRun = Date.now()),
      (eventTile = this.eventHistory[this.eventPointer]) &&
        this.cameraPan.setPan(this.mapPanningHelper.computeCameraPanFromTile(eventTile.rx, eventTile.ry)));
  }

  recordEvent(eventTile: MapTilePosition): void {
    (this.eventHistory.push(eventTile),
      (this.eventHistory = this.eventHistory.slice(-8)),
      (this.eventPointer = this.eventHistory.length - 1));
  }

  handleGameEvent(event: GameEvent): void {
    switch (event.type) {
      case EventType.RadarEvent: {
        const radarEvent = event as RadarEventPayload<LastRadarPlayer, unknown, MapTilePosition>;
        radarEvent.target === this.player && this.recordEvent(radarEvent.tile);
        break;
      }
      case EventType.BridgeRepair: {
        const bridgeRepairEvent = event as BridgeRepairEventPayload<LastRadarPlayer, MapTilePosition>;
        bridgeRepairEvent.source === this.player && this.recordEvent(bridgeRepairEvent.tile);
        break;
      }
      case EventType.ObjectDestroy: {
        const objectDestroyEvent = event as ObjectDestroyEventPayload<LastRadarDestroyTarget, unknown>;
        const target = objectDestroyEvent.target;
        (target.isUnit() && target.owner === this.player && this.recordEvent(target.tile),
          target.isProjectile() && target.isNuke && this.recordEvent(target.tile));
        break;
      }
      case EventType.FactoryProduceUnit: {
        const factoryProduceUnitEvent = event as FactoryProduceUnitEventPayload<{
          owner: LastRadarPlayer;
          tile: MapTilePosition;
        }>;
        factoryProduceUnitEvent.target.owner === this.player && this.recordEvent(factoryProduceUnitEvent.target.tile);
        break;
      }
      case EventType.SuperWeaponActivate: {
        const superWeaponActivateEvent = event as SuperWeaponActivateEventPayload<
          SuperWeaponType,
          unknown,
          MapTilePosition,
          MapTilePosition | undefined
        >;
        [SuperWeaponType.IronCurtain, SuperWeaponType.ChronoSphere].includes(superWeaponActivateEvent.target) &&
          this.recordEvent(superWeaponActivateEvent.atTile2 ?? superWeaponActivateEvent.atTile);
        break;
      }
      case EventType.LightningStormManifest: {
        const lightningStormManifestEvent = event as LightningStormManifestEventPayload<MapTilePosition>;
        this.recordEvent(lightningStormManifestEvent.target);
        break;
      }
      case EventType.PingLocation: {
        const pingLocationEvent = event as PingLocationEventPayload<MapTilePosition, unknown>;
        this.recordEvent(pingLocationEvent.tile);
      }
    }
  }
}
__export_LastRadarEventCmd = LastRadarEventCmd;
export { __export_LastRadarEventCmd as LastRadarEventCmd };
