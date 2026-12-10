import { fnv32a } from '../../../util/math';
import { BuildingEvacuateEvent } from '../../event/BuildingEvacuateEvent';
import type { MapTilePosition3d } from '../../map/TileTypes';
import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import type { DirectionalTileCollection } from '../../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds, TileFoundation } from '../../map/tileFinder/TileFinderTypes';
import { ScatterTask } from '../task/ScatterTask';
import type { ScatterTaskGame } from '../unit/ScatterPositionTypes';
import { VeteranLevel } from '../unit/VeteranLevel';
import {
  resolveYuriOccupyWeaponName,
  type YuriOccupyInfantryRules,
} from '../../garrison/YuriOccupyWeapon';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifySell } from './interface/NotifySell';
import { NotifyTick } from './interface/NotifyTick';

export interface GarrisonUnit {
  owner: unknown;
  deathType: unknown;
  onBridge: boolean;
  limboData?: { inGarrison?: boolean };
  rules: {
    speedType: unknown;
    occupyWeapon?: string;
    eliteOccupyWeapon?: string;
    primary?: string;
    elitePrimary?: string;
  };
  primaryWeapon?: { name: string };
  position: { tileElevation: number };
  unitOrderTrait: { addTask(task: unknown): void };
  healthTrait?: unknown;
  veteranLevel: VeteranLevel;
  veteranTrait?: {
    flushGarrisonPromotion(game: unknown): void;
    getExperienceRank(): VeteranLevel;
  };
  isInfantry(): boolean;
  getHash(): number;
  debugGetState(): unknown;
}

export interface GarrisonBuilding {
  owner: unknown;
  tile: MapTilePosition3d | undefined;
  art: { foundation: TileFoundation };
  isDestroyed: boolean;
  deathType: unknown;
  healthTrait: { health: number };
  rules: {
    canBeOccupied: boolean;
    canOccupyFire: boolean;
    /** Only TechLevel=-1 map garrisons revert to Civilian when emptied. */
    techLevel: number;
  };
}

export interface GarrisonGame extends ScatterTaskGame {
  map: ScatterTaskGame['map'] & {
    tiles: DirectionalTileCollection<MapTilePosition3d>;
    mapBounds: TileFinderBounds<MapTilePosition3d>;
    terrain: ScatterTaskGame['map']['terrain'] & {
      getPassableSpeed(
        tile: MapTilePosition3d,
        speed: unknown,
        infantry: boolean,
        bridge: boolean,
      ): number;
      findObstacles(
        position: { tile: MapTilePosition3d; onBridge: undefined },
        unit: GarrisonUnit,
      ): unknown[];
    };
    tileOccupation: ScatterTaskGame['map']['tileOccupation'] & {
      getBridgeOnTile(tile: MapTilePosition3d): { isLowBridge(): boolean } | undefined;
    };
  };
  unlimboObject(unit: GarrisonUnit, tile: MapTilePosition3d): void;
  destroyObject(unit: GarrisonUnit, attacker: unknown, force?: boolean): void;
  changeObjectOwner(building: GarrisonBuilding, owner: unknown): void;
  getCivilianPlayer(): unknown;
  events: { dispatch(event: unknown): void };
}

export interface GarrisonOccupyCombatDamage {
  occupyWeaponRange: number | undefined;
  occupyDamageMultiplier: number | undefined;
  occupyRofMultiplier: number | undefined;
}

export interface OccupyRearmWeapon {
  rof: number;
  burst: number;
  isSonic: boolean;
}

let __export_GarrisonTrait: typeof a;
class a {
  building: GarrisonBuilding | undefined;
  evacThreshold: number;
  maxOccupants: number;
  units: GarrisonUnit[];
  /** Index of the next occupant to fire under YR occupy rotation. */
  fireIndex: number;
  occupyBurstIndex = 0;
  private occupyRearmUntilTick = 0;
  occupyWeaponRange: number | undefined;
  occupyDamageMultiplier: number;
  occupyRofMultiplier: number;

  constructor(building: GarrisonBuilding, evacThreshold: number, maxOccupants: number) {
    this.building = building;
    this.evacThreshold = evacThreshold;
    this.maxOccupants = maxOccupants;
    this.units = [];
    this.fireIndex = 0;
    this.occupyWeaponRange = undefined;
    this.occupyDamageMultiplier = 1;
    this.occupyRofMultiplier = 1;
  }

  isOccupied(): boolean {
    return !!this.units.length;
  }

