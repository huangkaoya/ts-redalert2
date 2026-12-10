import { Coords } from '../../Coords';
import { Vector2 } from '../../math/Vector2';
import { Vector3 } from '../../math/Vector3';
import { CombatImpactLightEvent } from '../../event/CombatImpactLightEvent';
import { ObjectLandEvent } from '../../event/ObjectLandEvent';
import { ObjectLiftOffEvent } from '../../event/ObjectLiftOffEvent';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import { LandType } from '../../type/LandType';
import { LocomotorType } from '../../type/LocomotorType';
import { SpeedType } from '../../type/SpeedType';
import { Warhead, type WarheadAttackerInfo, type WarheadGame, type WarheadTarget } from '../../Warhead';
import type { WarheadRules } from '../../rules/WarheadRules';
import { AttackTask } from '../task/AttackTask';
import { ExitFactoryTask } from '../task/move/ExitFactoryTask';
import { CollisionType } from '../unit/CollisionType';
import { DeathType } from '../common/DeathType';
import { ZoneType } from '../unit/ZoneType';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';

type LiftTile = WarheadTarget['tile'];
type LiftBridge = { tileElevation: number; isDestroyed?: boolean };
type GroundObject = WarheadTarget & { factoryTrait?: { deliveringUnit?: object } };

export interface LiftObject extends WarheadTarget {
  rules: WarheadTarget['rules'] & {
    size: number;
    strength: number;
    jumpjetHeight: number;
    jumpjetClimb: number;
    jumpjetAccel: number;
    jumpjetSpeed: number;
    jumpjetCrash: number;
    speedType: SpeedType;
    locomotor: LocomotorType;
    organic: boolean;
    crashable: boolean;
    resourceGatherer: boolean;
  };
  position: WarheadTarget['position'] & {
    worldPosition: ThreeVector3Like;
    tileElevation: number;
    getMapPosition(): Vector2;
    moveByLeptons3(offset: ThreeVector3Like): void;
  };
  moveTrait: WarheadTarget['moveTrait'] & {
    resetForLocomotorOverride(): void;
    handleTileChange(previous: LiftTile, bridge: LiftBridge | undefined, teleport: boolean, game: LiftGame): void;
    handleElevationChange(previousElevation: number, game: LiftGame): void;
  };
  dockableTrait?: NonNullable<WarheadTarget['dockableTrait']> & { undock(unit: LiftObject): void };
  unitOrderTrait: WarheadTarget['unitOrderTrait'] & {
    getCurrentTask(): { isCancelling(): boolean; target?: { obj?: LiftObject } } | undefined;
    resetForLocomotorOverride(): void;
  };
  attackTrait?: NonNullable<WarheadTarget['attackTrait']> & {
    currentTarget?: { obj?: LiftObject };
    isDisabled(): boolean;
    getOpportunityFireTask(): { isCancelling(): boolean; target?: { obj?: LiftObject } } | undefined;
    setLocomotorDisabled(disabled: boolean, object: LiftObject): void;
  };
  airSpawnTrait?: { destroySpawns(host: LiftObject, game: LiftGame): void };
  parasiteableTrait?: {
    getParasite(): { rules: { naval?: boolean } } | undefined;
    evictOrDestroyParasite(host: LiftObject, game: LiftGame): void;
  };
  harvesterTrait?: {
    interruptForLocomotorOverride(): void;
    queueHarvestAfterLocomotorRestore(): void;
  };
  slaveMinerTrait?: { beginScanHunt(): void };
  isFiring?: boolean;
  locomotorLiftTrait: LocomotorLiftTrait;
}

