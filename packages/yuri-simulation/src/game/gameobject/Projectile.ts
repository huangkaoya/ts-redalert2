import { GameObject } from "./GameObject";
import { spawnWarheadDebris } from "./common/WarheadDebris";
import { ObjectType } from "../../engine/type/ObjectType";
import { Weapon } from "../Weapon";
import { WeaponType } from "../WeaponType";
import { FacingUtil } from "./unit/FacingUtil";
import { Coords } from "../Coords";
import { ZoneType } from "./unit/ZoneType";
import { LayerType } from "../map/TileOccupation";
import { RadialTileFinder } from "../map/tileFinder/RadialTileFinder";
import { RangeHelper, type RangeGameObject, type RangeWeapon } from "./unit/RangeHelper";
import { TargetUtil } from "./unit/TargetUtil";
import {
  angleDegBetweenVec2,
  rotateVec2,
  rotateVec3Towards,
} from "../math/geometry";
import { RandomTileFinder } from "../map/tileFinder/RandomTileFinder";
import { clamp } from "../../util/math";
import { MovementZone } from "../type/MovementZone";
import { StanceType } from "./infantry/StanceType";
import { MovePositionHelper } from "./unit/MovePositionHelper";
import { GameSpeed } from "../GameSpeed";
import { VeteranLevel } from "./unit/VeteranLevel";
import { ScatterTask } from "./task/ScatterTask";
import { Warhead } from "../Warhead";
import { ObjectRules } from "../rules/ObjectRules";
import { CollisionHelper, type CollisionTile, type CollisionTileOccupation } from "./unit/CollisionHelper";
import { CollisionType } from "./unit/CollisionType";
import { Vector2 } from "../math/Vector2";
import { Vector3 } from "../math/Vector3";
import { SpecialWarheadType } from "../SpecialWarheadType";
import type { ScatterTaskGame } from "./unit/ScatterPositionTypes";
import type { MovePositionMap } from "./unit/MovePositionHelper";
import type { WeaponGameObject, WeaponGameRules } from "../Weapon";
import type {
  ParsedProjectileRules,
  ProjectileBaseObject,
  ProjectileCollisionResult,
  ProjectileGame,
  ProjectileGameObject,
  ProjectileObjectArt,
  ProjectilePosition,
  ProjectileRuntimeTileOccupation,
  ProjectileTarget,
  ProjectileTile,
  ProjectileUnit,
  ProjectileVector,
  ProjectileWarhead,
  ProjectileWeapon,
  ProjectilePlayer,
} from "./ProjectileTypes";

export enum ProjectileState {
  Travel,
  Impact,
  Detonation,
}
const D = ProjectileState;

