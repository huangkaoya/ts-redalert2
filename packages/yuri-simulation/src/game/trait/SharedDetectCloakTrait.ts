import { CloakableTrait } from '../gameobject/trait/CloakableTrait';
import { BuildStatus } from '../gameobject/BuildStatus';
import { SensorsTrait } from '../gameobject/trait/SensorsTrait';
import { RangeHelper, type RangeGameObject, type RangeTile } from '../gameobject/unit/RangeHelper';
import { Box2 } from '../math/Box2';
import { Vector2 } from '../math/Vector2';
import { RadarEventType } from '../rules/general/RadarRules';
import { NotifyObjectTraitAdd } from './interface/NotifyObjectTraitAdd';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyPower } from './interface/NotifyPower';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyTileChange } from './interface/NotifyTileChange';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { RadarTrait } from './RadarTrait';
import type { SharedDetectFoundation } from './SharedDetectDisguiseTypes';
import { fnv32a } from '../../util/math';


export interface SharedDetectCloakable {
  isCloaked(): boolean;
  uncloak(game: unknown): void;
  setSensorVisibility?(visible: (viewer: unknown) => boolean): void;
}

export interface SharedDetectCloakObject<Tile extends RangeTile, Player>
  extends RangeGameObject {
  owner: Player;
  tile: Tile;
  centerTile?: Tile;
  buildStatus?: BuildStatus;
  isSpawned?: boolean;
  rules: RangeGameObject['rules'] & {
    sensorArray: boolean;
    sensorsSight: number;
    ini?: { getNumber(key: string, defaultValue?: number): number };
  };
  cloakableTrait?: SharedDetectCloakable;
  poweredTrait?: {
    isPoweredOn(): boolean;
  };
  sensorsTrait?: unknown;
  getFoundation(): SharedDetectFoundation;
}

export interface SharedDetectCloakPlayer<Tile extends RangeTile> {
  name?: string;
  getOwnedObjects(): Iterable<SharedDetectCloakObject<Tile, SharedDetectCloakPlayer<Tile>>>;
}

export interface SharedDetectCloakGame<Tile extends RangeTile, Player extends SharedDetectCloakPlayer<Tile>> {
  scenarioTeamRuntime?: { usesNativeVisibility?(): boolean };
  alliances: {
    getAllies(player: Player): Iterable<Player>;
  };
  areFriendly(first: SharedDetectCloakObject<Tile, Player>, second: SharedDetectCloakObject<Tile, Player>): boolean;
  events: {
    dispatch(event: unknown): unknown;
  };
  getCombatants(): Iterable<Player>;
  map: {
    technosByTile: {
      queryRange(bounds: unknown): Iterable<SharedDetectCloakObject<Tile, Player>>;
    };
    tileOccupation: ConstructorParameters<typeof RangeHelper>[0];
  };
  traits: {
    get(selector: object): {
      addEventForPlayer(type: RadarEventType, player: Player, tile: Tile, game: SharedDetectCloakGame<Tile, Player>): void;
    };
  };
}

export class SharedDetectCloakTrait<Tile extends RangeTile = RangeTile, Player extends SharedDetectCloakPlayer<Tile> = SharedDetectCloakPlayer<Tile>> {
  readonly detectors = new Set<SharedDetectCloakObject<Tile, Player>>();
  private readonly nativeSensors = new Map<Player, Map<number, number>>();

  [NotifySpawn.onSpawn](gameObject: SharedDetectCloakObject<Tile, Player>, game: SharedDetectCloakGame<Tile, Player>): void {
    if (game.scenarioTeamRuntime?.usesNativeVisibility?.()) {
      if (!gameObject.isTechno()) return;
      const { owner, rules } = gameObject;
      if (gameObject.isBuilding()) {
        if (rules.sensorArray && gameObject.buildStatus === BuildStatus.Ready &&
          (!gameObject.poweredTrait || gameObject.poweredTrait.isPoweredOn())) {
          this.changeNativeSensorCells(owner, gameObject.centerTile ?? gameObject.tile, rules.sensorsSight, 1);
        }
      } else if (gameObject.isUnit()) {
        this.changeNativeSensorCells(owner, gameObject.tile, rules.sensorsSight, 1);
      }
      if (this.isCloakable(gameObject)) this.detect(gameObject, game);
      return;
    }
    if (this.isGlobalDetector(gameObject)) {
      this.detectors.add(gameObject);
      this.updateAroundDetector(gameObject, game);
    }
    if (this.isCloakable(gameObject)) this.detect(gameObject, game);
  }

