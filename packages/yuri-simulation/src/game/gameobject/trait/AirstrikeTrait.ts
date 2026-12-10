import { ObjectType } from '../../../engine/type/ObjectType';
import { Coords } from '../../Coords';
import { Vector2 } from '../../math/Vector2';
import { canDesignateAirstrike } from '../airstrike';
import type { AttackGame, AttackObject, AttackTarget, AttackTile, AttackWeapon } from '../task/AttackTaskTypes';
import { MoveTask } from '../task/move/MoveTask';
import { Task } from '../task/system/Task';
import { FacingUtil } from '../unit/FacingUtil';
import { RangeHelper } from '../unit/RangeHelper';
import { VeteranLevel } from '../unit/VeteranLevel';
import { ZoneType } from '../unit/ZoneType';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';

interface AirstrikeSettings {
  airstrikeTeam: number;
  airstrikeTeamType: string;
  airstrikeRechargeTime: number;
  eliteAirstrikeTeam: number;
  eliteAirstrikeTeamType: string;
  eliteAirstrikeRechargeTime: number;
}

type AirstrikeTile = AttackTile & { dx: number; dy: number };

export type AirstrikeDesignator = AttackObject & {
  isDestroyed: boolean;
  owner: AttackObject['owner'] & { startLocation?: number };
  rules: AttackObject['rules'] & AirstrikeSettings;
  tile: AirstrikeTile;
  veteranLevel: VeteranLevel;
};

export type AirstrikeTarget = AttackObject & {
  airstrikeDesignator?: AirstrikeDesignator;
  airstrikeDesignators?: Set<AirstrikeDesignator>;
  centerTile: AirstrikeTile;
  isDestroyed: boolean;
  rules: AttackObject['rules'] & { canC4: boolean; resourceDestination: boolean; resourceGatherer: boolean };
};

interface AirstrikeAircraftRules { flightLevel?: number }

type AirstrikePlane = AttackObject & {
  ammoTrait?: { ammo: number };
  isCrashing: boolean;
  traits: { add(trait: { [NotifyUnspawn.onUnspawn](_plane: AirstrikePlane, game: AirstrikeGame): void }): void };
  rules: AttackObject['rules'] & AirstrikeAircraftRules;
  primaryWeapon?: AttackWeapon & {
    projectileRules: AttackWeapon['projectileRules'] & { inviso?: boolean };
    releaseAircraftPayload(target: AttackTarget, game: AttackGame): void;
  };
  position: AttackObject['position'] & { tileElevation: number };
};

export interface AirstrikeGame extends AttackGame {
  map: AttackGame['map'] & {
    mapBounds: AttackGame['map']['mapBounds'] & { mapBuildableSize: { x: number; y: number; width: number; height: number } };
    startingLocations: readonly { x: number; y: number }[];
    isWithinHardBounds(point: { x: number; y: number }): boolean;
    tiles: {
      getAll(): AirstrikeTile[];
      getByMapCoords(rx: number, ry: number): AirstrikeTile | undefined;
    } & AttackGame['map']['tiles'];
  };
  rules: AttackGame['rules'] & {
    general: AttackGame['rules']['general'] & { flightLevel: number };
    getObject(name: string, type: ObjectType.Aircraft): AirstrikeAircraftRules;
    hasObject(name: string, type: ObjectType.Aircraft): boolean;
  };
  createUnitForPlayer(rules: AirstrikeAircraftRules, owner: AirstrikeDesignator['owner']): AirstrikePlane;
  spawnObject(object: AirstrikePlane, tile: AirstrikeTile): void;
  unspawnObject(object: AirstrikePlane): void;
  generateRandomInt(min: number, max: number): number;
  world: {
    getAllObjects(): readonly { isAircraft(): boolean; unitOrderTrait?: { getCurrentTask(): unknown } }[];
  };
}

class AirstrikeFlightTask extends Task<AirstrikePlane> {
  private movement?: MoveTask;
  private destination?: AttackTile;
  private approach?: AttackTile;
  private readonly rangeHelper: RangeHelper;

  constructor(private readonly game: AirstrikeGame, private target: AirstrikeTarget | undefined, private readonly exit: AirstrikeTile) {
    super();
    this.rangeHelper = new RangeHelper(game.map.tileOccupation);
  }

  retarget(target: AirstrikeTarget | undefined): void {
    if (this.target !== target) this.approach = undefined;
    this.target = target;
  }

