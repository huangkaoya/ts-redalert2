import { fnv32a } from '../../util/math';
import type { Alliance } from '../Alliances';
import { AllianceEventType, type AllianceChangeEventPayload } from '../event/AllianceChangeEvent';
import { EventType } from '../event/EventType';
import type { Game } from '../Game';
import type { GameBuildingObject, GameObject, GamePlayer, GameTechnoObject } from '../GameContracts';
import { NotifyDestroy } from '../trait/interface/NotifyDestroy';
import { NotifyOwnerChange } from '../trait/interface/NotifyOwnerChange';
import { NotifySpawn } from '../trait/interface/NotifySpawn';
import { NotifyTick } from '../trait/interface/NotifyTick';
import { NotifyTileChange } from '../trait/interface/NotifyTileChange';
import { NotifyUnspawn } from '../trait/interface/NotifyUnspawn';
import { Coords } from '../Coords';
import { getZoneType, ZoneType } from '../gameobject/unit/ZoneType';
import { LocomotorType } from '../type/LocomotorType';
import { NativeAirTracker } from './NativeAirTracker';
import { NativeHouseSpatialThreat } from './NativeHouseSpatialThreat';
import { nextNativeHouseStrategyTick } from './NativeHouseStrategyClock';
import { nativeDifficultyValue } from './NativeSkirmishBasePlan';
import { projectNativeHouseBuildings, type NativeBaseProjection, type NativeHouseCell } from './NativeHouseGeometry';

export type { NativeHouseCell } from './NativeHouseGeometry';

interface HouseThreat {
  anger: Map<GamePlayer, number>;
  enemy?: GamePlayer;
  lastStrategyTick: number;
  nextStrategyTick: number;
}

type DistributedScanner = GameObject & { attackTrait?: { expireNativeDistributedTarget?(target: object): void } };

/** The per-House rival selected by stock HouseClass::AI_Building_Strategy. */
export class NativeSkirmishThreat {
  private readonly states = new Map<GamePlayer, HouseThreat>();
  private readonly alternateCenters = new Map<GamePlayer, NativeHouseCell>();
  private readonly baseProjections = new WeakMap<GamePlayer, NativeBaseProjection>();
  private readonly hateDelays: number[];
  private readonly prefersNearest: boolean;
  private readonly unsubscribe: Array<() => void>;
  private readonly air: NativeAirTracker<GameObject>;
  private readonly distributedScanners = new Set<DistributedScanner>();
  private readonly lostBuildings = new Map<GamePlayer, GameBuildingObject>();
  readonly spatial: NativeHouseSpatialThreat;

  constructor(private readonly game: InstanceType<typeof Game>) {
    const general = game.rules.ini.getSection('General');
    this.hateDelays = general?.getNumberArray('AIHateDelays') ?? [];
    this.prefersNearest = general?.getBool('AINearestEnemy') ?? false;
    this.spatial = new NativeHouseSpatialThreat(game);
    this.air = new NativeAirTracker(game.map.mapFile.fullSize);
    const allianceChange = game.events.subscribe(EventType.AllianceChange, (data) => {
      const { alliance, changeType, from } = data as AllianceChangeEventPayload<Alliance<GamePlayer>, GamePlayer>;
      const { first, second } = alliance.players;
      if (changeType === AllianceEventType.Formed) {
        if (game.alliances.areAllied(first, second)) {
          this.clearAnger(first, second);
          this.spatial.rebuild(first);
        }
        if (game.alliances.areAllied(second, first)) {
          this.clearAnger(second, first);
          this.spatial.rebuild(second);
        }
      } else if (changeType === AllianceEventType.Broken) {
        // MakeEnemy updates the initiator before removing the edge. The other
        // House rescans when its reciprocal edge is removed (0x004FA067).
        const other = first === from ? second : first;
        const state = this.states.get(other);
        this.spatial.rebuild(from);
        if (!game.alliances.areAllied(other, from)) {
          if (state) this.rescan(other, state);
          this.spatial.rebuild(other);
        }
      }
    });
    this.unsubscribe = [
      allianceChange,
      game.events.subscribe(EventType.BuildingEvacuate, (event) => this.spatial.refresh((event as { target: object }).target)),
      game.events.subscribe(EventType.ObjectLiftOff, (event) => this.updateAirTracker((event as { gameObject: GameObject }).gameObject)),
      game.events.subscribe(EventType.ObjectLand, (event) => this.air.remove((event as { gameObject: GameObject }).gameObject)),
    ];
  }

