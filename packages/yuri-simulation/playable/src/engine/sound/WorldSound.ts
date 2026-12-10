import { SoundKey } from './SoundKey';
import { ChannelType } from './ChannelType';
import { SoundControl, SoundType } from './SoundSpecs';
import type { SoundSpecLike } from './SoundSpec';
import { clamp, getRandomInt } from '../../util/math';
import { rectEquals, type RectLike } from '../../util/geometry';
import { ShroudType } from '../../game/map/MapShroud';
import { Coords } from '../../game/Coords';
import { isNotNullOrUndefined } from '../../util/typeGuard';
import type { EventLike } from '../../util/event';

interface WorldSoundPoint {
  x: number;
  y: number;
  z: number;
}

interface WorldSoundTile {
  rx: number;
  ry: number;
  onBridgeLandType?: unknown;
}

interface WorldSoundPlaybackHandle {
  isPlaying(): boolean;
  setVolume(volume: number): void;
  setPan(pan: number): void;
  stop(): void;
}

interface WorldSoundObject {
  position?: { worldPosition: WorldSoundPoint };
  tile: WorldSoundTile;
  onBridge: boolean;
  tileElevation: number;
  isDisposed: boolean;
  owner: unknown;
  isUnit(): boolean;
  isInfantry(): boolean;
  isBuilding(): boolean;
  rules: { name: string };
}

interface WorldSoundApi {
  getSoundSpec(key: SoundKey | string): SoundSpecLike | undefined;
  playWithOptions(
    spec: SoundSpecLike,
    channel: ChannelType,
    volume: number,
    pan: number,
    limit: number | undefined,
    loop: number,
  ): WorldSoundPlaybackHandle | undefined;
}

interface WorldSoundShroud {
  getShroudTypeByTileCoords(rx: number, ry: number, height: number): number;
}

interface WorldViewportHelper {
  distanceToViewportCenter(position: WorldSoundPoint): { x: number; y: number };
  distanceToViewport(position: WorldSoundPoint): number;
}

interface MapTileIntersectHelper {
  getTileAtScreenPoint(point: { x: number; y: number }): WorldSoundTile | undefined;
}

interface WorldSoundWorld {
  onObjectRemoved: EventLike<WorldSoundObject>;
}

interface WorldSoundScene {
  viewport: RectLike;
}

interface WorldSoundRenderer {
  onFrame: EventLike<number>;
}

interface WorldSoundInstance {
  spec: SoundSpecLike;
  gameObject: WorldSoundObject | undefined;
  worldPos: WorldSoundPoint;
  player: unknown;
  handle: WorldSoundPlaybackHandle;
  gain: number;
  volume: number;
  loop: boolean;
}


function getThreeSoundRuntime(): {
  Math: { lerp(left: number, right: number, alpha: number): number };
  Vector2: new (x: number, y: number) => { length(): number };
} {
  return THREE as never as {
    Math: { lerp(left: number, right: number, alpha: number): number };
    Vector2: new (x: number, y: number) => { length(): number };
  };
}

let __export_WorldSound: typeof m;
class m {
  static noShroudKeys: SoundKey[];
  sound: WorldSoundApi;
  localPlayer: unknown;
  shroud: WorldSoundShroud | undefined;
  worldViewportHelper: WorldViewportHelper;
  mapTileIntersectHelper: MapTileIntersectHelper;
  world: WorldSoundWorld;
  worldScene: WorldSoundScene;
  renderer: WorldSoundRenderer;
  soundInstances: WorldSoundInstance[];
  lastViewport: RectLike | undefined;
  lastUpdate: number | undefined;
  tileAtViewportCenter: WorldSoundTile | undefined;
  noShroudSpecs: SoundSpecLike[];
  handleObjectRemoved: (object: WorldSoundObject) => void;
  handleFrame: (time: number) => void;