class l
  extends GameObject<
    ParsedProjectileRules,
    ProjectileObjectArt,
    ProjectileGame,
    ProjectileTile
  >
  implements ProjectileBaseObject {
  _fromObject: ProjectileUnit | undefined;
  readonly tileOccupation: ProjectileRuntimeTileOccupation;
  state: ProjectileState;
  detonationTimer: number;
  collisionType: number;
  direction: number;
  zone: number;
  isShrapnel: boolean;
  isNuke: boolean;
  baseDamageMultiplier: number;
  declare nativeFiringStrength?: number;
  veteranDamageMult: number;
  snapToTarget: boolean;
  targetLockLost: boolean;
  limboTravelTicks: number;
  homingTravelDistance: number;
  homingTravelTicks: number;
  velocity: ProjectileVector;
  readonly sonicVisitedObjects: Map<ProjectileUnit, Set<ProjectileTile>>;
  readonly collisionHelper: InstanceType<typeof CollisionHelper>;
  initialSelfPosition!: ProjectileVector;
  target!: ProjectileTarget;
  fromWeapon!: ProjectileGameObject["fromWeapon"];
  fromPlayer!: ProjectileGameObject["fromPlayer"];
  maxSpeed: number | undefined;
  initialTileDistToTarget!: number;
  homingMoveDir: ProjectileVector | undefined;
  aimPoint!: ProjectileVector;
  overshootTiles: number | undefined;
  lastTargetLockPosition: ProjectileVector | undefined;
  speed: number | undefined;
  impactAnim: string | undefined;
  declare position: ProjectilePosition;
  declare firedFromOpenTransport?: boolean;
  declare firedFromGarrison?: boolean;
  declare firingOccupantId?: number;
  declare occupyDamageMultiplier?: number;
  declare rules: ParsedProjectileRules;
  declare art: ProjectileObjectArt;
  get fromObject() {
    return this._fromObject;
  }
  set fromObject(value: ProjectileUnit | undefined) {
    this._fromObject = value;
    if (value?.veteranTrait && !value.isDestroyed)
      this.veteranDamageMult = value.veteranTrait.getVeteranDamageMultiplier();
  }
  get rot(): number {
    return this.fromWeapon.rules.isSonic
      ? ObjectRules.iniRotToDegsPerTick(this.iniRot)
      : this.rules.rot;
  }
  get iniRot(): number {
    return this.fromWeapon.rules.isSonic ? 10 : this.rules.iniRot;
  }
  static factory(
    name: string,
    rules: ParsedProjectileRules,
    art: ProjectileObjectArt,
    tileOccupation: ProjectileRuntimeTileOccupation,
  ): l {
    return new this(name, rules, art, tileOccupation);
  }
  constructor(
    name: string,
    rules: ParsedProjectileRules,
    art: ProjectileObjectArt,
    tileOccupation: ProjectileRuntimeTileOccupation,
  ) {
    super(ObjectType.Projectile, name, rules, art);
    this.tileOccupation = tileOccupation;
    this.state = ProjectileState.Travel;
    this.detonationTimer = 0;
    this.collisionType = CollisionType.None;
    this.direction = 0;
    this.zone = ZoneType.Air;
    this.isShrapnel = false;
    this.isNuke = false;
    this.baseDamageMultiplier = 1;
    this.veteranDamageMult = 1;
    this.snapToTarget = false;
    this.targetLockLost = false;
    this.limboTravelTicks = 0;
    this.homingTravelDistance = 0;
    this.homingTravelTicks = 0;
    this.velocity = new Vector3();
    this.sonicVisitedObjects = new Map();
    this.collisionHelper = new CollisionHelper(
      tileOccupation as CollisionTileOccupation<CollisionTile, ProjectilePlayer>,
    );
  }
  onSpawn(game: ProjectileGame): void {
    super.onSpawn(game);
    this.initialSelfPosition = this.position.worldPosition.clone();
    if (
      !this.target.obj ||
      this.fromWeapon.type === WeaponType.DeathWeapon ||
      this.fromWeapon.rules.limboLaunch ||
      (!this.isHoming() &&
        this.fromWeapon.speed === Number.POSITIVE_INFINITY) ||
      this.rules.inaccurate ||
      this.rules.arcing ||
      this.rules.flakScatter
    ) {
      // The original branch intentionally skips immediate damage in these projectile modes.
    } else {
      let damage = this.computeBaseDamage(game);
      if (damage > 0) {
        damage = this.fromWeapon.warhead.computeDamage(
          damage,
          this.target.obj,
          game,
        );
        this.target.obj.healthTrait?.projectDamage(damage);
      }
    }
    game.afterTick(() => {
      const rangeHelper = new RangeHelper(this.tileOccupation);
      const tileDistance =
        rangeHelper.distance2(
          this.target.getWorldCoords(),
          this as unknown as RangeGameObject,
        ) /
        Coords.LEPTONS_PER_TILE;
      this.initialTileDistToTarget = tileDistance;
      this.maxSpeed = this.computeMaxSpeed(
        this.fromWeapon.speed,
        tileDistance,
        game.rules.audioVisual.gravity,
      );
    });
    if (this.isHoming()) {
      if (this.iniRot === 1)
        this.homingMoveDir = this.target
          .getWorldCoords()
          .clone()
          .sub(this.position.worldPosition);
      if (
        this.fromObject?.isAircraft() &&
        this.rules.isAntiGround &&
        !this.rules.isAntiAir
      ) {
        const target = this.target.obj;
        if (
          target?.isVehicle() &&
          !target.isDestroyed &&
          target.veteranLevel === VeteranLevel.Elite &&
          !target.unitOrderTrait.hasTasks()
        )
          target.unitOrderTrait.addTask(
            new ScatterTask(game as unknown as ScatterTaskGame),
          );
      }
    } else if (this.rules.vertical) {
      const position = this.position.clone();
      position.tileElevation = this.fromWeapon.warhead.rules.nukeMaker
        ? Coords.worldToTileHeight(
            this.fromWeapon.projectileRules.detonationAltitude,
          )
        : 0;
      this.aimPoint = position.worldPosition.clone();
    } else {
      const initialTargetPosition = this.target.getWorldCoords().clone();
      game.afterTick(() => {
        const targetMovement = this.target
          .getWorldCoords()
          .clone()
          .sub(initialTargetPosition);
        const targetMoved = targetMovement.length() > Coords.LEPTONS_PER_TILE;
        const aimPoint = targetMoved
          ? initialTargetPosition
          : this.target.obj?.isUnit() &&
              this.target.obj.moveTrait.velocity.length() &&
              isFinite(this.maxSpeed!)
            ? this.computeAimPointVersusMovingTarget(
                this.target.obj,
                this.maxSpeed!,
                this.position.worldPosition,
                game.map,
              )
            : this.target.getWorldCoords().clone();
        this.aimPoint = aimPoint;
        this.snapToTarget =
          !targetMoved &&
          isFinite(this.maxSpeed!) &&
          !this.fromWeapon.warhead.rules.sonic;
        if (this.rules.inaccurate || this.rules.flakScatter) {
          this.adjustAimForBallisticScatter(game, aimPoint);
          this.snapToTarget = false;
        }
        if (!targetMoved && this.rules.arcing) {
          if (this.rules.inaccurate) {
            this.overshootTiles =
              this.calculateInaccurateBallisticOvershoot(game);
            this.snapToTarget = false;
          } else if (
            this.target.obj?.isVehicle() &&
            this.target.obj.moveTrait.isMoving()
          ) {
            this.overshootTiles = this.calculateBallisticOvershootVsMoving(
              game,
              this.target.obj,
            );
            if (this.overshootTiles) this.snapToTarget = false;
          }
        }
        const distanceToAimPoint = aimPoint
          .clone()
          .sub(this.position.worldPosition);
        if (distanceToAimPoint.length() < this.fromWeapon.speed)
          this.update(game);
      });
    }
  }
  adjustAimForBallisticScatter(
    game: ProjectileGame,
    target: ProjectileVector,
  ): void {
    let scatter = game.rules.combatDamage.ballisticScatter;
    const distance = this.rules.flakScatter
      ? (this.rules.inviso && (scatter *= 2), game.generateRandom() * scatter)
      : scatter / 2 + game.generateRandom() * (scatter / 2);
    let worldDistance = distance * Coords.LEPTONS_PER_TILE;
    if (this.rules.flakScatter) {
      const travelDistance = target
        .clone()
        .sub(this.initialSelfPosition)
        .length();
      worldDistance *=
        travelDistance / (this.fromWeapon.range * Coords.LEPTONS_PER_TILE);
    }
    const offset = rotateVec2(
      new Vector2(worldDistance, 0),
      game.generateRandomInt(0, 360),
    );
    const targetTile = Coords.vecWorldToGround(target)
      .add(offset)
      .multiplyScalar(1 / Coords.LEPTONS_PER_TILE)
      .floor();
    if (game.map.tiles.getByMapCoords(targetTile.x, targetTile.y))
      target.add(new Vector3(offset.x, 0, offset.y));
  }
  calculateBallisticOvershootVsMoving(
    game: ProjectileGame,
    target: ProjectileUnit,
  ): number {
    const flightVector = this.target
      .getWorldCoords()
      .clone()
      .sub(this.initialSelfPosition);
    const projectileDirection = Coords.vecWorldToGround(flightVector);
    const targetDirection = Coords.vecWorldToGround(target.moveTrait.velocity);
    const angle = angleDegBetweenVec2(
      projectileDirection,
      targetDirection,
    );
    const directionFactor = (angle > 90 ? 180 - angle : angle) / 90;
    const distance = flightVector.length() / Coords.LEPTONS_PER_TILE;
    const chance = (directionFactor * distance) / 5;
    return game.generateRandom() <= chance ? 2 * Math.min(1, distance / 5) : 0;
  }
  calculateInaccurateBallisticOvershoot(game: ProjectileGame): number {
    return game.generateRandom() <= 0.5 ? 2 : 0;
  }
  update(game: ProjectileGame): void {
    if (this.maxSpeed === undefined) return;
    super.update(game);
    if (this.state === ProjectileState.Impact) {
      if (this.detonationTimer > 0) this.detonationTimer--;
      else this.detonate(game, this.collisionType);
      return;
    }
    const previousVelocity = this.velocity.clone();
    let previousPosition = this.position.clone();
    this.velocity.set(0, 0, 0);
    if (this.fromWeapon.rules.limboLaunch) {
      if (!this.fromObject)
        throw new Error("Limbo launch projectile must be fired from a unit");
      if (this.fromObject.isDestroyed) {
        game.destroyObject(this);
        return;
      }
    }
    const speed = this.updateSpeed(this.maxSpeed);
    this.speed = speed;
    let targetPosition = this.target.getWorldCoords();
    if (
      this.lastTargetLockPosition &&
      (this.targetLockLost ||
        targetPosition.clone().sub(this.lastTargetLockPosition).length() >=
          Coords.LEPTONS_PER_TILE)
    ) {
      targetPosition = this.lastTargetLockPosition;
      this.targetLockLost = true;
    } else this.lastTargetLockPosition = targetPosition.clone();
    if (this.isHoming()) {
      const target = this.target.obj;
      if (
        target?.isUnit() &&
        (target.isDestroyed || target.isCrashing || !target.isSpawned) &&
        (this.fromWeapon.rules.limboLaunch ||
          this.homingTravelDistance >= 2 * Coords.LEPTONS_PER_TILE)
      ) {
        this.detonate(game);
        return;
      }
      if (!this.homingMoveDir) {
        const mapDirection = FacingUtil.toMapCoords(this.direction);
        this.homingMoveDir = new Vector3(mapDirection.x, 0, mapDirection.y);
        if (this.fromObject?.isAircraft()) {
          this.homingMoveDir.y = -9999999;
          this.homingMoveDir.normalize();
        }
      }
      if (this.fromWeapon.rules.limboLaunch) {
        if (!this.targetLockLost) {
          if (this.limboTravelTicks > 10) {
            this.position.moveToLeptons(
              this.target.obj!.position.getMapPosition(),
            );
            this.position.tileElevation =
              this.target.obj!.position.tileElevation;
            this.detonate(game);
            return;
          }
          this.limboTravelTicks++;
        }
      } else if (!this.isInHomingRange(targetPosition, game)) {
        this.detonate(game);
        return;
      }
      const rangeHelper = new RangeHelper(this.tileOccupation);
      let targetDistance = Math.floor(
        rangeHelper.distance2(
          targetPosition,
          this as unknown as RangeGameObject,
        ) /
          Coords.LEPTONS_PER_TILE,
      );
      const useFineRotation = targetDistance > 2 && this.iniRot > 1;
      const directionToTarget = targetPosition
        .clone()
        .sub(this.position.worldPosition);
      let elevationAdjustment = 0;
      if (this.homingTravelTicks >= this.rules.courseLockDuration) {
        if (useFineRotation) {
          rotateVec3Towards(
            this.homingMoveDir,
            new Vector3(
              directionToTarget.x,
              this.homingMoveDir.y,
              directionToTarget.z,
            ),
            this.rot,
          );
          if (!this.rules.level) {
            const targetElevation =
              clamp(Math.floor(this.initialTileDistToTarget) - 1, 0, 2) +
              clamp(targetDistance - 2, 0, 3);
            const bridgeElevation =
              this.tileOccupation.getBridgeOnTile(
                this.tile,
              )?.tileElevation ?? 0;
            const elevationDifference =
              targetElevation - (this.position.tileElevation - bridgeElevation);
            if (elevationDifference) {
              const maximumAdjustment = 0.25 + (6 / this.iniRot) * 0.1;
              elevationAdjustment = Coords.tileHeightToWorld(
                Math.sign(elevationDifference) *
                  Math.min(Math.abs(elevationDifference), maximumAdjustment),
              );
            }
          }
        } else
          rotateVec3Towards(
            this.homingMoveDir,
            directionToTarget,
            this.rot,
          );
      }
      this.direction = FacingUtil.fromMapCoords(
        new Vector2(this.homingMoveDir.x, this.homingMoveDir.z),
      );
      const distance = directionToTarget.length();
      const travelledDistance = Math.min(distance, speed);
      this.homingTravelDistance += travelledDistance;
      this.homingTravelTicks++;
      let detonate = false;
      let collision = CollisionType.None;
      let collisionTarget: ProjectileUnit | undefined;
      if (distance >= Coords.LEPTONS_PER_TILE / 4) {
        const movement = this.homingMoveDir
          .clone()
          .setLength(travelledDistance);
        if (elevationAdjustment) movement.y += elevationAdjustment;
        if (travelledDistance === speed) this.velocity.copy(movement);
        const nextPosition = movement.clone().add(this.position.worldPosition);
        if (game.map.mapBounds.isWithinHardBounds(nextPosition))
          this.position.moveByLeptons3(movement);
        else detonate = true;
        const obstacle = this.checkObstacles(previousPosition, game);
        collision = obstacle.type;
        collisionTarget = obstacle.target;
        if (collision) detonate = true;
        else {
          const remaining = targetPosition
            .clone()
            .sub(this.position.worldPosition)
            .length();
          if (distance < remaining && remaining < 2 * Coords.LEPTONS_PER_TILE)
            detonate = true;
        }
      } else {
        if (game.map.isWithinHardBounds(targetPosition))
          this.position.moveByLeptons3(directionToTarget);
        detonate = true;
      }
      if (detonate) {
        if (collisionTarget && collision === CollisionType.Wall)
          this.position.moveByLeptons3(
            collisionTarget.position.worldPosition
              .clone()
              .sub(this.position.worldPosition),
          );
        this.collisionType = collision;
        this.detonate(game, collision);
      }
    } else {
      const movement = this.aimPoint.clone().sub(this.position.worldPosition);
      if (!this.rules.vertical)
        this.direction = FacingUtil.fromMapCoords(
          new Vector2(movement.x, movement.z),
        );
      if (this.rules.arcing) movement.y = 0;
      const travelledDistance = Math.min(movement.length(), speed);
      movement.setLength(travelledDistance);
      if (this.rules.arcing) {
        const groundPosition = Coords.vecWorldToGround(
          this.position.worldPosition
            .clone()
            .sub(this.initialSelfPosition)
            .add(movement),
        );
        const aimVector = this.aimPoint.clone().sub(this.initialSelfPosition);
        const groundDistance = groundPosition.length();
        const aimGroundDistance = Coords.vecWorldToGround(aimVector).length();
        const aimElevation = aimVector.y;
        const gravity = game.rules.audioVisual.gravity;
        if (aimGroundDistance)
          movement.y =
            (((aimElevation / aimGroundDistance) * speed +
              ((gravity / 2) * aimGroundDistance) / speed) *
              groundDistance) /
              speed -
            (gravity * (groundDistance / speed) * (groundDistance / speed)) /
              2 +
            this.initialSelfPosition.y -
            this.position.worldPosition.y;
      }
      let detonate = false;
      let nextPosition = movement.clone().add(this.position.worldPosition);
      if (game.map.isWithinHardBounds(nextPosition))
        this.position.moveByLeptons3(movement);
      else detonate = true;
      let collision = CollisionType.None;
      let collisionTarget: ProjectileUnit | undefined;
      if (travelledDistance >= 1) {
        if (travelledDistance === speed || this.overshootTiles)
          this.velocity.copy(movement);
        const obstacle = this.checkObstacles(previousPosition, game);
        collision = obstacle.type;
        collisionTarget = obstacle.target;
        if (collision || travelledDistance < speed) detonate = true;
      } else detonate = true;
      if (detonate) {
        if (collision) {
          if (collisionTarget && collision === CollisionType.Wall) {
            const collisionPosition = collisionTarget.isBuilding()
              ? Coords.tile3dToWorld(
                  collisionTarget.tile.rx + 0.5,
                  collisionTarget.tile.ry + 0.5,
                  collisionTarget.tile.z,
                )
              : collisionTarget.position.worldPosition;
            this.position.moveByLeptons3(
              collisionPosition.clone().sub(this.position.worldPosition),
            );
          }
        } else if (this.overshootTiles) {
          const overshoot = Coords.vecWorldToGround(previousVelocity).setLength(
            this.overshootTiles * Coords.LEPTONS_PER_TILE,
          );
          rotateVec2(overshoot, game.generateRandomInt(-45, 45));
          nextPosition = Coords.vecGroundToWorld(overshoot).add(
            this.position.worldPosition,
          );
          if (!game.map.isWithinHardBounds(nextPosition)) {
            game.unspawnObject(this);
            return;
          }
          this.position.moveByLeptons(overshoot.x, overshoot.y);
        } else if (this.snapToTarget && !this.targetLockLost) {
          if (!game.map.isWithinHardBounds(targetPosition)) {
            game.unspawnObject(this);
            return;
          }
          this.position.moveByLeptons3(
            targetPosition.clone().sub(this.position.worldPosition),
          );
        }
        this.collisionType = collision;
        if (this.isNuke) {
          this.state = ProjectileState.Impact;
          this.detonationTimer = 2.5 * GameSpeed.BASE_TICKS_PER_SECOND;
        } else this.detonate(game, collision);
      }
    }
    const warhead = this.fromWeapon.warhead;
    if (warhead.rules.sonic) {
      const sonicDistance = (11 / 30) * Coords.LEPTONS_PER_TILE;
      const sonicPosition = this.position.worldPosition
        .clone()
        .add(this.velocity.clone().setLength(sonicDistance));
      const sonicTilePosition = Coords.vecWorldToGround(sonicPosition)
        .multiplyScalar(1 / Coords.LEPTONS_PER_TILE)
        .floor();
      const sonicTile = game.map.tiles.getByMapCoords(
        sonicTilePosition.x,
        sonicTilePosition.y,
      );
      if (sonicTile && sonicTile !== this.fromObject?.tile) {
        const zone = game.map.getTileZone(sonicTile);
        for (const object of game.map.getGroundObjectsOnTile(sonicTile)) {
          if (
            (!object.isUnit() || !object.onBridge) &&
            (!object.isTechno() ||
              !object.rules.typeImmune ||
              object.owner !== this.fromPlayer ||
              object.name !== this.fromObject?.name) &&
            (!object.isAircraft() || !object.rules.spawned) &&
            warhead.canDamage(object, sonicTile, zone)
          ) {
            const tiles =
              this.sonicVisitedObjects.get(object) ?? new Set<ProjectileTile>();
            tiles.add(sonicTile);
            this.sonicVisitedObjects.set(object, tiles);
          }
        }
      }
      for (const [object, tiles] of this.sonicVisitedObjects) {
        for (const tile of tiles) {
          if (
            !game.map.tileOccupation.isTileOccupiedBy(tile, object) ||
            !object.isSpawned
          )
            continue;
          let damage =
            this.fromWeapon.rules.ambientDamage *
            this.veteranDamageMult *
            this.baseDamageMultiplier;
          damage = warhead.computeDamage(damage, object, game);
          warhead.inflictDamage(
            damage,
            object,
            {
              player: this.fromPlayer,
              weapon: this.fromWeapon,
              obj: this.fromObject,
            },
            game,
            object !== this.target.obj,
          );
        }
      }
    }
  }
  isHoming(): boolean {
    return !!this.rot && !this.rules.arcing;
  }
  isInHomingRange(
    targetPosition: ProjectileVector,
    game: ProjectileGame,
  ): boolean {
    let inRange = true;
    const target = this.target.obj;
    if (target?.isUnit() && this.fromObject) {
      const rangeHelper = new RangeHelper(this.tileOccupation);
      const range = rangeHelper.computeWeaponRangeVsTarget(
        this.fromObject as unknown as RangeGameObject,
        target as unknown as RangeGameObject,
        this.fromWeapon as unknown as RangeWeapon,
        game.rules,
      ).range;
      if (this.fromWeapon.rules.limboLaunch)
        inRange = rangeHelper.isInRange3(
          this.initialSelfPosition,
          targetPosition,
          0,
          range + 0.5,
        );
      else {
        const targetSpeed = target.moveTrait.velocity.length();
        if (targetSpeed) {
          if (this.fromObject.rules.movementZone === MovementZone.Fly) {
            if (this.speed! / targetSpeed > 5)
              inRange = rangeHelper.isInRange2(
                this.initialSelfPosition,
                this.position.worldPosition,
                0,
                range,
              );
          } else if (
            isFinite(this.fromWeapon.speed) &&
            this.fromWeapon.speed / target.rules.speed > 3.5
          )
            inRange = rangeHelper.isInRange3(
              this.initialSelfPosition,
              this.position.worldPosition,
              0,
              range,
            );
        }
      }
    }
    return inRange;
  }
  updateSpeed(maxSpeed: number): number {
    return this.isHoming() || this.rules.vertical
      ? this.speed === undefined
        ? Math.min(maxSpeed, this.rules.acceleration)
        : Math.min(maxSpeed, this.speed + this.rules.acceleration)
      : maxSpeed;
  }
  computeMaxSpeed(speed: number, distance: number, gravity: number): number {
    let maxSpeed = speed;
    if (this.rules.arcing) {
      maxSpeed *= (1 + gravity / 6) / 2;
      distance = Math.floor(distance);
      maxSpeed *= distance <= 8 ? 1 : 1 + (distance / 8) * 0.5;
    }
    if (this.fromWeapon.warhead.rules.sonic)
      maxSpeed = Math.ceil((distance * Coords.LEPTONS_PER_TILE) / 21);
    return maxSpeed;
  }
  checkObstacles(
    position: ProjectilePosition,
    game: ProjectileGame,
  ): ProjectileCollisionResult {
    return this.fromWeapon.rules.limboLaunch
      ? {
          type: CollisionType.None,
        }
      : (this.collisionHelper.checkCollisions(this.position, position, {
          cliffs: this.rules.subjectToCliffs,
          ground: this.isHoming(),
          shore: this.rules.level,
          walls: this.rules.subjectToWalls,
          units:
            !this.rules.inaccurate &&
            ((player) =>
              this.fromPlayer !== (player as ProjectilePlayer) &&
              !game.alliances.areAllied(
                this.fromPlayer,
                player as ProjectilePlayer,
              )),
        }) as unknown as ProjectileCollisionResult);
  }
  computeBaseDamage(game: ProjectileGame): number {
    const weapon = this.fromWeapon;
    const warhead = weapon.warhead;
    let damage = weapon.rules.damage;
    if (weapon.type === WeaponType.DeathWeapon && warhead.rules.ivanBomb)
      damage = game.rules.combatDamage.ivanDamage;
    if (this.nativeFiringStrength !== undefined) {
      // FireAt sends an integer shot. House/techno firepower and veterancy
      // each truncate before the bunker, open transport and occupancy factors.
      if (damage > 0) {
        damage = Math.trunc(damage * this.nativeFiringStrength);
        damage = Math.trunc(damage * this.veteranDamageMult);
      }
      return Math.trunc(damage * this.baseDamageMultiplier * (this.occupyDamageMultiplier ?? 1));
    }
    damage *= this.baseDamageMultiplier;
    if (weapon.type === WeaponType.DeathWeapon && this.fromObject)
      damage *= this.fromObject.rules.deathWeaponDamageModifier;
    damage *= this.veteranDamageMult;
    return this.occupyDamageMultiplier === undefined
      ? damage : Math.trunc(Math.trunc(damage) * this.occupyDamageMultiplier);
  }
  detonate(game: ProjectileGame, collision = CollisionType.None): void {
    const weapon = this.fromWeapon;
    let warhead: ProjectileWarhead = weapon.warhead;
    const zone = (this.zone = this.collisionHelper.computeDetonationZone(
      this.tile,
      this.tileElevation,
      collision,
    ));
    const detonationTile = this.tile;
    if (weapon.type === WeaponType.DeathWeapon && warhead.rules.ivanBomb)
      warhead = new Warhead(
        game.rules.getWarhead(game.rules.combatDamage.ivanWarhead),
      ) as unknown as ProjectileWarhead;
    let damage = this.computeBaseDamage(game);
    game.destroyObject(this);
    this.state = ProjectileState.Detonation;
    const target = this.target.obj;
    let parasiteInfested = false;
    if (
      warhead.rules.parasite &&
      target?.isUnit() &&
      detonationTile === target.tile &&
      warhead.canDamage(target, detonationTile, zone)
    ) {
      if (target.isInfantry()) damage = Number.POSITIVE_INFINITY;
      else if (target.parasiteableTrait && this.fromObject?.isUnit()) {
        if (!(this.fromWeapon instanceof Weapon))
          throw new Error(
            "Projectile with parasite warhead must have a weapon reference",
          );
        target.parasiteableTrait.infest(this.fromObject, this.fromWeapon);
        parasiteInfested = true;
      }
    }
    let detonateNormally = true;
    if (parasiteInfested) detonateNormally = false;
    if (warhead.rules.sonic) detonateNormally = false;
    if (warhead.rules.ivanBomb) {
      detonateNormally = false;
      if (
        target?.isTechno() &&
        target.tntChargeTrait &&
        !target.tntChargeTrait.hasCharge() &&
        !target.isDestroyed &&
        !target.warpedOutTrait.isInvulnerable()
      )
        target.tntChargeTrait.setCharge(
          game.rules.combatDamage.ivanTimedDelay,
          game.currentTick,
          {
            player: this.fromPlayer,
            obj: this.fromObject,
          },
        );
    }
    if (warhead.rules.bombDisarm) {
      detonateNormally = false;
      if (
        target?.isTechno() &&
        target.tntChargeTrait?.hasCharge() &&
        !target.isDestroyed
      )
        target.tntChargeTrait.removeCharge();
    }
    if (warhead.rules.mindControl) {
      detonateNormally = false;
      const source = this.fromObject;
      if (
        source &&
        !source.isDestroyed &&
        target?.isTechno() &&
        source.mindControllerTrait?.canControl(target)
      ) {
        // A successful mind-control impact is still an attack event. Campaign
        // triggers such as SOV09 distinguish this zero-damage interaction from
        // actually injuring the protected target.
        warhead.inflictDamage(
          0,
          target,
          { player: this.fromPlayer, weapon, obj: source },
          game,
        );
        source.mindControllerTrait.control(target, game);
      }
    }
    if (warhead.rules.temporal) {
      detonateNormally = false;
      const source = this.fromObject;
      if (
        source &&
        !source.isDestroyed &&
        target?.isTechno() &&
        warhead.canDamage(target, detonationTile, zone) &&
        !target.invulnerableTrait.isActive()
      ) {
        warhead.inflictDamage(
          0,
          target,
          { player: this.fromPlayer, weapon, obj: source },
          game,
        );
        source.temporalTrait!.updateTarget(target, weapon, game);
      }
    }
    if (warhead.rules.isLocomotor) {
      detonateNormally = false;
      const source = this.fromObject;
      if (source && !source.isDestroyed) {
        source.locomotorLiftTrait?.updateTarget(target, Math.trunc(damage), warhead.rules.locomotor, game);
      }
    }
    if (warhead.rules.makesDisguise) {
      detonateNormally = false;
      const source = this.fromObject;
      if (
        source &&
        !source.isDestroyed &&
        (source.isInfantry() || source.isVehicle()) &&
        target?.isUnit() &&
        target.type === source.type
      )
        source.disguiseTrait?.disguiseAs(target, source, game);
    }
    if (warhead.rules.electricAssault) {
      const source = this.fromObject;
      if (
        source?.isUnit() &&
        !source.isDestroyed &&
        target?.isBuilding() &&
        !target.isDestroyed &&
        target.overpoweredTrait &&
        target.owner === this.fromPlayer
      )
        target.overpoweredTrait.chargeFrom(source);
      detonateNormally = false;
    }
    if (detonateNormally) {
      const ordinaryImpact = warhead.detonate(
        game,
        damage,
        detonationTile,
        this.tileElevation,
        this.position.worldPosition,
        zone,
        collision,
        this.target,
        { player: this.fromPlayer, weapon, obj: this.fromObject, firingOccupantId: this.firingOccupantId },
        this.isShrapnel
          ? SpecialWarheadType.Shrapnel
          : SpecialWarheadType.None,
        this.impactAnim,
      );
      if (ordinaryImpact && warhead.rules.maxDebris > 0) spawnWarheadDebris(game, warhead.rules, this.position);
    }
    if (warhead.rules.nukeMaker) {
      const nuke = this.fromObject
        ? (() => {
            const nukeWeapon = Weapon.factory(
              Weapon.NUKE_PAYLOAD_NAME,
              WeaponType.Primary,
              this.fromObject! as unknown as WeaponGameObject,
              game.rules as unknown as WeaponGameRules,
            ) as unknown as ProjectileWeapon;
            return game.createProjectile(
              nukeWeapon.projectileRules.name,
              this.fromObject!,
              nukeWeapon,
              this.target,
              false,
            );
          })()
        : game.createLooseProjectile(
            Weapon.NUKE_PAYLOAD_NAME,
            this.fromPlayer,
            this.target,
          );
      nuke.isNuke = true;
      nuke.impactAnim = "NUKEBALL";
      const nukeTargetTile = this.target.tile;
      nuke.position.moveToTileCoords(
        nukeTargetTile.rx + 0.5,
        nukeTargetTile.ry + 0.5,
      );
      nuke.position.tileElevation = this.position.tileElevation;
      game.spawnObject(nuke, nukeTargetTile);
    }
    if (
      this.rules.shrapnelCount &&
      this.rules.shrapnelWeapon &&
      ((this.target.obj
        ? !this.target.obj.isBuilding()
        : game.map
            .getGroundObjectsOnTile(this.target.tile)
            .some((object) => object.isTerrain() || object.isTechno()) &&
          !weapon.projectileRules.isAntiAir) ||
        this.isShrapnel)
    ) {
      const shrapnelWeapon = game.rules.getWeapon(this.rules.shrapnelWeapon);
      const shrapnelProjectileRules = game.rules.getProjectile(
        shrapnelWeapon.projectile,
      );
      let remainingCount = this.rules.shrapnelCount;
      const rangeHelper = new RangeHelper(game.map.tileOccupation);
      const radialFinder = new RadialTileFinder(
        game.map.tiles,
        game.map.mapBounds,
        detonationTile,
        { width: 1, height: 1 },
        1,
        shrapnelWeapon.range,
        (tile) =>
          rangeHelper.isInTileRange(
            detonationTile,
            tile,
            shrapnelWeapon.minimumRange,
            shrapnelWeapon.range,
          ),
      );
      const targets = new Set<ProjectileUnit>();
      while (Math.floor(remainingCount) > 0) {
        const tile = radialFinder.getNextTile();
        if (!tile) break;
        for (const object of game.map.tileOccupation
          .getObjectsOnTileByLayer(
            tile,
            shrapnelProjectileRules.isAntiAir
              ? LayerType.Air
              : LayerType.Ground,
          )
          .filter(
            (candidate) =>
              game.isValidTarget(candidate) &&
              (candidate.isTerrain() ||
                (candidate.isTechno() &&
                  candidate.owner !== this.fromPlayer &&
                  !game.alliances.areAllied(this.fromPlayer, candidate.owner) &&
                  !(
                    candidate.isInfantry() &&
                    candidate.stance === StanceType.Paradrop
                  ))),
          )) {
          if (!targets.has(object)) {
            targets.add(object);
            remainingCount = Math.max(
              0,
              remainingCount - 1 - (object.isTechno() ? 0.5 : 0),
            );
            if (Math.floor(remainingCount) <= 0) break;
          }
        }
      }
      for (const object of targets)
        this.createShrapnel(
          game,
          game.createTarget(
            object.isTerrain() ? undefined : object,
            object.tile,
          ),
          shrapnelWeapon.name,
        );
      remainingCount = Math.floor(remainingCount);
      const randomFinder = new RandomTileFinder(
        game.map.tiles,
        game.map.mapBounds,
        detonationTile,
        shrapnelWeapon.range,
        game,
        (tile) =>
          rangeHelper.isInTileRange(
            detonationTile,
            tile,
            shrapnelWeapon.minimumRange,
            shrapnelWeapon.range,
          ),
      );
      for (let index = 0; index < remainingCount; index++) {
        const tile = randomFinder.getNextTile();
        if (!tile) break;
        this.createShrapnel(
          game,
          game.createTarget(undefined, tile),
          shrapnelWeapon.name,
        );
      }
    }
    if (
      weapon.rules.limboLaunch &&
      !parasiteInfested &&
      this.fromObject?.isUnit()
    ) {
      const source = this.fromObject;
      const targetObject = this.target.obj!;
      if (
        warhead.rules.parasite &&
        (targetObject.isVehicle() || targetObject.isAircraft()) &&
        targetObject.parasiteableTrait
      )
        targetObject.parasiteableTrait.beingBoarded = false;
      let unlimboTile: ProjectileTile | undefined;
      let onBridge: boolean;
      const isFlying = source.rules.movementZone === MovementZone.Fly;
      if (isFlying) {
        unlimboTile = detonationTile;
        onBridge = false;
      } else {
        const sourceBridge =
          targetObject.isUnit() &&
          targetObject.tile.onBridgeLandType &&
          !targetObject.onBridge
            ? undefined
            : game.map.tileOccupation.getBridgeOnTile(detonationTile);
        const positionHelper = new MovePositionHelper(
          game.map as unknown as MovePositionMap<ProjectileTile>,
        );
        const finder = new RadialTileFinder(
          game.map.tiles,
          game.map.mapBounds,
          detonationTile,
          { width: 1, height: 1 },
          0,
          1,
          (tile) => {
            const bridge = game.map.tileOccupation.getBridgeOnTile(tile);
            return (
              game.map.terrain.getPassableSpeed(
                tile,
                source.rules.speedType,
                source.isInfantry(),
                !!bridge,
              ) > 0 &&
              positionHelper.isEligibleTile(
                tile,
                bridge,
                sourceBridge,
                detonationTile,
              ) &&
              (tile === detonationTile ||
                !game.map.terrain.findObstacles(
                  { tile, onBridge: sourceBridge },
                  source,
                ).length)
            );
          },
        );
        unlimboTile = finder.getNextTile();
        onBridge = !!unlimboTile?.onBridgeLandType;
      }
      if (unlimboTile) {
        if (!isFlying && targetObject.isUnit()) {
          source.onBridge = onBridge!;
          source.position.tileElevation = onBridge
            ? (game.map.tileOccupation.getBridgeOnTile(unlimboTile)
                ?.tileElevation ?? 0)
            : 0;
        }
        game.unlimboObject(source, unlimboTile);
        if (source.isInfantry())
          source.position.subCell = targetObject.position.subCell;
        source.direction = this.direction;
      } else source.owner.removeOwnedObject(source);
    }
  }
  createShrapnel(
    game: ProjectileGame,
    target: ProjectileTarget,
    weaponName: string,
  ): void {
    const shrapnel = game.createLooseProjectile(
      weaponName,
      this.fromPlayer,
      target,
    );
    shrapnel.isShrapnel = true;
    shrapnel.veteranDamageMult = this.veteranDamageMult;
    shrapnel.position.moveToLeptons(this.position.getMapPosition());
    shrapnel.position.tileElevation = this.position.tileElevation;
    game.spawnObject(shrapnel, shrapnel.position.tile);
  }
  computeAimPointVersusMovingTarget(
    target: ProjectileUnit,
    speed: number,
    sourcePosition: ProjectileVector,
    map: ProjectileGame["map"],
  ): ProjectileVector {
    const targetPosition = target.position.worldPosition;
    let aimPoint = targetPosition.clone();
    let interceptSpeed = speed;
    const targetSpeed = target.moveTrait.velocity.length();
    if (interceptSpeed < 3 * targetSpeed) return targetPosition.clone();
    let interceptPoint = TargetUtil.computeInterceptPoint(
      sourcePosition,
      interceptSpeed,
      targetPosition,
      target.moveTrait.velocity,
    );
    if (interceptPoint.length()) {
      const interceptVector = interceptPoint.clone().sub(targetPosition);
      interceptSpeed = interceptVector.length();
      const interceptTicks = targetSpeed
        ? Math.ceil(interceptSpeed / targetSpeed)
        : 0;
      interceptPoint = targetPosition
        .clone()
        .add(interceptVector.setLength(interceptTicks * targetSpeed));
      if (map.isWithinHardBounds(interceptPoint)) {
        if (target.zone !== ZoneType.Air) {
          interceptPoint.multiplyScalar(1 / Coords.LEPTONS_PER_TILE);
          const position = target.position.clone();
          position.moveToTileCoords(interceptPoint.x, interceptPoint.z);
          aimPoint = position.worldPosition;
        } else aimPoint = interceptPoint;
      } else aimPoint = targetPosition;
    }
    return aimPoint.clone();
  }
}
export { l as Projectile };