  [NotifySpawn.onSpawn](object: GameObject): void {
    if (object.rules.distributedFire) this.distributedScanners.add(object);
    this.spatial.spawn(object);
    this.updateAirTracker(object);
    if (object.isBuilding()) this.refreshBaseProjection(object.owner);
  }

  [NotifyUnspawn.onUnspawn](object: GameObject): void {
    if (object.isTechno() && !object.isDestroyed && !object.limboData) this.expireTarget(object);
    this.spatial.unspawn(object);
    this.air.remove(object);
    if (object.isBuilding()) this.refreshBaseProjection(object.owner);
  }

  [NotifyDestroy.onDestroy](object: GameObject): void {
    if (object.isTechno()) this.expireTarget(object);
    this.spatial.unspawn(object);
    this.air.remove(object);
    if (object.isBuilding() && !object.isSpawned) {
      // Limbo destruction removes the registration without an unspawn event.
      this.game.afterTick(() => this.refreshBaseProjection(object.owner));
    }
  }

  private expireTarget(object: GameTechnoObject): void {
    this.distributedScanners.delete(object);
    for (const scanner of this.distributedScanners) scanner.attackTrait?.expireNativeDistributedTarget?.(object);
    if (object.isBuilding()) {
      for (const [house, lost] of this.lostBuildings) {
        if (lost === object) this.lostBuildings.delete(house);
      }
    }
  }

  [NotifyOwnerChange.onChange](object: GameObject, previousOwner: GamePlayer): void {
    this.spatial.refresh(object);
    if (object.isBuilding()) {
      // BuildingClass::ChangeOwner 0x00448C6E records the old House's lost building.
      this.lostBuildings.set(previousOwner, object);
      if (this.lostBuildings.get(object.owner) === object) this.lostBuildings.delete(object.owner);
      this.refreshBaseProjection(previousOwner);
      this.refreshBaseProjection(object.owner);
    }
  }

  getLostBuilding(owner: GamePlayer): GameBuildingObject | undefined {
    return this.lostBuildings.get(owner);
  }

  [NotifyTileChange.onTileChange](object: GameObject): void {
    this.spatial.move(object);
    this.updateAirTracker(object);
  }

  private updateAirTracker(object: GameObject): void {
    if (object.isSpawned && object.zone === ZoneType.Air && this.getActiveFlightLocomotor(object) !== undefined) {
      this.air.track(object);
      return;
    }
    this.air.remove(object);
  }

  private getActiveFlightLocomotor(object: GameObject): LocomotorType | undefined {
    if (!object.isUnit()) return;
    if (object.locomotorLiftTrait?.isLifted()) return LocomotorType.Jumpjet;
    const locomotor = object.rules.locomotor;
    if (locomotor === LocomotorType.Jumpjet || locomotor === LocomotorType.Missile) return locomotor;
    if (object.isAircraft()) return LocomotorType.Aircraft;
  }

  getCombatZone(object: GameObject): ZoneType | undefined {
    if (object.zone !== ZoneType.Air) return object.zone;
    const locomotor = this.getActiveFlightLocomotor(object);
    if (locomotor === undefined || locomotor === LocomotorType.Missile) return object.zone;
    const { tile, onBridge } = object;
    const bridge = tile.onBridgeLandType !== undefined && this.game.map.tileOccupation.getBridgeOnTile(tile);
    const surface = tile.z + (onBridge && bridge ? bridge.tileElevation : 0);
    const y = object.position.worldPosition.y;
    // Jumpjet In_Which_Layer at 0x0054B8D0 keeps low ascent in the cell list.
    // Marked Fly aircraft are airborne as soon as they rise off the surface.
    const air = locomotor === LocomotorType.Jumpjet
      ? y >= Coords.tileHeightToWorld(surface + 2) &&
        !(bridge && !onBridge && !object.isCrashing && y === Coords.tileHeightToWorld(tile.z + bridge.tileElevation))
      : y > Coords.tileHeightToWorld(surface);
    return air ? ZoneType.Air : getZoneType((onBridge ? tile.onBridgeLandType : undefined) ?? tile.landType);
  }