type LiftGame = Omit<WarheadGame, 'destroyObject' | 'map' | 'rules'> & {
  currentTick: number;
  isValidTarget(target: LiftObject): boolean;
  getUnitSelection(): { removeFromSelection(units: Iterable<LiftObject>): void };
  scenarioTeamRuntime?: { releaseUnitForLocomotorOverride(unit: LiftObject): void };
  destroyObject(target: WarheadTarget, attacker: WarheadAttackerInfo | undefined, silent?: boolean, incidental?: boolean): void;
  map: Omit<WarheadGame['map'], 'tileOccupation'> & {
    getTileZone(tile: LiftTile, ignoreBridge?: boolean): ZoneType;
    getGroundObjectsOnTile(tile: LiftTile): GroundObject[];
    tileOccupation: Omit<WarheadGame['map']['tileOccupation'], 'getBridgeOnTile'> & {
      getBridgeOnTile(tile: LiftTile): LiftBridge | undefined;
    };
    terrain: {
      getPassableSpeed(tile: LiftTile, speedType: SpeedType, infantry: boolean, bridge: boolean): number;
      findObstacles(node: { tile: LiftTile; onBridge: LiftBridge | undefined }, object: LiftObject): unknown[];
    };
  };
  rules: WarheadGame['rules'] & {
    getWarhead(name: string): InstanceType<typeof WarheadRules>;
    combatDamage: {
      crushWarhead?: string;
      currentStrengthDamage: boolean;
      fallingDamageMultiplier: number;
    };
  };
};

type Drop = { attacker: WarheadAttackerInfo; speed: number; releasedAt: number };

function groundHeight(object: LiftObject): number {
  return object.position.worldPosition.y - Coords.tileHeightToWorld(object.position.tileElevation);
}

function groundOccupants(object: LiftObject, game: LiftGame, bridge: boolean): GroundObject[] {
  return game.map.getGroundObjectsOnTile(object.tile).filter(candidate =>
    candidate !== object && candidate.isSpawned && !candidate.isDestroyed &&
    (!candidate.isUnit() || (candidate.tile === object.tile && !!candidate.onBridge === bridge)) &&
    (candidate.isTechno() || candidate.isTerrain())).reverse();
}

/** The warhead owns a pair of objects until release. The victim then owns the
 * fall, independently of the firer, until its original movement can resume. */
export class LocomotorLiftTrait {
  private currentTarget?: LiftObject;
  private liftSource?: LiftObject;
  private drop?: Drop;
  private pullDestination?: Vector2;
  private pullSpeed = 0;

  constructor(private readonly gameObject: LiftObject) {}

  isLifted(): boolean {
    return !!(this.liftSource || this.drop);
  }

  getTarget(): LiftObject | undefined {
    return this.currentTarget;
  }

  /** IsLocomotor detonation uses a strict strength versus Size comparison. */
  static shotExceedsSize(strength: number, size: number): boolean {
    return strength > size;
  }

  updateTarget(target: LiftObject | undefined, strength: number, locomotor: LocomotorType | undefined, game: LiftGame): void {
    const source = this.gameObject;
    if (target === this.currentTarget || this.isLifted()) return;
    this.releaseCurrentTarget(game);
    if (!target || target === source || !target.isSpawned || target.isDestroyed || target.isCrashing ||
        !(target.isVehicle() || target.isAircraft()) || target.zone === ZoneType.Air ||
        target.rules.organic || target.locomotorLiftTrait.isLifted() ||
        target.invulnerableTrait.isActive() || target.warpedOutTrait.isInvulnerable() ||
        target.unitOrderTrait.getCurrentTask() instanceof ExitFactoryTask ||
        !LocomotorLiftTrait.shotExceedsSize(strength, target.rules.size) ||
        locomotor !== LocomotorType.Jumpjet) return;

    if (target.isVehicle() && game.map.getGroundObjectsOnTile(target.tile)
      .some(building => building.factoryTrait?.deliveringUnit === target)) return;

    target.locomotorLiftTrait.releaseCurrentTarget(game);
    target.locomotorLiftTrait.liftSource = source;
    this.currentTarget = target;
    this.beginLift(target, game);
    this.pullDestination = this.findPullDestination(source, game);
    this.pullSpeed = 0;
  }