  onTick(plane: AirstrikePlane): boolean {
    if (plane.isCrashing) return true;
    const target = this.target;
    const designate = target && !target.isDestroyed && this.game.isValidTarget(target) && plane.ammo !== 0;
    const weapon = plane.primaryWeapon;
    if (designate && weapon) this.approach ??= this.findApproach(plane, target.centerTile, weapon);
    else this.approach = undefined;
    const destination = designate ? this.approach ?? target.centerTile : this.exit;
    if (destination !== this.destination) {
      if (this.movement && this.children.includes(this.movement)) this.movement.updateTarget(destination, false);
      else {
        this.movement = new MoveTask(this.game, destination, false, { allowOutOfBoundsTarget: true }).setBlocking(false);
        this.children.push(this.movement);
      }
      this.destination = destination;
    }

    if (designate && weapon && this.rangeHelper.isInWeaponRange(plane, target.centerTile, weapon, this.game.rules)) {
      if (!weapon.getCooldownTicks()) weapon.releaseAircraftPayload(this.game.createTarget(undefined, target.centerTile), this.game);
      return false;
    }
    if (designate || this.children.length) return false;
    this.game.unspawnObject(plane);
    return true;
  }

  private findApproach(plane: AirstrikePlane, target: AttackTile, weapon: NonNullable<AirstrikePlane['primaryWeapon']>): AttackTile {
    // AircraftClass::FindFireLocation (0x4197C0) selects a free approach within weapon range.
    if (weapon.projectileRules.iniRot <= 1 && !weapon.projectileRules.inviso) return target;

    const { map, world } = this.game;
    const claimed = new Set<AttackTile>();
    for (const object of world.getAllObjects()) {
      if (!object.isAircraft() || object === plane) continue;
      const task = object.unitOrderTrait?.getCurrentTask();
      if (task instanceof AirstrikeFlightTask && task.approach) claimed.add(task.approach);
      if (task instanceof MoveTask) claimed.add((task as MoveTask).targetTile);
    }

    const cellSize = Coords.LEPTONS_PER_TILE;
    const origin = plane.position.getMapPosition();
    for (let radius = weapon.range - 1; radius > 1; radius--) {
      let nearest: AttackTile | undefined;
      let previousNearest: AttackTile | undefined;
      let nearestDistance = Number.POSITIVE_INFINITY;
      const checked = new Set<AttackTile>();
      for (let direction = 0; direction < 16; direction++) {
        const offset = FacingUtil.toMapCoords(direction * 22.5).multiplyScalar(radius);
        const x = target.rx + 0.5 + offset.x;
        const y = target.ry + 0.5 + offset.y;
        const tile = map.tiles.getByMapCoords(Math.floor(x), Math.floor(y));
        if (!tile || checked.has(tile)) continue;
        checked.add(tile);
        if (claimed.has(tile) || !map.isWithinBounds(tile) || map.getObjectsOnTile(tile).some(object => object.isUnit())) continue;
        const distance = Math.hypot(x * cellSize - origin.x, y * cellSize - origin.y);
        if (distance >= nearestDistance) continue;
        nearestDistance = distance;
        previousNearest = nearest;
        nearest = tile;
      }
      if (nearest) return this.game.generateRandomInt(0, 99) < 50 ? nearest : previousNearest ?? nearest;
    }
    return target;
  }
}

interface SortieMember { plane: AirstrikePlane; flight: AirstrikeFlightTask }

export class AirstrikeTrait {
  private target?: AirstrikeTarget;
  private designator?: AirstrikeDesignator;
  private designationTick?: number;
  private readonly aircraft: SortieMember[] = [];
  private returnedAt?: number;

  getTarget(): AirstrikeTarget | undefined { return this.target; }
  getDesignationTick(): number | undefined { return this.designationTick; }

