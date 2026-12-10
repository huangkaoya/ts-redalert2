import { Coords } from '../../../../game/Coords';
import { EventType } from '../../../../game/event/EventType';
import type { PingLocationEventPayload } from '../../../../game/event/PingLocationEvent';
import type { TransientAnim, TransientAnimRenderableManager } from '../../entity/TransientAnimTypes';
import { SoundKey } from '../../../sound/SoundKey';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';

interface BeaconTile {
  rx: number;
  ry: number;
  z: number;
  onBridgeLandType: unknown;
}

interface BeaconPlayer {
  isObserver: boolean;
  color: unknown;
}

interface BeaconRecord {
  tile: BeaconTile;
  anim: TransientAnim;
  startTime: number | undefined;
}

interface BeaconGame {
  alliances: { areAllied(left: BeaconPlayer, right: BeaconPlayer): boolean };
  events: { subscribe(type: EventType.PingLocation, listener: (event: PingLocationEventPayload<BeaconTile, BeaconPlayer>) => void): () => void };
  map: { tileOccupation: { getBridgeOnTile(tile: BeaconTile): { tileElevation: number } | undefined } };
}

interface BeaconRenderer {
  onFrame: {
    subscribe(listener: (time: number) => void): void;
    unsubscribe(listener: (time: number) => void): void;
  };
}

interface BeaconWorldSound {
  playEffect(key: SoundKey, position: unknown, player: BeaconPlayer): void;
}

let __export_BeaconFxHandler: typeof BeaconFxHandler;
class BeaconFxHandler {
  game: BeaconGame;
  localPlayer: { value: BeaconPlayer | undefined };
  renderableManager: TransientAnimRenderableManager;
  renderer: BeaconRenderer;
  worldSound: BeaconWorldSound;
  disposables: CompositeDisposable;
  beacons: Map<BeaconPlayer, BeaconRecord[]>;
  now: number | undefined;
  handlePingEvent: (event: PingLocationEventPayload<BeaconTile, BeaconPlayer>) => void;
  handleFrame: (time: number) => void;

  constructor(game: BeaconGame, localPlayer: { value: BeaconPlayer | undefined }, renderableManager: TransientAnimRenderableManager, renderer: BeaconRenderer, worldSound: BeaconWorldSound) {
    ((this.game = game),
      (this.localPlayer = localPlayer),
      (this.renderableManager = renderableManager),
      (this.renderer = renderer),
      (this.worldSound = worldSound),
      (this.disposables = new CompositeDisposable()),
      (this.beacons = new Map()),
      (this.handlePingEvent = (event) => {
        const localPlayer = this.localPlayer.value;
        if (
          (!localPlayer || localPlayer.isObserver || event.player === localPlayer || this.game.alliances.areAllied(event.player, localPlayer)) &&
          this.canPingLocation(event.player, event.tile)
        ) {
          let beacons = this.beacons.get(event.player);
          beacons || ((beacons = []), this.beacons.set(event.player, beacons));
          const beacon = beacons.find((entry) => entry.tile === event.tile);
          const bridge = event.tile.onBridgeLandType ? this.game.map.tileOccupation.getBridgeOnTile(event.tile) : undefined;
          const position = Coords.tile3dToWorld(event.tile.rx + 0.5, event.tile.ry + 0.5, event.tile.z + (bridge?.tileElevation ?? 0));
          this.worldSound.playEffect(SoundKey.PlaceBeaconSound, position, event.player);
          if (beacon) beacon.startTime = this.now;
          else {
            const anim = this.renderableManager.createTransientAnim('PBEACON', (transientAnim) => {
              (transientAnim.setPosition(position),
                transientAnim.setRenderOrder(1e6),
                transientAnim.remapColor?.(event.player.color),
                transientAnim.create3DObject());
            });
            beacons.push({
              tile: event.tile,
              anim,
              startTime: this.now,
            });
          }
        }
      }),
      (this.handleFrame = (time) => {
        this.now = time;
        for (const beacons of this.beacons.values())
          for (const beacon of beacons.slice())
            if (beacon.startTime === undefined) beacon.startTime = time;
            else if (time > beacon.startTime + 7e3) {
              beacon.anim.endAnimationLoop();
              const index = beacons.indexOf(beacon);
              if (index === -1) throw new Error('Beacon not found in array');
              beacons.splice(index, 1);
            }
      }));
  }

  init(): void {
    (this.disposables.add(this.game.events.subscribe(EventType.PingLocation, this.handlePingEvent)),
      this.renderer.onFrame.subscribe(this.handleFrame),
      this.disposables.add(() => this.renderer.onFrame.unsubscribe(this.handleFrame)));
  }

  canPingLocation(player: BeaconPlayer, tile: BeaconTile): boolean {
    const beacons = this.beacons.get(player) ?? [];
    const latestStartTime = beacons.reduce((latest, beacon) => Math.max(latest, beacon.startTime ?? 0), 0);
    return (beacons.length < 3 || beacons.some((beacon) => beacon.tile === tile)) && (!this.now || this.now - latestStartTime >= 1e3 / 3);
  }

  dispose(): void {
    this.disposables.dispose();
  }
}
__export_BeaconFxHandler = BeaconFxHandler;
export { __export_BeaconFxHandler as BeaconFxHandler };