  private beginLift(target: LiftObject, game: LiftGame): void {
    game.getUnitSelection().removeFromSelection([target]);
    game.scenarioTeamRuntime?.releaseUnitForLocomotorOverride(target);
    target.airSpawnTrait?.destroySpawns(target, game);
    if (target.parasiteableTrait?.getParasite()?.rules.naval) {
      target.parasiteableTrait.evictOrDestroyParasite(target, game);
    }
    target.dockableTrait?.undock(target);
    target.unitOrderTrait.resetForLocomotorOverride();
    target.harvesterTrait?.interruptForLocomotorOverride();
    target.moveTrait.resetForLocomotorOverride();
    target.attackTrait?.setLocomotorDisabled(true, target);
    target.isFiring = false;
    target.onBridge = false;
    target.zone = ZoneType.Air;
    game.events.dispatch(new ObjectLiftOffEvent(target));
  }

  releaseCurrentTarget(game: LiftGame): void {
    const target = this.currentTarget;
    if (!target) return;
    this.currentTarget = undefined;
    this.pullDestination = undefined;
    this.pullSpeed = 0;
    if (!target.isSpawned || target.isDestroyed || target.isDisposed) return;
    const source = this.gameObject;
    target.locomotorLiftTrait.beginDrop({ obj: source, player: source.owner }, game);
  }

  private beginDrop(attacker: WarheadAttackerInfo, game: LiftGame): void {
    this.liftSource = undefined;
    this.drop = {
      attacker,
      speed: Math.max(0, this.gameObject.rules.jumpjetCrash),
      releasedAt: game.currentTick,
    };
  }

  private findPullDestination(source: LiftObject, game: LiftGame): Vector2 | undefined {
    // Jumpjet Move_To searches passable Hover cells around the firer's cell.
    // Ground occupancy, rather than the victim's eventual landing speed, is
    // used here, so a naval target can actually be pulled over land.
    const finder = new RadialTileFinder(game.map.tiles, game.map.mapBounds, source.tile,
      { width: 1, height: 1 }, 1, 15, tile =>
        game.map.terrain.getPassableSpeed(tile, SpeedType.Hover, false, false) > 0 &&
        !game.map.getGroundObjectsOnTile(tile).some(candidate =>
          candidate.isSpawned && !candidate.isDestroyed &&
          (candidate.isBuilding() || candidate.isTerrain() ||
            (candidate.isUnit() && candidate.tile === tile && !candidate.onBridge))));
    const tile = finder.getNextTile();
    if (!tile) return undefined;
    return new Vector2((tile.rx + 0.5) * Coords.LEPTONS_PER_TILE, (tile.ry + 0.5) * Coords.LEPTONS_PER_TILE);
  }

  [NotifyTick.onTick](object: LiftObject, game: LiftGame): void {
    if (this.drop) {
      if (object.isCrashing) {
        this.drop = undefined;
      } else if (game.currentTick !== this.drop.releasedAt) {
        this.tickDrop(object, this.drop, game);
      }
      return;
    }
    if (this.liftSource) {
      const source = this.liftSource;
      if (source.locomotorLiftTrait.currentTarget !== object || !source.isSpawned || source.isDestroyed) {
        this.beginDrop({ obj: source.isDisposed ? undefined : source, player: source.owner }, game);
      }
      return;
    }
    const target = this.currentTarget;
    if (!target) return;

    const order = object.unitOrderTrait.getCurrentTask();
    const opportunity = object.attackTrait?.getOpportunityFireTask();
    const isAttacking = [order, opportunity].some(task =>
      task instanceof AttackTask && !task.isCancelling() && task.target.obj === target);
    if (!game.isValidTarget(target) || object.attackTrait?.isDisabled() ||
        (!isAttacking && object.attackTrait?.currentTarget?.obj !== target)) {
      this.releaseCurrentTarget(game);
      return;
    }

    const destination = this.pullDestination;
    if (!destination || this.pull(target, destination, game)) {
      if (order instanceof AttackTask && order.target.obj === target) order.cancel();
      if (opportunity instanceof AttackTask && opportunity.target.obj === target) opportunity.cancel();
      this.releaseCurrentTarget(game);
    }
  }