  designate(source: AirstrikeDesignator, target: AirstrikeTarget, game: AirstrikeGame): void {
    if (!source.isSpawned || source.isDestroyed || !canDesignateAirstrike(target) || target.isDestroyed || !game.isValidTarget(target)) return;
    this.designator = source;
    const elite = source.veteranLevel === VeteranLevel.Elite;
    const recharge = elite ? source.rules.eliteAirstrikeRechargeTime : source.rules.airstrikeRechargeTime;
    if (this.target === target && (this.aircraft.length || game.currentTick < (this.returnedAt ?? game.currentTick) + recharge)) return;

    if (this.aircraft.length) {
      const firstAmmo = this.aircraft[0].plane.ammo;
      // Reset41DA20 drops the whole sortie when only part of it has fired.
      if (this.aircraft.some(({ plane }) => plane.ammo !== firstAmmo)) {
        this.clear();
        return;
      }
      this.mark(source, target, game.currentTick);
      for (const { plane, flight } of this.aircraft) if (plane.ammo !== 0) flight.retarget(target);
      return;
    }

    const type = elite ? source.rules.eliteAirstrikeTeamType : source.rules.airstrikeTeamType;
    const count = elite ? source.rules.eliteAirstrikeTeam : source.rules.airstrikeTeam;
    if (!type || count <= 0 || !game.rules.hasObject(type, ObjectType.Aircraft)) return;
    const edge = this.findHouseEdge(source, game);
    if (!edge) return;
    const rules = game.rules.getObject(type, ObjectType.Aircraft);
    for (let index = 0; index < count; index++) {
      const plane = game.createUnitForPlayer(rules, source.owner);
      const flight = new AirstrikeFlightTask(game, target, edge);
      plane.traits.add({
        [NotifyUnspawn.onUnspawn]: (departed, runtime) => this.removePlane(departed, runtime.currentTick),
      });
      plane.direction = FacingUtil.fromMapCoords(new Vector2(target.centerTile.rx - edge.rx, target.centerTile.ry - edge.ry));
      plane.zone = ZoneType.Air;
      game.spawnObject(plane, edge);
      plane.position.tileElevation = Coords.worldToTileHeight(rules.flightLevel ?? game.rules.general.flightLevel);
      plane.unitOrderTrait.addTask(flight);
      this.aircraft.push({ plane, flight });
    }
    this.mark(source, target, game.currentTick);
  }

  onTargetChanged(target: AttackObject | undefined): void {
    if (this.target !== target) this.clear();
  }

  [NotifyTick.onTick](_source: AirstrikeDesignator, game: AirstrikeGame): void {
    if (this.target && (this.target.isDestroyed || !game.isValidTarget(this.target))) this.clear();
  }

  [NotifyUnspawn.onUnspawn](): void { this.clear(); }
  [NotifyOwnerChange.onChange](): void { this.clear(); }
  dispose(): void { this.unmark(); }

  private mark(source: AirstrikeDesignator, target: AirstrikeTarget, tick: number): void {
    this.unmark();
    this.target = target;
    this.designationTick = tick;
    (target.airstrikeDesignators ??= new Set()).add(source);
    target.airstrikeDesignator = source;
  }

  private unmark(): void {
    const target = this.target;
    if (target && this.designator) {
      target.airstrikeDesignators?.delete(this.designator);
      if (target.airstrikeDesignator === this.designator) target.airstrikeDesignator = [...(target.airstrikeDesignators ?? [])].pop();
    }
    this.target = undefined;
    this.designationTick = undefined;
  }

  private clear(): void {
    this.unmark();
    const someSpent = this.aircraft.some(({ plane }) => plane.ammo === 0);
    for (const { plane, flight } of this.aircraft) {
      if (someSpent && plane.ammoTrait) plane.ammoTrait.ammo = 0;
      flight.retarget(undefined);
    }
  }

  private removePlane(plane: AirstrikePlane, tick: number): void {
    const index = this.aircraft.findIndex((member) => member.plane === plane);
    if (index < 0) return;
    this.aircraft.splice(index, 1);
    if (!this.aircraft.length) this.returnedAt = tick;
  }

  private findHouseEdge(source: AirstrikeDesignator, game: AirstrikeGame): AirstrikeTile | undefined {
    const { tiles, mapBounds, startingLocations } = game.map;
    const start = startingLocations[source.owner.startLocation ?? -1];
    const home = (start && tiles.getAll().find((tile) => tile.rx === start.x && tile.ry === start.y)) ?? source.tile;
    const { x, y, width, height } = mapBounds.mapBuildableSize;
    const boundaries = [y, x + width, y + height, x];
    const fromHome = [home.dy, home.dx, home.dy, home.dx];
    const distances = boundaries.map((edge, index) => Math.abs(edge - fromHome[index]));
    const heading = distances.indexOf(Math.min(...distances));
    const horizontal = heading % 2 === 0;
    const outside = heading === 0 || heading === 3 ? -1 : 1;
    const coordinate = boundaries[heading] + outside * 2;
    let closest = Number.POSITIVE_INFINITY;
    const candidates: AirstrikeTile[] = [];
    for (const tile of tiles.getAll()) {
      const along = horizontal ? tile.dx : tile.dy;
      if (along < (horizontal ? x : y) || along > (horizontal ? x + width : y + height)) continue;
      const distance = Math.abs((horizontal ? tile.dy : tile.dx) - coordinate);
      if (distance > closest || game.map.isWithinBounds(tile)) continue;
      const point = Coords.tileToWorld(tile.rx + 0.5, tile.ry + 0.5);
      if (!game.map.isWithinHardBounds(point)) continue;
      if (distance < closest) {
        closest = distance;
        candidates.length = 0;
      }
      candidates.push(tile);
    }
    return candidates.length ? candidates[game.generateRandomInt(0, candidates.length - 1)] : undefined;
  }
}