  canBeOccupied(): boolean {
    const building = this.building;
    return !!building && !building.isDestroyed && building.healthTrait.health > 100 * this.evacThreshold;
  }

  /** YR: occupied + CanOccupyFire. */
  canYuriOccupyFire(): boolean {
    const building = this.building;
    return (
      !!building &&
      building.rules.canBeOccupied &&
      building.rules.canOccupyFire &&
      this.isOccupied()
    );
  }

  syncCombatDamage(combatDamage: GarrisonOccupyCombatDamage): void {
    const { width, height } = this.building!.art.foundation;
    this.occupyWeaponRange = Math.trunc(combatDamage.occupyWeaponRange ?? 0) + Math.floor(Math.min(width, height) / 2);
    this.occupyDamageMultiplier = Math.fround(combatDamage.occupyDamageMultiplier ?? 1);
    this.occupyRofMultiplier = Math.fround(combatDamage.occupyRofMultiplier ?? 1);
  }

  getFiringOccupant(): GarrisonUnit | undefined {
    return this.units[this.fireIndex];
  }

  getFiringOccupyWeaponName(): string | undefined {
    const occupant = this.getFiringOccupant();
    if (!occupant) return undefined;
    const rules: YuriOccupyInfantryRules = {
      occupyWeapon: occupant.rules.occupyWeapon,
      eliteOccupyWeapon: occupant.rules.eliteOccupyWeapon,
      primary: occupant.rules.primary,
      elitePrimary: occupant.rules.elitePrimary,
    };
    return resolveYuriOccupyWeaponName({
      rules,
      veteranLevel: occupant.veteranLevel,
      experienceRank: occupant.veteranTrait?.getExperienceRank(),
      primaryWeapon: occupant.primaryWeapon,
    });
  }

  isOccupyRearming(tick: number): boolean {
    return tick < this.occupyRearmUntilTick;
  }

  recordOccupyShot(
    burst: number,
    lookupNextWeapon: () => OccupyRearmWeapon | undefined,
    game: { currentTick: number; generateRandomInt(min: number, max: number): number },
    veteranRof: number,
    ammo: number | undefined,
    houseRof?: number,
  ): void {
    // FireAt advances Occupants[fireIndex] before GetROF resolves its weapon.
    if (++this.fireIndex >= this.units.length) this.fireIndex = 0;
    const next = lookupNextWeapon();
    const nextBurstIndex = this.occupyBurstIndex + 1;
    this.occupyBurstIndex = nextBurstIndex % Math.max(1, burst);
    let delay = 1;
    if (next && (ammo ?? 0) <= 1) {
      if (next.isSonic) delay = next.rof;
      else if (nextBurstIndex < next.burst) delay = game.generateRandomInt(3, 5);
      else {
        const jitter = game.generateRandomInt(0, 2);
        const shotRof = houseRof === undefined ? next.rof + jitter : Math.trunc(next.rof * houseRof + jitter);
        const base = Math.trunc(shotRof * veteranRof);
        delay = Math.trunc(base / this.units.length);
        if (this.occupyRofMultiplier > 0) delay = Math.trunc(delay / this.occupyRofMultiplier);
      }
    }
    this.occupyRearmUntilTick = game.currentTick + delay;
  }

  getKillCreditOccupant(): GarrisonUnit | undefined {
    return this.getFiringOccupant();
  }

  [NotifyTick.onTick](building: GarrisonBuilding, game: GarrisonGame): void {
    // BuildingClass::Update -> CheckAutoSellOrCivilian (gamemd 0x00458200).
    // Only living map garrisons abandon their position at or below ConditionRed.
    const health = building.healthTrait.health;
    if (building.rules.techLevel === -1 && !building.isDestroyed &&
        health > 0 && health <= 100 * this.evacThreshold) this.evacuate(game);
  }

  [NotifyDestroy.onDestroy](
    building: GarrisonBuilding,
    game: GarrisonGame,
    attacker: unknown,
    silent: boolean,
  ): void {
    if (silent) {
      for (const unit of this.units) {
        unit.deathType = building.deathType;
        game.destroyObject(unit, attacker, true);
      }
      this.units = [];
      this.fireIndex = 0;
    } else {
      this.evacuate(game);
    }
  }

