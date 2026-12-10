import { MoveTask } from './MoveTask';
import { GameObject } from '../../GameObject';
import { RangeHelper } from '../../unit/RangeHelper';
import { Coords } from '../../../Coords';
import { LosHelper } from '../../unit/LosHelper';
import { RadialTileFinder } from '../../../map/tileFinder/RadialTileFinder';
import { MovementZone } from '../../../type/MovementZone';
import { ZoneType } from '../../unit/ZoneType';
import { MoveState } from '../../trait/MoveTrait';
import { RandomTileFinder } from '../../../map/tileFinder/RandomTileFinder';
import { LocomotorType } from '../../../type/LocomotorType';
import { bresenham } from '../../../../util/bresenham';
import { FacingUtil } from '../../unit/FacingUtil';
import { Vector2 } from '../../../math/Vector2';
import type {
  MoveWeapon,
  MoveWeaponGame,
  MoveWeaponObject,
  MoveWeaponTarget,
  MoveWeaponTile,
} from './MoveInWeaponRangeTaskTypes';

type LosHelperInstance = InstanceType<typeof LosHelper>;

const isGameObject = (target: MoveWeaponTarget): target is MoveWeaponObject => target instanceof GameObject;

const STRAFE_CLOSE_ENOUGH = 2;
let __export_MoveInWeaponRangeTask: typeof f;

class f extends MoveTask {
  declare game: MoveWeaponGame;
  /** Public so AttackTask can retarget / inspect without a cast bridge. */
  target: MoveWeaponTarget;
  private readonly weapon: MoveWeapon;
  private recalcMinRange: boolean;
  private cancelRequested: boolean;
  private bomberInitialLock: boolean;
  private readonly rangeHelper: RangeHelper;
  private readonly losHelper: LosHelperInstance;
  private bomberManeuverTile: MoveWeaponTile | undefined;
  private bomberQueuedTargetTile: MoveWeaponTile | undefined;

  static getMoveTargetTile(game: MoveWeaponGame, target: MoveWeaponTarget): MoveWeaponTile {
    return isGameObject(target)
      ? target.isBuilding()
        ? game.map.isWithinBounds(target.centerTile)
          ? target.centerTile
          : f.getInBoundsFoundationTile(game, target) ?? target.tile
        : target.tile
      : target;
  }

  static getInBoundsFoundationTile(game: MoveWeaponGame, building: MoveWeaponObject): MoveWeaponTile | undefined {
    return game.map.tileOccupation
      .calculateTilesForGameObject(building.tile, building)
      .find((tile) => game.map.isWithinBounds(tile));
  }

  constructor(game: MoveWeaponGame, target: MoveWeaponTarget, toBridge: boolean, weapon: MoveWeapon) {
    super(game, f.getMoveTargetTile(game, target), toBridge, {
      pathFinderIgnoredBlockers: isGameObject(target) && weapon.range > 0 ? [target] : undefined,
    });
    this.target = target;
    this.weapon = weapon;
    this.recalcMinRange = true;
    this.cancelRequested = false;
    this.bomberInitialLock = false;
    this.rangeHelper = new RangeHelper(game.map.tileOccupation);
    this.losHelper = new LosHelper(game.map.tiles, game.map.tileOccupation);
  }

  onStart(object: MoveWeaponObject): void {
    const target = this.target;
    const map = this.game.map;
    if (object.rules.movementZone === MovementZone.Fly) {
      // Campaign maps can keep an airport outside LocalSize while the attack
      // target is inside it.  MoveTask otherwise refuses to force-cancel while
      // the aircraft is crossing that boundary, leaving a destroyed quarry's
      // AttackTask permanently ahead of the next ScriptType line.
      this.options!.allowOutOfBoundsTarget = true;
    }
    if (isGameObject(target) && target.isBuilding() && object.rules.movementZone !== MovementZone.Fly) {
      const tile = target.tile;
      const foundation = target.getFoundation();
      const relocation = new RadialTileFinder(
        map.tiles,
        map.mapBounds,
        tile,
        foundation,
        1,
        5,
        (candidate) => 0 < map.terrain.getPassableSpeed(candidate, object.rules.speedType, object.isInfantry(), false) && Math.abs(candidate.z - tile.z) < 2,
      ).getNextTile();
      if (relocation && this.rangeHelper.tileDistance(target, relocation) > Math.SQRT2) this.updateTarget(relocation, false);
    }
    this.bomberInitialLock = this.isCloseEnoughToDest(object, object.tile);
    super.onStart(object);
  }

  cancel(): void {
    if (this.bomberManeuverTile) this.cancelRequested = true;
    else super.cancel();
  }

  /** Public so AttackTask can query strafe state without a never cast. */
  shouldAirStrafe(object: MoveWeaponObject): boolean {
    return object.rules.movementZone === MovementZone.Fly && object.rules.locomotor === LocomotorType.Aircraft && object.rules.fighter && this.weapon.projectileRules.iniRot > 1;
  }