  private pull(target: LiftObject, destination: Vector2, game: LiftGame): boolean {
    const current = target.position.worldPosition;
    const floor = groundHeight(target);
    const settings = target.rules;
    const altitude = current.y - floor;
    const heightStep = Math.max(-settings.jumpjetClimb, Math.min(settings.jumpjetClimb, settings.jumpjetHeight - altitude));
    if (altitude < settings.jumpjetHeight && this.pullSpeed === 0) {
      this.move(target, new Vector3(0, heightStep, 0), game);
      if (altitude + heightStep < settings.jumpjetHeight) return false;
      this.pullSpeed = Math.min(settings.jumpjetSpeed, settings.jumpjetAccel);
      return false;
    }

    const position = target.position.getMapPosition();
    const path = destination.clone().sub(new Vector2(position.x, position.y));
    const remaining = path.length();
    this.pullSpeed = Math.min(settings.jumpjetSpeed, this.pullSpeed + settings.jumpjetAccel);
    const step = path.setLength(Math.min(remaining, this.pullSpeed));
    const next = game.map.tiles.getByMapCoords(
      Math.floor((current.x + step.x) / Coords.LEPTONS_PER_TILE),
      Math.floor((current.z + step.y) / Coords.LEPTONS_PER_TILE),
    );
    if (!next) return true;
    const climbFloor = Math.max(floor, Coords.tileHeightToWorld(next.z)) + settings.jumpjetHeight;
    const rise = climbFloor - current.y;
    if (rise > settings.jumpjetClimb) {
      this.move(target, new Vector3(0, settings.jumpjetClimb, 0), game);
      return false;
    }
    this.move(target, new Vector3(step.x, Math.max(-settings.jumpjetClimb, rise), step.y), game);
    return remaining <= this.pullSpeed;
  }

  private move(target: LiftObject, offset: ThreeVector3Like, game: LiftGame): void {
    const previousTile = target.tile;
    const previousElevation = target.tileElevation;
    target.position.moveByLeptons3(offset);
    if (target.tile !== previousTile) target.moveTrait.handleTileChange(previousTile, undefined, false, game);
    if (!target.isDestroyed) target.moveTrait.handleElevationChange(previousElevation, game);
  }