  *getAirTargets(cell: NativeHouseCell, radius: number): IterableIterator<GameObject> {
    for (const object of this.air.query(cell, radius)) {
      if (object.isSpawned && !object.isDestroyed && this.getCombatZone(object) === ZoneType.Air) yield object;
    }
  }

  dispose(): void {
    this.unsubscribe.forEach((unsubscribe) => unsubscribe());
    this.spatial.dispose();
    this.air.clear();
    this.distributedScanners.clear();
    this.lostBuildings.clear();
  }

  [NotifyTick.onTick](): void {
    const players = this.game.getAllPlayers();
    const tick = this.game.currentTick;
    for (const owner of players) {
      const difficulty = owner.aiTriggerDifficulty;
      if (!difficulty || owner.scenarioMultiplayPassive) continue;
      const state = this.state(owner);
      // House Update 0x004F8440 ages the nodes before the independent
      // strategy check and preserves the selected enemy until a rescan.
      if (tick % 100 === 0) {
        for (const [peer, anger] of state.anger) {
          if (anger > 1) state.anger.set(peer, anger - 1);
        }
      }
      if (tick < state.nextStrategyTick) continue;
      state.lastStrategyTick = tick;
      // The strategy loop starts expired. The hate-search timer is armed at
      // game start and does not restart when it finds an enemy (0x004FD538).
      if (!state.enemy && tick >= nativeDifficultyValue(this.hateDelays, difficulty) && this.getBaseCenter(owner)) {
        const eligible = players.filter((peer) => peer !== owner && !peer.isObserver && !peer.isNeutral &&
          !peer.scenarioMultiplayPassive && !peer.defeated);
        // In the retail search all measured distances are zero. It adds one
        // point to the first registered peer, even an ally. The rescan below
        // still excludes allies. The optional nearest rule changes this walk.
        const nearest = this.prefersNearest ? this.getNearestHostile(owner, eligible) : undefined;
        const peer = nearest ?? eligible[0];
        if (peer) this.addAnger(owner, peer, 1);
      }
      if (state.enemy?.defeated) {
        this.clearAnger(owner, state.enemy);
        state.enemy = undefined;
      }
      state.nextStrategyTick = nextNativeHouseStrategyTick(tick, (min, max) => this.game.generateRandomInt(min, max));
    }
  }

  getEnemy(owner: GamePlayer): GamePlayer | undefined {
    return this.states.get(owner)?.enemy;
  }

  isStrategyTick(owner: GamePlayer): boolean {
    return this.states.get(owner)?.lastStrategyTick === this.game.currentTick;
  }

  addAnger(owner: GamePlayer, peer: GamePlayer, delta: number): void {
    if (!owner.aiTriggerDifficulty || peer === owner || !this.game.getAllPlayers().includes(peer)) return;
    const state = this.state(owner);
    const score = ((state.anger.get(peer) ?? 0) + delta) | 0;
    if (score) state.anger.set(peer, score);
    else state.anger.delete(peer);
    this.rescan(owner, state);
  }

  clearAnger(owner: GamePlayer, peer: GamePlayer): void {
    const state = this.states.get(owner);
    if (!state) return;
    state.anger.delete(peer);
    this.rescan(owner, state);
  }

  recordDamage(target: GameTechnoObject, attacker: GameTechnoObject, damage: number): void {
    // 0x00701DF8..0x00701E68 uses the final ObjectClass damage packet,
    // type Strength/Cost, and the live attacker's owner. FTOL chops.
    const rules = target.rules as typeof target.rules & { strength: number };
    if (rules.strength <= 0) return;
    const cost = target.owner.production?.getBaseObjectCost(rules) ?? rules.cost;
    this.addAnger(target.owner, attacker.owner, Math.trunc((damage / rules.strength) * cost));
  }