  constructor(
    sound: WorldSoundApi,
    localPlayer: unknown,
    shroud: WorldSoundShroud | undefined,
    worldViewportHelper: WorldViewportHelper,
    mapTileIntersectHelper: MapTileIntersectHelper,
    world: WorldSoundWorld,
    worldScene: WorldSoundScene,
    renderer: WorldSoundRenderer,
  ) {
    ((this.sound = sound),
      (this.localPlayer = localPlayer),
      (this.shroud = shroud),
      (this.worldViewportHelper = worldViewportHelper),
      (this.mapTileIntersectHelper = mapTileIntersectHelper),
      (this.world = world),
      (this.worldScene = worldScene),
      (this.renderer = renderer),
      (this.soundInstances = []),
      (this.handleObjectRemoved = (object) => {
        this.soundInstances.forEach((instance) => {
          instance.gameObject === object && instance.handle.stop();
        });
      }),
      (this.handleFrame = (time) => {
        let needsUpdate = !1;
        (this.lastViewport && rectEquals(this.worldScene.viewport, this.lastViewport)) ||
          ((this.lastViewport = this.worldScene.viewport), (needsUpdate = !0));
        ((!this.lastUpdate || 200 <= time - this.lastUpdate) && (needsUpdate = !0), needsUpdate && (this.update(), (this.lastUpdate = time)));
      }),
      (this.noShroudSpecs = m.noShroudKeys
        .map((key) => {
          const spec = this.sound.getSoundSpec(key);
          if (spec) return spec;
          console.warn(`Sound key "${key}" doesn't have a corresponding sound.ini entry`);
        })
        .filter(isNotNullOrUndefined)));
  }

  init(): void {
    (this.renderer.onFrame.subscribe(this.handleFrame), this.world.onObjectRemoved.subscribe(this.handleObjectRemoved));
  }

  changeLocalPlayer(player: unknown, shroud: WorldSoundShroud | undefined): void {
    ((this.localPlayer = player), (this.shroud = shroud));
  }

  dispose(): void {
    (this.renderer.onFrame.unsubscribe(this.handleFrame),
      this.world.onObjectRemoved.unsubscribe(this.handleObjectRemoved),
      this.soundInstances.forEach((instance) => instance.handle.stop()));
  }

  update(): void {
    const tile = this.mapTileIntersectHelper.getTileAtScreenPoint({
      x: this.worldScene.viewport.x + this.worldScene.viewport.width / 2,
      y: this.worldScene.viewport.y + this.worldScene.viewport.height / 2,
    });
    if (tile) {
      ((this.tileAtViewportCenter = tile), this.cleanOldInstances());
      const specCounts = new Map<SoundSpecLike, number>();
      for (const instance of this.soundInstances) {
        const position = instance.gameObject?.position!.worldPosition ?? instance.worldPos;
        let { volume, pan } = this.computeVolumeAndPan(instance.spec, position, instance.player, instance.gain);
        let count: number;
        (0 < volume &&
          ((count = specCounts.get(instance.spec) ?? 0),
          instance.loop && count >= instance.spec.limit ? (volume = 0) : specCounts.set(instance.spec, count + 1)),
          instance.handle.setVolume(volume),
          instance.handle.setPan(pan),
          (instance.volume = volume));
      }
    } else console.warn("No tile found at viewport center. Can't update local sound positions.");
  }

  cleanOldInstances(): void {
    this.soundInstances = this.soundInstances.filter((instance) => instance.handle.isPlaying());
  }