  private tickDrop(target: LiftObject, drop: Drop, game: LiftGame): void {
    const floor = groundHeight(target);
    const currentHeight = target.position.worldPosition.y;
    const deck = game.map.tileOccupation.getBridgeOnTile(target.tile);
    const bridge = deck && !deck.isDestroyed && deck.tileElevation > 0 &&
      currentHeight >= floor + Coords.tileHeightToWorld(deck.tileElevation) ? deck : undefined;
    const landingHeight = floor + Coords.tileHeightToWorld(bridge?.tileElevation ?? 0);
    const attacker = drop.attacker.obj?.isDestroyed ? { player: drop.attacker.player } : drop.attacker;
    const descent = Math.trunc(drop.speed);
    drop.speed++;
    if (currentHeight - descent > landingHeight) {
      this.move(target, new Vector3(0, -descent, 0), game);
      return;
    }

    const occupants = groundOccupants(target, game, !!bridge);
    const impact = occupants[0];
    const hardImpact = impact?.isBuilding() || impact?.isVehicle();
    if (impact?.isInfantry()) {
      // Stock State5 crushes the infantry list regardless of allegiance.
      for (const candidate of occupants) {
        if (!candidate.isTechno()) break;
        if (candidate.isDestroyed) continue;
        candidate.deathType = DeathType.Crush;
        game.destroyObject(candidate, attacker);
      }
    } else if (impact && !hardImpact && game.rules.combatDamage.crushWarhead) {
      const warhead = new Warhead(game.rules.getWarhead(game.rules.combatDamage.crushWarhead));
      warhead.inflictDamage(impact.healthTrait.getHitPoints(), impact, attacker, game);
    }

    const tile = target.tile;
    const zone = game.map.getTileZone(tile, !bridge);
    const terrain = game.map.terrain;
    const entrySpeed = target.isAircraft() || target.rules.locomotor === LocomotorType.Jumpjet ? SpeedType.Wheel : target.rules.speedType;
    const canLand = !hardImpact &&
      terrain.getPassableSpeed(tile, entrySpeed, false, !!bridge) > 0 &&
      !terrain.findObstacles({ tile, onBridge: bridge }, target).length;

    // Publish the actual ramp-relative pose on the same tile used by
    // locomotion, ground occupancy and rendering.
    const previousElevation = target.tileElevation;
    target.position.tileElevation = bridge?.tileElevation ?? 0;
    target.zone = zone;
    target.onBridge = !!bridge;
    target.moveTrait.handleElevationChange(previousElevation, game);
    this.drop = undefined;
    if (canLand) {
      target.attackTrait?.setLocomotorDisabled(false, target);
      // Jumpjet::End_Piggyback (YR 1.001 0x54DA92): restore the ground
      // locomotor and queue Harvest for a computer-owned ResourceGatherer.
      if (target.owner.isAi && target.owner.isCombatant() && target.rules.resourceGatherer) {
        target.harvesterTrait?.queueHarvestAfterLocomotorRestore();
        target.slaveMinerTrait?.beginScanHunt();
      }
      game.events.dispatch(new ObjectLandEvent(target));
    } else if (!hardImpact && !bridge && tile.landType === LandType.Water) {
      target.deathType = DeathType.Sink;
      game.destroyObject(target, attacker);
    } else {
      this.crash(target, attacker, game);
    }
  }

  private crash(target: LiftObject, attacker: WarheadAttackerInfo, game: LiftGame): void {
    if (!target.rules.crashable || target.isAircraft()) {
      const { crushWarhead, c4Warhead, currentStrengthDamage, fallingDamageMultiplier } = game.rules.combatDamage;
      const base = currentStrengthDamage ? target.healthTrait.getHitPoints() : target.rules.strength;
      const damage = Math.max(0, Math.trunc(base * fallingDamageMultiplier));
      const impact = new Vector3().copy(target.position.worldPosition);
      const collision = target.onBridge ? CollisionType.OnBridge : undefined;
      const warheads = [target.isAircraft() ? c4Warhead : crushWarhead, c4Warhead];
      for (const name of warheads) {
        if (!name) continue;
        const warhead = new Warhead(game.rules.getWarhead(name));
        const credit = attacker.obj?.isDestroyed ? { player: attacker.player } : attacker;
        const detonation = warhead.detonate(game, damage, target.tile, target.tileElevation,
          impact, target.zone, collision, { areaDamage: true }, credit);
        if (detonation && !warhead.rules.bright) {
          CombatImpactLightEvent.emit(game.events, { bright: true, combatLightSize: warhead.rules.combatLightSize }, impact, damage);
        }
      }
    }
    if (target.isSpawned && !target.isDestroyed) game.destroyObject(target, attacker, !target.rules.crashable || target.isAircraft());
  }

  [NotifyDestroy.onDestroy](_object: LiftObject, game: LiftGame): void {
    this.detach(game);
  }

  [NotifyUnspawn.onUnspawn](_object: LiftObject, game: LiftGame): void {
    this.detach(game);
  }

  private detach(game: LiftGame): void {
    this.releaseCurrentTarget(game);
    const holder = this.liftSource?.locomotorLiftTrait;
    if (holder?.currentTarget === this.gameObject) holder.currentTarget = undefined;
    this.liftSource = undefined;
    this.drop = undefined;
    this.gameObject.attackTrait?.setLocomotorDisabled(false, this.gameObject);
  }

  dispose(): void {
    this.currentTarget = undefined;
    this.liftSource = undefined;
    this.drop = undefined;
  }
}