  setBaseCenter(owner: GamePlayer, cell: NativeHouseCell): void {
    if (cell.rx || cell.ry) this.alternateCenters.set(owner, cell);
    else this.alternateCenters.delete(owner);
    this.refreshBaseProjection(owner);
  }

  getBaseCenter(owner: GamePlayer): NativeHouseCell | undefined {
    return this.alternateCenters.get(owner) ?? this.getBaseProjection(owner).primary;
  }

  getBaseProjection(owner: GamePlayer): NativeBaseProjection {
    return this.baseProjections.get(owner) ?? this.refreshBaseProjection(owner);
  }

  private refreshBaseProjection(owner: GamePlayer): NativeBaseProjection {
    const projection = projectNativeHouseBuildings(this.game.map, owner, this.alternateCenters.get(owner), this.game.currentTick);
    this.baseProjections.set(owner, projection);
    return projection;
  }

  private getNearestHostile(owner: GamePlayer, players: GamePlayer[]): GamePlayer | undefined {
    let nearest: GamePlayer | undefined;
    let bestDistance = Infinity;
    for (const peer of players) {
      if (this.game.alliances.areAllied(owner, peer)) continue;
      const distance = this.baseDistance(owner, peer);
      if (!nearest || distance < bestDistance) {
        nearest = peer;
        bestDistance = distance;
      }
    }
    return nearest;
  }

  private state(owner: GamePlayer): HouseThreat {
    let state = this.states.get(owner);
    if (!state) {
      state = { anger: new Map(), lastStrategyTick: -1, nextStrategyTick: 0 };
      this.states.set(owner, state);
    }
    return state;
  }

  private rescan(owner: GamePlayer, state: HouseThreat): void {
    // HouseClass::UpdateAngerNodes (0x00504790) keeps the first strict
    // positive maximum in HouseClass::Array order, irrespective of hit order.
    let score = 0;
    let distance = Infinity;
    let enemy: GamePlayer | undefined;
    for (const candidate of this.game.getAllPlayers()) {
      const anger = state.anger.get(candidate) ?? 0;
      if (anger <= 0 || anger < score || candidate.defeated || candidate.isObserver ||
        this.game.alliances.areAllied(owner, candidate)) continue;
      const candidateDistance = this.prefersNearest ? this.baseDistance(owner, candidate) : 0;
      if (anger === score && (!this.prefersNearest || candidateDistance >= distance)) continue;
      score = anger;
      distance = candidateDistance;
      enemy = candidate;
    }
    state.enemy = enemy;
  }

  private baseDistance(owner: GamePlayer, peer: GamePlayer): number {
    const center = this.getBaseCenter(owner);
    if (!center) return 0;
    const other = this.getBaseCenter(peer);
    if (!other) return Infinity;
    return (center.rx - other.rx) ** 2 + (center.ry - other.ry) ** 2;
  }

  debugGetState() {
    return [...this.states].map(([owner, state]) => ({
      owner: owner.name, enemy: state.enemy?.name, nextStrategyTick: state.nextStrategyTick,
      anger: [...state.anger].map(([peer, anger]) => ({ peer: peer.name, anger })),
    }));
  }

  getHash(): number {
    const stateValues = [...this.states].flatMap(([owner, state]) => [
      this.game.getPlayerNumber(owner), state.nextStrategyTick, state.lastStrategyTick,
      state.enemy ? this.game.getPlayerNumber(state.enemy) : -1,
      state.anger.size,
      ...[...state.anger].flatMap(([peer, anger]) => [this.game.getPlayerNumber(peer), anger]),
    ]);
    const centers = [...this.alternateCenters].flatMap(([owner, cell]) => [this.game.getPlayerNumber(owner), cell.rx, cell.ry]);
    const projected = this.game.getAllPlayers().flatMap((owner) => {
      const base = this.baseProjections.get(owner);
      return [base?.primary?.rx ?? 0, base?.primary?.ry ?? 0, base?.radius ?? 0];
    });
    const lost = [...this.lostBuildings].flatMap(([owner, building]) => [this.game.getPlayerNumber(owner), building.id]);
    return fnv32a([...stateValues, -1, ...centers, -1, ...projected, this.spatial.getHash(), this.air.getHash(), ...lost]);
  }
}