  private isBombingRun(object: MoveWeaponObject): boolean {
    return object.rules.movementZone === MovementZone.Fly && object.rules.locomotor === LocomotorType.Aircraft && this.weapon.projectileRules.iniRot <= 1;
  }

  private isAirStrafeCloseEnough(object: MoveWeaponObject): boolean {
    return this.rangeHelper.tileDistance(object, this.targetTile) < Math.min(this.weapon.range, STRAFE_CLOSE_ENOUGH);
  }

  private bomberCanReturn(tile: MoveWeaponTile): boolean {
    return !this.bomberManeuverTile || this.rangeHelper.tileDistance(tile, this.bomberManeuverTile) <= 1;
  }

  private findStrafeDestination(object: MoveWeaponObject, tile: MoveWeaponTile): MoveWeaponTile | undefined {
    return new RandomTileFinder(
      this.game.map.tiles,
      this.game.map.mapBounds,
      tile,
      this.weapon.range,
      this.game,
      (candidate) => this.rangeHelper.isInWeaponRange(object, tile, this.weapon, this.game.rules, candidate),
    ).getNextTile();
  }

  hasReachedDestination(object: MoveWeaponObject): boolean {
    return super.hasReachedDestination(object) || this.canStopAtTile(object, object.tile, object.onBridge);
  }

  canStopAtTile(object: MoveWeaponObject, tile: MoveWeaponTile, onBridge: boolean): boolean {
    if (
      object.zone !== ZoneType.Air &&
      isGameObject(this.target) &&
      this.game.map.tileOccupation.isTileOccupiedBy(tile, this.target) &&
      (!this.target.isUnit() || (this.target.tile === tile && this.target.moveTrait.moveState !== MoveState.Moving && this.target.position.subCell === object.position.subCell))
    ) return false;
    if (object.zone !== ZoneType.Air) {
      if (!super.canStopAtTile(object, tile, onBridge)) return false;
    } else if (this.game.map.tileOccupation.getAirObjectsOnTile(tile).filter((candidate) => candidate.isUnit() && candidate.moveTrait.moveState !== MoveState.Moving && candidate !== object).length) return false;
    return !(this.isBombingRun(object) && !this.bomberCanReturn(tile)) && (!!this.isCancelling() || this.isCloseEnoughToDest(object, tile));
  }

  private isCloseEnoughToDest(object: MoveWeaponObject, tile: MoveWeaponTile): boolean {
    if (object.rules.balloonHover && !object.rules.hoverAttack) return this.rangeHelper.isInTileRange(tile, this.target, 0, 0);
    if (this.weapon.rules.cellRangefinding || !object.isInfantry())
      return this.rangeHelper.isInWeaponRange(object, this.target, this.weapon, this.game.rules, tile) && this.losHelper.hasLineOfSight(tile, this.target, this.weapon);
    const offset = object.zone === ZoneType.Air
      ? object.position.computeSubCellOffset(object.position.desiredSubCell)
      : object.position.getTileOffset();
    const { minRange, range } = this.rangeHelper.computeWeaponRangeVsTarget(tile, this.target, this.weapon, this.game.rules);
    const position = Coords.tile3dToWorld(
      tile.rx + offset.x / Coords.LEPTONS_PER_TILE,
      tile.ry + offset.y / Coords.LEPTONS_PER_TILE,
      tile.z + object.position.tileElevation,
    );
    return (
      (object.isUnit() && object.rules.movementZone === MovementZone.Fly
        ? this.rangeHelper.isInRange2(position, this.target, minRange, range)
        : this.rangeHelper.isInRange3(position, this.target, minRange, range)) &&
      this.losHelper.hasLineOfSight(tile, this.target, this.weapon)
    );
  }

  findRelocationTile(target: MoveWeaponTile, bridge: boolean, object: MoveWeaponObject): MoveWeaponTile | undefined {
    if (object.rules.movementZone !== MovementZone.Fly) return super.findRelocationTile(target, bridge, object) as MoveWeaponTile | undefined;
    const map = this.game.map;
    return new RandomTileFinder(map.tiles, map.mapBounds, target, 1, this.game, (candidate) => this.isCancelling() || this.isCloseEnoughToDest(object, candidate)).getNextTile();
  }

  retarget(target: MoveWeaponTarget, bridge: boolean): void {
    const tile = f.getMoveTargetTile(this.game, target);
    if (this.bomberManeuverTile) this.bomberQueuedTargetTile = tile;
    else {
      this.updateTarget(tile, bridge);
      this.recalcMinRange = true;
    }
    this.target = target;
    if (this.options?.ignoredBlockers) this.options.ignoredBlockers = isGameObject(target) ? [target as MoveWeaponObject & { isSpawned: boolean }] : undefined;
    this.options ??= {};
    // Constructor options accept MoveTaskTargetLike; instance field is MoveTaskUnit[].
    this.options.pathFinderIgnoredBlockers = isGameObject(target) ? ([target] as typeof this.options.pathFinderIgnoredBlockers) : undefined;
  }