  playEffect(
    key: SoundKey | string,
    objectOrPosition: WorldSoundObject | WorldSoundPoint | ThreeVector3Like,
    player?: unknown,
    gain = 1,
    loop?: number,
  ): WorldSoundPlaybackHandle | undefined {
    const spec = this.sound.getSoundSpec(key);
    if (spec && (!spec.type.includes(SoundType.Player) || player === this.localPlayer)) {
      let position: WorldSoundPoint;
      let gameObject: WorldSoundObject | undefined;
      const gameObjectCandidate = objectOrPosition as WorldSoundObject;
      gameObjectCandidate.position
        ? ((position = gameObjectCandidate.position.worldPosition), (gameObject = gameObjectCandidate))
        : (position = objectOrPosition as WorldSoundPoint);
      const isLoop = spec.control.has(SoundControl.Loop) || spec.control.has(SoundControl.Ambient);
      let loopCount = isLoop ? spec.loop || Number.POSITIVE_INFINITY : 0;
      isLoop && void 0 !== loop && (gain = loop);
      let { volume, pan } = this.computeVolumeAndPan(spec, position, player, gain);
      let limit = spec.limit;
      if (
        (isLoop &&
          spec.limit &&
          ((limit = 0),
          this.cleanOldInstances(),
          this.soundInstances.filter((instance) => instance.spec === spec && 0 < instance.volume).length >= spec.limit && (volume = 0)),
        isLoop || volume || !spec.limit)
      ) {
        const channel = spec.control.has(SoundControl.Ambient) || spec.name.startsWith('_Amb_') ? ChannelType.Ambient : ChannelType.Effect;
        const handle = this.sound.playWithOptions(spec, channel, volume, pan, limit, loopCount);
        return (
          handle &&
            this.soundInstances.push({
              spec,
              gameObject,
              worldPos: position,
              player,
              handle,
              gain,
              volume,
              loop: isLoop,
            }),
          handle
        );
      }
    }
  }

  computeVolumeAndPan(spec: SoundSpecLike, position: WorldSoundPoint, player: unknown, gain = 1): { volume: number; pan: number } {
    let volume = spec.volume / 100;
    let pan = 0;
    let distance: number;
    let range: number;
    spec.type.includes(SoundType.Global) && player !== this.localPlayer && (volume = spec.minVolume / 100);
    volume *= gain;
    let distanceToCenter: { x: number; y: number };
    (spec.type.includes(SoundType.Screen) || spec.type.includes(SoundType.Global)) &&
      ((distanceToCenter = this.worldViewportHelper.distanceToViewportCenter(position)),
      (pan = clamp(distanceToCenter.x / (this.worldScene.viewport.width / 2), -1, 1)));
    if (spec.type.includes(SoundType.Screen)) {
      distance = this.worldViewportHelper.distanceToViewport(position);
      range = (this.worldScene.viewport.height + this.worldScene.viewport.width) / 2 / 3;
      volume *= getThreeSoundRuntime().Math.lerp(1, 0, Math.min(1, distance / range));
    } else if (spec.type.includes(SoundType.Local)) {
      this.tileAtViewportCenter
        ? ((distance = new (getThreeSoundRuntime().Vector2)(
            position.x / Coords.LEPTONS_PER_TILE - this.tileAtViewportCenter.rx,
            position.z / Coords.LEPTONS_PER_TILE - this.tileAtViewportCenter.ry,
          ).length()),
          (range = spec.range * Math.SQRT2) < distance
            ? (volume = 0)
            : (spec.vShift && (volume *= getRandomInt(spec.vShift.min, spec.vShift.max) / 100),
              (volume *= 1 - Math.min(1, (distance / range) ** 2))))
        : (volume = 0);
    }
    this.noShroudSpecs.includes(spec) &&
      !spec.type.includes(SoundType.Global) &&
      this.shroud?.getShroudTypeByTileCoords(
        Math.floor(position.x / Coords.LEPTONS_PER_TILE),
        Math.floor(position.z / Coords.LEPTONS_PER_TILE),
        Math.floor(Coords.worldToTileHeight(position.y)),
      ) === ShroudType.Unexplored &&
      (volume = 0);
    return {
      volume,
      pan,
    };
  }
}
m.noShroudKeys = [
  SoundKey.BuildingSlam,
  SoundKey.SellSound,
  SoundKey.BuildingGarrisonedSound,
  SoundKey.BuildingRepairedSound,
  SoundKey.SpySatActivationSound,
  SoundKey.SpySatDeactivationSound,
];
__export_WorldSound = m;
export { __export_WorldSound as WorldSound };