  [NotifyUnspawn.onUnspawn](gameObject: SharedDetectCloakObject<Tile, Player>, game: SharedDetectCloakGame<Tile, Player>): void {
    if (game.scenarioTeamRuntime?.usesNativeVisibility?.()) {
      if (!gameObject.isTechno()) return;
      const { owner, rules, tile } = gameObject;
      if (gameObject.isBuilding() && rules.sensorArray) {
        // 0x004556D0 debits the live House even when this building never stamped.
        const radius = rules.ini?.getNumber('CloakRadiusInCells', 20) ?? 20;
        this.changeNativeSensorCells(owner, gameObject.centerTile ?? tile, (radius << 24) >> 24, -1);
      } else if (gameObject.isUnit()) {
        this.changeNativeSensorCells(owner, tile, rules.sensorsSight, -1, true);
      }
      return;
    }
    if (gameObject.isTechno() && this.isGlobalDetector(gameObject)) this.detectors.delete(gameObject);
  }

  [NotifyOwnerChange.onChange](gameObject: SharedDetectCloakObject<Tile, Player>, previousOwner: Player, game: SharedDetectCloakGame<Tile, Player>): void {
    if (game.scenarioTeamRuntime?.usesNativeVisibility?.()) {
      if (gameObject.isSpawned !== false && previousOwner && gameObject.isTechno() && gameObject.isUnit()) {
        const { owner, rules, tile } = gameObject;
        this.changeNativeSensorCells(previousOwner, tile, rules.sensorsSight, -1, true);
        this.changeNativeSensorCells(owner, tile, rules.sensorsSight, 1);
      }
      return;
    }
    if (this.isGlobalDetector(gameObject)) this.updateAroundDetector(gameObject, game);
    if (this.isCloakable(gameObject)) this.detect(gameObject, game);
  }

  [NotifyTileChange.onTileChange](gameObject: SharedDetectCloakObject<Tile, Player>, game: SharedDetectCloakGame<Tile, Player>, previousTile: Tile, _forceZoneUpdate: boolean): void {
    if (game.scenarioTeamRuntime?.usesNativeVisibility?.()) {
      if (gameObject.isTechno() && gameObject.isUnit() && previousTile !== gameObject.tile) {
        const { owner, rules, tile } = gameObject;
        this.changeNativeSensorCells(owner, previousTile, rules.sensorsSight, -1, true);
        this.changeNativeSensorCells(owner, tile, rules.sensorsSight, 1);
      }
      return;
    }
    if (this.isGlobalDetector(gameObject)) this.updateAroundDetector(gameObject, game);
    if (this.isCloakable(gameObject)) this.detect(gameObject, game);
  }

  [NotifyObjectTraitAdd.onAdd](gameObject: SharedDetectCloakObject<Tile, Player>, addedTrait: unknown, game: SharedDetectCloakGame<Tile, Player>): void {
    if (!gameObject.isTechno()) return;
    if (addedTrait instanceof CloakableTrait) {
      if (this.isCloakable(gameObject)) this.detect(gameObject, game);
    } else if (addedTrait instanceof SensorsTrait && this.isGlobalDetector(gameObject)) this.updateAroundDetector(gameObject, game);
  }

  [NotifyPower.onPowerLow](_player: Player, _game: SharedDetectCloakGame<Tile, Player>): void {}

  [NotifyPower.onPowerRestore](player: Player, game: SharedDetectCloakGame<Tile, Player>): void {
    if (game.scenarioTeamRuntime?.usesNativeVisibility?.()) return;
    const detectors = [...this.detectors].filter(
      (detector) => detector.owner === player && detector.isBuilding() && detector.poweredTrait,
    );
    this.updateAroundDetectors(detectors, game);
  }

  [NotifyPower.onPowerChange](_player: Player, _game: SharedDetectCloakGame<Tile, Player>): void {}

  [NotifyTick.onTick](game: SharedDetectCloakGame<Tile, Player>): void {
    if (game.scenarioTeamRuntime?.usesNativeVisibility?.()) return;
    for (const player of game.getCombatants())
      for (const gameObject of player.getOwnedObjects() as Iterable<SharedDetectCloakObject<Tile, Player>>)
        if (gameObject.cloakableTrait && !gameObject.cloakableTrait.isCloaked()) this.detect(gameObject, game);
  }