  onTick(object: MoveWeaponObject): boolean {
    if (this.recalcMinRange) {
      this.recalcMinRange = false;
      const relocation = this.findMinRangeRelocationTile(object, this.targetTile as MoveWeaponTile);
      if (relocation !== this.targetTile) {
        if (!relocation) { this.cancel(); return false; }
        this.updateTarget(relocation, !!relocation.onBridgeLandType);
      }
    }
    if (this.shouldAirStrafe(object) && !this.isCancelling()) {
      this.updateTarget(f.getMoveTargetTile(this.game, this.target), false);
      if (this.isAirStrafeCloseEnough(object)) {
        const strafeDestination = this.findStrafeDestination(object, this.targetTile as MoveWeaponTile);
        if (strafeDestination) this.updateTarget(strafeDestination, false);
      }
    }
    if (this.isBombingRun(object) && !this.isCancelling() && (!object.ammo || this.weapon.getBurstsFired() || this.bomberInitialLock) && !this.bomberManeuverTile) {
      this.bomberInitialLock = false;
      const sourcePos = object.position.getMapPosition();
      const source = new Vector2(sourcePos.x, sourcePos.y);
      const target = f.getMoveTargetTile(this.game, this.target);
      const direction = new Vector2(target.rx + 0.5, target.ry + 0.5).clone().multiplyScalar(Coords.LEPTONS_PER_TILE).sub(source);
      let distance = direction.length();
      if (!distance) { direction.copy(FacingUtil.toMapCoords(object.direction)); distance = Number.EPSILON; }
      const destination = source.clone().add(direction.setLength(distance + 7 * Coords.LEPTONS_PER_TILE));
      const [firstTile] = bresenham(
        destination.multiplyScalar(1 / Coords.LEPTONS_PER_TILE).floor().x,
        destination.y,
        object.tile.rx,
        object.tile.ry,
      );
      if (!firstTile) throw new Error('Bresenham returned no tiles');
      this.bomberManeuverTile = this.game.map.tiles.getByMapCoords(firstTile.x, firstTile.y) ?? this.game.map.tiles.getPlaceholderTile(firstTile.x, firstTile.y);
      this.options!.allowOutOfBoundsTarget = true;
      this.updateTarget(this.bomberManeuverTile, false);
    }
    if (this.bomberManeuverTile && this.bomberCanReturn(object.tile)) {
      this.bomberManeuverTile = undefined;
      if (this.bomberQueuedTargetTile) {
        this.updateTarget(this.bomberQueuedTargetTile, false);
        this.recalcMinRange = true;
        this.bomberQueuedTargetTile = undefined;
      }
    }
    if (this.cancelRequested && !this.bomberManeuverTile) { this.cancelRequested = false; this.cancel(); }
    return !!(this.isBombingRun(object) && this.isCancelling() && this.forceCancel(object)) || super.onTick(object);
  }

  forceCancel(object: MoveWeaponObject): boolean { return !this.bomberManeuverTile && super.forceCancel(object); }

  private findMinRangeRelocationTile(object: MoveWeaponObject, tile: MoveWeaponTile): MoveWeaponTile | undefined {
    const { minRange, range } = this.rangeHelper.computeWeaponRangeVsTarget(object, this.target, this.weapon, this.game.rules);
    return object.rules.locomotor === LocomotorType.Chrono
      ? this.rangeHelper.isInRange(object, this.target, range - 1, range, this.weapon.rules.cellRangefinding) ? tile : (this.findTileInRange(object, tile, range - 1, 2 * range) ?? tile)
      : this.rangeHelper.isInRange(object, this.target, minRange, Number.POSITIVE_INFINITY, this.weapon.rules.cellRangefinding) ? tile : this.findTileInRange(object, tile, 2 * minRange, range - minRange);
  }

  private findTileInRange(object: MoveWeaponObject, target: MoveWeaponTile, range: number, maxDistance: number): MoveWeaponTile | undefined {
    const map = this.game.map;
    const start = new Vector2(object.tile.rx - target.rx, object.tile.ry - target.ry)
      .setLength(range)
      .floor()
      .add(new Vector2(target.rx, target.ry));
    let tile: MoveWeaponTile | undefined;
    for (const point of bresenham(start.x, start.y, target.rx, target.ry)) {
      tile = map.tiles.getByMapCoords(point.x, point.y);
      if (tile) break;
    }
    if (!tile) return undefined;
    return new RadialTileFinder(map.tiles, map.mapBounds, tile, { width: 1, height: 1 }, 0, maxDistance, (candidate) =>
      this.rangeHelper.isInWeaponRange(object, this.target, this.weapon, this.game.rules, candidate) &&
      this.losHelper.hasLineOfSight(candidate, this.target, this.weapon) &&
      0 < map.terrain.getPassableSpeed(candidate, object.rules.speedType, object.isInfantry(), !!candidate.onBridgeLandType) &&
      !map.terrain.findObstacles({ tile: candidate, onBridge: !!candidate.onBridgeLandType }, object).length,
    ).getNextTile();
  }
}

__export_MoveInWeaponRangeTask = f;
export { STRAFE_CLOSE_ENOUGH, __export_MoveInWeaponRangeTask as MoveInWeaponRangeTask };