  [NotifySell.onSell](building: GarrisonBuilding, game: GarrisonGame): void {
    const first = this.units[0];
    const origin = building.tile;
    if (!first || !origin) return;

    // SellBuilding (gamemd 0x00457DE0) probes the four outside edges once,
    // then releases all occupants from that cell in reverse entry order.
    const east = origin.rx + building.art.foundation.width;
    const south = origin.ry + building.art.foundation.height;
    const west = origin.rx - 1;
    const north = origin.ry - 1;
    const exitCells: [number, number][] = [];
    for (let y = south; y >= north; y--) exitCells.push([east, y]);
    for (let x = east - 1; x >= west; x--) exitCells.push([x, south]);
    for (let x = origin.rx; x <= east; x++) exitCells.push([x, north]);
    for (let y = origin.ry; y <= south; y++) exitCells.push([west, y]);

    const outside = exitCells
      .map(([x, y]) => game.map.tiles.getByMapCoords(x, y))
      .find((tile) => tile && game.map.mapBounds.isWithinBounds(tile) && this.canExitAt(tile, first, origin, game));
    // A sold building is still alive at ejection. Native sale uses its
    // interior exit corner if the perimeter is blocked, then packs up.
    const exit = outside ?? game.map.tiles.getByMapCoords(east - 1, south - 1) ?? origin;
    while (this.units.length) this.releaseOccupant(this.units.pop()!, exit, game, outside ? undefined : building);
    this.finishEvacuation(building, building.owner, game);
  }

  getHash(): number {
    return fnv32a([this.fireIndex, this.occupyBurstIndex, this.occupyRearmUntilTick, ...this.units.map((unit) => unit.getHash())]);
  }

  debugGetState(): { units: unknown[]; fireIndex: number } {
    return {
      units: this.units.map((unit) => unit.debugGetState()),
      fireIndex: this.fireIndex,
    };
  }

  dispose(): void {
    this.building = undefined;
  }

  private canExitAt(tile: MapTilePosition3d, unit: GarrisonUnit, origin: MapTilePosition3d, game: GarrisonGame): boolean {
    return game.map.terrain.getPassableSpeed(tile, unit.rules.speedType, true, false) > 0 &&
      Math.abs(tile.z - origin.z) < 2 &&
      !game.map.terrain.findObstacles({ tile, onBridge: undefined }, unit).length;
  }

  private releaseOccupant(unit: GarrisonUnit, exit: MapTilePosition3d, game: GarrisonGame, sellingBuilding?: GarrisonBuilding): void {
    game.unlimboObject(unit, exit);
    unit.onBridge = game.map.tileOccupation.getBridgeOnTile(exit)?.isLowBridge() ?? false;
    unit.position.tileElevation = 0;
    unit.veteranTrait?.flushGarrisonPromotion(game);
    unit.unitOrderTrait.addTask(new ScatterTask(game, undefined, sellingBuilding && { ignoredBlockers: [sellingBuilding] }));
  }

  private finishEvacuation(building: GarrisonBuilding, owner: unknown, game: GarrisonGame): void {
    game.events.dispatch(new BuildingEvacuateEvent(building, owner));
    this.fireIndex = 0;
    this.occupyBurstIndex = 0;
  }

  evacuate(game: GarrisonGame, silent = false): void {
    const building = this.building!;
    const units = this.units;
    if (units.length) {
      const unitsBySpeed = new Map<unknown, GarrisonUnit[]>();
      for (const unit of units) {
        unitsBySpeed.set(
          unit.rules.speedType,
          (unitsBySpeed.get(unit.rules.speedType) || []).concat(unit),
        );
      }
      for (const group of unitsBySpeed.values()) {
        const exitTile = new RadialTileFinder(
          game.map.tiles,
          game.map.mapBounds,
          building.tile,
          building.art.foundation,
          1,
          1,
          (tile) => this.canExitAt(tile, group[0], building.tile!, game),
        ).getNextTile();
        for (const unit of group) {
          const index = units.indexOf(unit);
          if (exitTile) {
            units.splice(index, 1);
            this.releaseOccupant(unit, exitTile, game);
          } else if (!silent) {
            game.destroyObject(unit, { player: unit.owner });
            units.splice(index, 1);
          }
        }
      }
      const owner = building.owner;
      // CheckAutoSellOrCivilian 0x458200: only CanBeOccupied buildings with
      // TechLevel=-1 (civilian map structures) return to the Civilian house.
      // Faction buildings such as NABNKR (TechLevel=1) keep their owner.
      if (!units.length && !building.isDestroyed && building.rules.techLevel === -1) {
        game.changeObjectOwner(building, game.getCivilianPlayer());
      }
      this.finishEvacuation(building, owner, game);
    }
  }
}
__export_GarrisonTrait = a;
export { __export_GarrisonTrait as GarrisonTrait };