  updateAroundDetectors(detectors: Iterable<SharedDetectCloakObject<Tile, Player>>, game: SharedDetectCloakGame<Tile, Player>): void {
    const gameObjects = new Set<SharedDetectCloakObject<Tile, Player>>();
    for (const detector of detectors)
      for (const gameObject of this.findTechnosAroundDetector(detector, game)) gameObjects.add(gameObject);
    for (const gameObject of gameObjects) if (this.isCloakable(gameObject)) this.detect(gameObject, game);
  }

  updateAroundDetector(detector: SharedDetectCloakObject<Tile, Player>, game: SharedDetectCloakGame<Tile, Player>): void {
    for (const gameObject of this.findTechnosAroundDetector(detector, game))
      if (this.isCloakable(gameObject)) this.detect(gameObject, game);
  }

  findTechnosAroundDetector(detector: SharedDetectCloakObject<Tile, Player>, game: SharedDetectCloakGame<Tile, Player>): Iterable<SharedDetectCloakObject<Tile, Player>> {
    const foundation = detector.getFoundation();
    const sight = detector.rules.sensorsSight + Math.max(foundation.width, foundation.height);
    const min = new Vector2(detector.tile.rx, detector.tile.ry).addScalar(-sight);
    const max = new Vector2(detector.tile.rx, detector.tile.ry).addScalar(sight);
    return game.map.technosByTile.queryRange(new Box2(min, max));
  }

  detect(gameObject: SharedDetectCloakObject<Tile, Player>, game: SharedDetectCloakGame<Tile, Player>): void {
    if (game.scenarioTeamRuntime?.usesNativeVisibility?.()) {
      gameObject.cloakableTrait?.setSensorVisibility?.((viewer) => {
        const { rx, ry } = gameObject.centerTile ?? gameObject.tile;
        return (this.nativeSensors.get(viewer as Player)?.get((ry << 16) | rx) ?? 0) > 0;
      });
      return;
    }
    const rangeHelper = new RangeHelper(game.map.tileOccupation);
    for (const detector of this.detectors)
      if (!game.areFriendly(detector, gameObject)) {
        const sight = detector.rules.sensorsSight;
        if (!(detector.isBuilding() && detector.poweredTrait && !detector.poweredTrait.isPoweredOn()) && rangeHelper.tileDistance(gameObject, detector.tile) <= sight) {
          const wasCloaked = gameObject.cloakableTrait?.isCloaked();
          (gameObject.cloakableTrait as SharedDetectCloakable).uncloak(game);
          if (wasCloaked)
            for (const player of [detector.owner, ...game.alliances.getAllies(detector.owner)])
              game.traits.get(RadarTrait).addEventForPlayer(RadarEventType.GenericNonCombat, player, gameObject.tile, game);
          break;
        }
      }
  }

  private changeNativeSensorCells(owner: Player, center: Tile, radius: number, delta: 1 | -1, positiveOnly = false): void {
    if (!(radius > 0)) return;
    let counts = this.nativeSensors.get(owner);
    if (!counts) {
      if (positiveOnly) return;
      this.nativeSensors.set(owner, counts = new Map());
    }
    const limit = radius * radius;
    for (let dy = 1 - radius; dy < radius; dy++) {
      for (let dx = 1 - radius; dx < radius; dx++) {
        const rx = center.rx + dx;
        const ry = center.ry + dy;
        if (rx < 0 || ry < 0 || dx * dx + dy * dy >= limit) continue;
        const key = (ry << 16) | rx;
        const count = counts.get(key) ?? 0;
        if (positiveOnly && count <= 0) continue;
        const changed = ((count + delta) << 16) >> 16;
        if (changed) counts.set(key, changed);
        else counts.delete(key);
      }
    }
    if (!counts.size) this.nativeSensors.delete(owner);
  }

  getHash(): number {
    if (!this.nativeSensors.size) return 0;
    return fnv32a([...this.nativeSensors].flatMap(([owner, counts]) => [
      ...Array.from(owner.name ?? '', character => character.charCodeAt(0)), -1,
      ...[...counts].flat(), -1,
    ]));
  }

  isGlobalDetector(gameObject: SharedDetectCloakObject<Tile, Player>): boolean {
    return gameObject.isTechno() && !!(gameObject.sensorsTrait || gameObject.rules.sensorArray) && !!gameObject.rules.sensorsSight;
  }

  isCloakable(gameObject: SharedDetectCloakObject<Tile, Player>): boolean {
    return gameObject.isTechno() && !!gameObject.cloakableTrait;
  }
}
