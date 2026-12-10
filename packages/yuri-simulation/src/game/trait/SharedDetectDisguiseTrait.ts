import { RangeHelper } from '../gameobject/unit/RangeHelper';
import { Box2 } from '../math/Box2';
import { Vector2 } from '../math/Vector2';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyPower } from './interface/NotifyPower';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTileChange } from './interface/NotifyTileChange';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import type { SharedDetectGame, SharedDetectGameObject, SharedDetectPlayer, SharedDetectTile } from './SharedDetectDisguiseTypes';

let __export_SharedDetectDisguiseTrait: typeof h;
class h<Player extends SharedDetectPlayer = SharedDetectPlayer> {
  detectors: Set<SharedDetectGameObject<Player>>;

  constructor() {
    this.detectors = new Set();
  }

  [NotifySpawn.onSpawn](object: SharedDetectGameObject<Player>, game: SharedDetectGame<Player>): void {
    (this.isGlobalDetector(object) && (this.detectors.add(object), this.updateAroundDetector(object, game)),
      this.isDisguisable(object) && this.detect(object, game));
  }

  [NotifyUnspawn.onUnspawn](object: SharedDetectGameObject<Player>, game: SharedDetectGame<Player>): void {
    object.isTechno() &&
      (this.isGlobalDetector(object) && (this.detectors.delete(object), this.updateAroundDetector(object, game)),
      this.isDisguisable(object) && this.undetect(object, game));
  }

  [NotifyOwnerChange.onChange](object: SharedDetectGameObject<Player>, _owner: Player, game: SharedDetectGame<Player>): void {
    (this.isGlobalDetector(object) && this.updateAroundDetector(object, game),
      this.isDisguisable(object) && (this.undetect(object, game), this.detect(object, game)));
  }

  [NotifyTileChange.onTileChange](object: SharedDetectGameObject<Player>, game: SharedDetectGame<Player>, tile: SharedDetectTile): void {
    (this.isGlobalDetector(object) && (this.updateAroundDetector(object, game, tile), this.updateAroundDetector(object, game)),
      this.isDisguisable(object) && (this.undetect(object, game), this.detect(object, game)));
  }

  [NotifyPower.onPowerLow](player: Player, game: SharedDetectGame<Player>): void {
    const detectors = [...this.detectors].filter(
      (detector) => detector.owner === player && detector.isBuilding() && detector.poweredTrait && !detector.poweredTrait.isPoweredOn(),
    );
    this.updateAroundDetectors(detectors, game);
  }

  [NotifyPower.onPowerRestore](player: Player, game: SharedDetectGame<Player>): void {
    const detectors = [...this.detectors].filter(
      (detector) => detector.owner === player && detector.isBuilding() && detector.poweredTrait,
    );
    this.updateAroundDetectors(detectors, game);
  }

  [NotifyPower.onPowerChange](_player: Player, _game: SharedDetectGame<Player>): void {}

  updateAroundDetectors(detectors: Iterable<SharedDetectGameObject<Player>>, game: SharedDetectGame<Player>): void {
    const objects = new Set<SharedDetectGameObject<Player>>();
    for (const detector of detectors) for (const object of this.findTechnosAroundDetector(detector, game, detector.tile)) objects.add(object);
    for (const object of objects) this.isDisguisable(object) && (this.undetect(object, game), this.detect(object, game));
  }

  updateAroundDetector(detector: SharedDetectGameObject<Player>, game: SharedDetectGame<Player>, tile: SharedDetectTile = detector.tile): void {
    for (const object of this.findTechnosAroundDetector(detector, game, tile))
      this.isDisguisable(object) && (this.undetect(object, game), this.detect(object, game));
  }

  findTechnosAroundDetector(detector: SharedDetectGameObject<Player>, game: SharedDetectGame<Player>, tile: SharedDetectTile): Iterable<SharedDetectGameObject<Player>> {
    const foundation = detector.getFoundation();
    const range = detector.rules.detectDisguiseRange + Math.max(foundation.width, foundation.height);
    const min = new Vector2(tile.rx, tile.ry).addScalar(-range);
    const max = new Vector2(tile.rx, tile.ry).addScalar(range);
    return game.map.technosByTile.queryRange(new Box2(min, max));
  }

  detect(object: SharedDetectGameObject<Player>, game: SharedDetectGame<Player>): void {
    const players = new Set<Player>();
    const rangeHelper = new RangeHelper(game.map.tileOccupation);
    for (const detector of this.detectors)
      if (!game.areFriendly(detector, object)) {
        const owner = detector.owner;
        const range = detector.rules.detectDisguiseRange;
        if (!players.has(owner))
          if (!(detector.isBuilding() && detector.poweredTrait && !detector.poweredTrait.isPoweredOn()) && rangeHelper.tileDistance(object, detector.tile) <= range)
            for (const player of [owner, ...game.alliances.getAllies(owner)]) players.add(player);
      }
    for (const player of players) player.sharedDetectDisguiseTrait?.add(object);
  }

  undetect(object: SharedDetectGameObject<Player>, game: SharedDetectGame<Player>): void {
    for (const player of game.getCombatants()) player.sharedDetectDisguiseTrait?.delete(object);
  }

  isGlobalDetector(object: SharedDetectGameObject<Player>): boolean {
    return !(!object.isTechno() || !object.rules.detectDisguiseRange);
  }

  isDisguisable(object: SharedDetectGameObject<Player>): boolean {
    return !((!object.isInfantry() && !object.isVehicle()) || !object.disguiseTrait);
  }
}
__export_SharedDetectDisguiseTrait = h;
export { __export_SharedDetectDisguiseTrait as SharedDetectDisguiseTrait };
