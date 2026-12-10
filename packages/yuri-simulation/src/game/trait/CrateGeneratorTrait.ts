import * as w from '../../engine/type/ObjectType';
import * as i from '../../engine/type/TerrainType';
import { CratePickupEvent } from '../event/CratePickupEvent';
import { RangeHelper, type RangeTileOccupation } from '../gameobject/unit/RangeHelper';
import * as g from '../gameobject/unit/ZoneType';
import * as r from '../gameopts/constants';
import * as o from '../GameSpeed';
import { RadialTileFinder } from '../map/tileFinder/RadialTileFinder';
import { RadialBackFirstTileFinder } from '../map/tileFinder/RadialBackFirstTileFinder';
import type { DirectionalTileCollection } from '../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds } from '../map/tileFinder/TileFinderTypes';
import * as C from '../type/PowerupType';
import * as n from '../type/SpeedType';
import * as c from './interface/NotifyTick';
import * as x from '../type/SuperWeaponType';
import * as O from './SuperWeaponsTrait';
import { CloakableTrait, type CloakableObject } from '../gameobject/trait/CloakableTrait';
import { Warhead, type WarheadGame, type WarheadTarget, type WarheadTargetReference } from '../Warhead';
import type { TerrainEffectGame } from '../gameobject/common/AnimTerrainEffect';
import * as R from '../gameobject/unit/CollisionType';
import { RandomTileFinder } from '../map/tileFinder/RandomTileFinder';
import { OreSpread } from '../map/OreSpread';
import * as k from '../../engine/type/TiberiumType';
import { TiberiumTrait, type TiberiumGroundObject, type TiberiumMap } from '../gameobject/trait/TiberiumTrait';
import { Vector2 } from '../math/Vector2';
import { Box2 } from '../math/Box2';
import * as N from '../SpecialWarheadType';
import type { MapDisplayPosition, MapTilePosition3d } from '../map/TileTypes';
import type { WarheadRulesInstance } from '../rules/WarheadRules';
import type { ZoneType } from '../gameobject/unit/ZoneType';

import type { LandType } from '../type/LandType';

interface CrateTile extends MapTilePosition3d, MapDisplayPosition {
  landType: LandType;
  rampType: number;
  terrainType: i.TerrainType;
}
interface CrateRules {
  crateImg: string;
  crateMinimum: number;
  crateRadius: number;
  crateRegen: number;
  freeMCV: boolean;
  unitCrateType?: string;
  waterCrateImg: string;
}
interface CratePowerup {
  data?: string;
  probShares: number;
  type: C.PowerupType;
  waterAllowed: boolean;
}
interface CrateObjectRules {
  aiBasePlanningSide?: unknown;
  constructionYard?: boolean;
  crateGoodie?: boolean;
  speedType: unknown;
}
interface CrateUnitRules extends CrateObjectRules {
  hasOwner(country: CrateOwner["country"]): boolean;
  isAvailableTo(country: CrateOwner["country"]): boolean;
}
interface CrateUnit extends CloakableObject {
  cloakableTrait?: InstanceType<typeof CloakableTrait>;
  crateBonuses: { armor: number; firepower: number; speed: number };
  healthTrait: { healToFull(value: undefined, game: CrateGame): void };
  isDestroyed: boolean;
  isInfantry(): boolean;
  isTechno(): boolean;
  isTerrain(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
  name: string;
  owner: CrateOwner;
  position: { worldPosition: ThreeVector3Like };
  rules: CrateObjectRules;
  temporalTrait: { getTarget(): unknown };
  dispose(): void;
  tile: CrateTile;
  tileElevation: number;
  veteranTrait?: { canGainVeterancy(): boolean; promote(levels: number, game: CrateGame): void };
  zone: ZoneType;
}
interface CrateOverlay extends TiberiumGroundObject {
  dispose(): void;
  overlayId: number;
  tile: CrateTile;
  value: number;
}
interface CrateOwner {
  buildings: Iterable<CrateUnit>;
  country: { side: unknown; name?: string };
  cratesPickedUp: number;
  credits: number;
  creditsGained: number;
  getOwnedObjects(includeLimbo: boolean): CrateUnit[];
  isControlledBy?(controller: CrateOwner | undefined): boolean;
  isCombatant(): boolean;
  removeOwnedObject(object: CrateUnit): void;
  superWeaponsTrait?: { add(weapon: { isGift: boolean }): void; has(name: string): boolean };
}
interface CrateSuperWeaponRule { name: string; type: x.SuperWeaponType; }
interface CrateRuntimeRules {
  ai: { buildPower: Iterable<string>; buildRefinery: Iterable<string> };
  audioVisual: WarheadGame['rules']['audioVisual'];
  combatDamage: WarheadGame['rules']['combatDamage'] & { c4Warhead: string; flameDamage: string };
  crateRules: CrateRules;
  general: { baseUnit: string[]; cloakDelay: number };
  getBuilding(name: string): { aiBasePlanningSide: unknown; cost: number };
  getObject(name: string, type: w.ObjectType): CrateUnitRules;
  getOverlayId(name: string): number;
  getOverlayName(id: number): string;
  getWarhead(name: string): WarheadRulesInstance;
  hasObject(name: string, type: w.ObjectType): boolean;
  powerups: { powerups: CratePowerup[] };
  smudgeRules: TerrainEffectGame['rules']['smudgeRules'];
  superWeaponRules: Map<unknown, CrateSuperWeaponRule>;
  vehicleRules: Map<unknown, CrateUnitRules>;
}
interface CrateMap extends TiberiumMap {
  getGroundObjectsOnTile(tile: CrateTile): CrateOverlay[];
  getObjectsOnTile(tile: CrateTile): WarheadTarget[];
  getTileZone(tile: CrateTile, useBridge?: boolean): g.ZoneType;
  mapBounds: TileFinderBounds<CrateTile>;
  terrain: {
    findObstacles(node: { tile: CrateTile; onBridge: undefined }, object: CrateUnit): unknown[];
    getPassableSpeed(tile: CrateTile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
  };
  technosByTile: { queryRange(bounds: Box2): CrateUnit[] };
  tileOccupation: RangeTileOccupation & {
    getBridgeOnTile(tile: CrateTile): unknown;
    getEmptyTiles(): CrateTile[];
  };
  tiles: DirectionalTileCollection<CrateTile> & {
    getAll(): CrateTile[];
    getMapSize(): { height: number; width: number };
    getNeighbourTile(tile: CrateTile, direction: number): CrateTile | undefined;
  };
}
interface CrateGame {
  addObjectTrait(object: CrateUnit, trait: InstanceType<typeof CloakableTrait>): void;
  alliances: WarheadGame['alliances'];
  art: TerrainEffectGame['art'];
  createObject(type: w.ObjectType, name: string): CrateOverlay;
  createSuperWeapon(name: string, owner: CrateOwner, isGift: boolean): { isGift: boolean };
  createTarget(object: CrateUnit, tile: CrateTile): WarheadTargetReference;
  createUnitForPlayer(rules: CrateUnitRules, owner: CrateOwner): CrateUnit;
  destroyObject: WarheadGame['destroyObject'];
  events: WarheadGame['events'];
  gameOpts: WarheadGame['gameOpts'] & { humanPlayers: { countryId: unknown }[] };
  generateRandom(): number;
  generateRandomInt(min: number, max: number): number;
  localPlayer?: CrateOwner;
  map: CrateMap;
  mapRadiationTrait: WarheadGame['mapRadiationTrait'];
  mapShroudTrait: { resetShroud(owner: CrateOwner, game: CrateGame): void; revealMap(owner: CrateOwner, game: CrateGame): void };
  rules: CrateRuntimeRules;
  spawnObject(object: CrateOverlay | CrateUnit, tile: CrateTile): void;
  traits: WarheadGame['traits'] & { get(type: unknown): { activateEffect(rule: CrateSuperWeaponRule, owner: CrateOwner, game: CrateGame, tile: CrateTile, target: undefined, force: boolean): void } };
  unspawnObject(object: CrateOverlay): void;
}
interface CrateRecord { obj: CrateOverlay; powerup: CratePowerup; ticksLeft: number; }

const __export_UNSUPPORTED_POWERUP_TYPES = [
  C.PowerupType.IonStorm,
  C.PowerupType.Gas,
  C.PowerupType.Pod,
  C.PowerupType.Squad,
];
let __export_CrateGeneratorTrait: typeof d;
class d {
    declare allTiles: CrateTile[];
    declare availEdgeTiles: CrateTile[];
    declare crates: CrateRecord[];
    declare mapEdgeIsWater: boolean;
    declare minCrates: number;
    declare randomCrateSpawn: boolean;

    constructor(e: boolean) {
      ((this.randomCrateSpawn = e), (this.crates = []), (this.availEdgeTiles = []), (this.allTiles = []));
    }
    init(a: CrateGame): void {
      var n = a.map.tiles.getMapSize();
      let o = a.map.tiles,
        l = [],
        c = 0;
      for (let d = 0; d < n.width; ++d) {
        let e,
          t,
          i = !1,
          r = !1;
        for (let s = 0; s < n.height; ++s) {
          var h = o.getByMapCoords(d, s);
          if (h && this.canPlaceCrateOnTile(a, h)) {
            var u = a.map.getTileZone(h) === g.ZoneType.Water;
            e ? (u || (t = h), (r = u)) : u ? (i = r = !0) : (e = t = h);
          } else if (e && !h) break;
        }
        e && (l.push(e), t && t !== e && l.push(t), i || r || c++);
      }
      ((this.availEdgeTiles = l),
        (this.allTiles = o.getAll()),
        (this.mapEdgeIsWater = 0 === c),
        (this.minCrates =
          a.rules.crateRules.crateMinimum *
          a.gameOpts.humanPlayers.filter((e) => e.countryId !== r.OBS_COUNTRY_ID).length));
    }
    [c.NotifyTick.onTick](t: CrateGame): void {
      for (var e of this.crates) (e.ticksLeft--, e.ticksLeft <= 0 && (t.unspawnObject(e.obj), e.obj.dispose()));
      if (((this.crates = this.crates.filter((e) => 0 < e.ticksLeft)), this.randomCrateSpawn))
        for (let e = 0; e < this.minCrates - this.crates.length && this.spawnCrateAtRandom(this.allTiles, t); e++);
    }
    spawnCrateAtRandom(e: CrateTile[], t: CrateGame): CrateOverlay | undefined {
      var i = this.chooseSpawnTile(e, t);
      if (i) return this.spawnRandomCrateAt(i, t, 0, !0);
    }
    spawnRandomCrateAt(e: CrateTile, t: CrateGame, i = 0, r = false): CrateOverlay | undefined {
      if (
        (!this.canPlaceCrateOnTile(t, e) &&
          0 < i &&
          (e =
            new RadialBackFirstTileFinder(
              t.map.tiles,
              t.map.mapBounds,
              e,
              {
                width: 1,
                height: 1,
              },
              1,
              i,
              (e: CrateTile) => this.canPlaceCrateOnTile(t, e),
            ).getNextTile() ?? e),
        this.canPlaceCrateOnTile(t, e))
      ) {
        const isWater = t.map.getTileZone(e, true) === g.ZoneType.Water;
        const powerup = this.choosePowerup(isWater, t.rules.powerups.powerups, t);
        if (powerup) return this.spawnCrateAt(e, powerup, t, i, r);
      }
    }
    spawnCrateAt(t: CrateTile, i: CratePowerup, r: CrateGame, e = 0, s = false): CrateOverlay | undefined {
      if (
        (!this.canPlaceCrateOnTile(r, t) &&
          0 < e &&
          (t =
            new RadialBackFirstTileFinder(
              r.map.tiles,
              r.map.mapBounds,
              t,
              {
                width: 1,
                height: 1,
              },
              1,
              e,
              (e: CrateTile) => this.canPlaceCrateOnTile(r, e),
            ).getNextTile() ?? t),
        this.canPlaceCrateOnTile(r, t))
      ) {
        const isWater = r.map.getTileZone(t, true) === g.ZoneType.Water;
        const crateRules = r.rules.crateRules;
        const crateImage = isWater ? crateRules.waterCrateImg : crateRules.crateImg;
        const crate = r.createObject(w.ObjectType.Overlay, crateImage);
        ((crate.overlayId = r.rules.getOverlayId(crateImage)), (crate.value = 0), r.spawnObject(crate, t));
        const ticksLeft = s
          ? 60 * crateRules.crateRegen * o.GameSpeed.BASE_TICKS_PER_SECOND * (0.5 + 1.5 * r.generateRandom())
          : Number.POSITIVE_INFINITY;
        return (
          this.crates.push({
            obj: crate,
            powerup: i,
            ticksLeft,
          }),
          crate
        );
      }
    }
    chooseSpawnTile(e: CrateTile[], t: CrateGame): CrateTile | undefined {
      return (
        t.generateRandom() < (this.mapEdgeIsWater ? 1 / 3 : 2 / 3) &&
          this.availEdgeTiles.length &&
          (e = this.availEdgeTiles),
        this.chooseRandomTile(e, t)
      );
    }
    chooseRandomTile(e: CrateTile[], t: CrateGame): CrateTile | undefined {
      let i;
      let r = 0;
      for (; (i = e[t.generateRandomInt(0, e.length - 1)]), r++, r < 100 && !this.canPlaceCrateOnTile(t, i); );
      if (100 <= r) {
        var s = t.map.tileOccupation.getEmptyTiles();
        if (!s.length) return;
        i = s[t.generateRandomInt(0, s.length - 1)];
      }
      return i;
    }
    canPlaceCrateOnTile(e: CrateGame, t: CrateTile): boolean {
      return (
        e.map.mapBounds.isWithinBounds(t) &&
        !e.map.getGroundObjectsOnTile(t).filter((e) => !e.isSmudge()).length &&
        0 < e.map.terrain.getPassableSpeed(t, n.SpeedType.Amphibious, !1, !1) &&
        t.terrainType !== i.TerrainType.Shore &&
        0 === t.rampType
      );
    }
    choosePowerup(e: boolean, t: CratePowerup[], i: CrateGame): CratePowerup | undefined {
      if ((t = e ? t.filter((e) => e.waterAllowed) : t).length) {
        var r,
          s = t.reduce((e, t) => e + t.probShares, 0),
          a = i.generateRandomInt(0, s);
        let e = 0;
        for (r of t) if (((e += r.probShares), a < e)) return r;
      }
    }
    peekInsideCrate(t: CrateOverlay): C.PowerupType | undefined {
      return this.crates.find((e) => e.obj === t)?.powerup.type;
    }
    pickupCrate(e: CrateUnit, t: CrateOverlay, i: CrateGame): C.PowerupType | undefined {
      let r = this.crates.find((e) => e.obj === t);
      if (r) {
        (this.crates.splice(this.crates.indexOf(r), 1), i.unspawnObject(r.obj), r.obj.dispose());
        let t = this.grantPowerup(e, r.powerup, r.obj.tile, i);
        var s;
        return (
          void 0 !== t &&
            (e.owner.cratesPickedUp++,
            (s = i.rules.powerups.powerups.find((e) => e.type === t)),
            i.events.dispatch(new CratePickupEvent(s, e.owner, e, r.obj.tile))),
          this.randomCrateSpawn && this.spawnCrateAtRandom(this.allTiles, i),
          t
        );
      }
    }
    grantPowerup(t: CrateUnit, i: CratePowerup, r: CrateTile, s: CrateGame): C.PowerupType | undefined {
      let a = t.owner,
        n = !1;
      if (a.isCombatant()) {
        if (i.type === C.PowerupType.Unit) {
          let unitRules: CrateUnitRules | undefined;
          if (![...a.buildings].some((e) => e.rules.constructionYard) && s.rules.crateRules.freeMCV) {
            const baseUnits = s.rules.general.baseUnit;
            if (
              !a.getOwnedObjects(true).some((e) => baseUnits.includes(e.name)) &&
              a.credits >=
                [...s.rules.ai.buildPower, ...s.rules.ai.buildRefinery]
                  .map((e) => s.rules.getBuilding(e))
                  .filter((e) => e.aiBasePlanningSide === a.country.side)
                  .reduce((e, t) => e + t.cost, 0)
            ) {
              const baseUnit = baseUnits.find((name) => {
                const rules = s.rules.getObject(name, w.ObjectType.Vehicle);
                return rules.isAvailableTo(a.country) && rules.hasOwner(a.country);
              });
              if (!baseUnit) throw new Error('No suitable MCV found for player country ' + a.country?.name);
              unitRules = s.rules.getObject(baseUnit, w.ObjectType.Vehicle);
            }
          }
          if (!unitRules) {
            const candidates = s.rules.crateRules.unitCrateType
              ? s.rules.hasObject(s.rules.crateRules.unitCrateType, w.ObjectType.Vehicle)
                ? [s.rules.getObject(s.rules.crateRules.unitCrateType, w.ObjectType.Vehicle)]
                : []
              : [...s.rules.vehicleRules.values()].filter(
                  (rules) => rules.crateGoodie && 0 < s.map.terrain.getPassableSpeed(r, rules.speedType, false, false),
                );
            if (candidates.length) unitRules = candidates[s.generateRandomInt(0, candidates.length - 1)];
          }
          if (unitRules) {
            const spawnedUnit = s.createUnitForPlayer(unitRules, a);
            const spawnTile = new RadialTileFinder(
              s.map.tiles,
              s.map.mapBounds,
              r,
              {
                width: 1,
                height: 1,
              },
              0,
              3,
              (e: CrateTile) =>
                0 < s.map.terrain.getPassableSpeed(e, spawnedUnit.rules.speedType, spawnedUnit.isInfantry(), false) &&
                !s.map.terrain.findObstacles(
                  {
                    tile: e,
                    onBridge: void 0,
                  },
                  spawnedUnit,
                ).length,
            ).getNextTile();
            spawnTile ? (s.spawnObject(spawnedUnit, spawnTile), (n = true)) : (a.removeOwnedObject(spawnedUnit), spawnedUnit.dispose());
          }
        } else if (i.type === C.PowerupType.Money) {
          if (!i.data) throw new Error('Money powerup missing data field');
          const credits = Math.floor(Number(i.data) * (0.55 + 2 * s.generateRandom() * 0.45));
          // Campaign PlayerControl houses can own selectable units without
          // owning the sidebar economy (for example SOV09's African Yuris).
          // Credit the human controller in that case, while retaining normal
          // skirmish/multiplayer ownership semantics for every other picker.
          const beneficiary = s.localPlayer && a.isControlledBy?.(s.localPlayer) ? s.localPlayer : a;
          ((beneficiary.credits = Math.max(0, beneficiary.credits + credits)),
            0 < credits && (beneficiary.creditsGained += credits),
            (n = true));
        } else if (i.type === C.PowerupType.HealBase) {
          var e;
          for (e of a.getOwnedObjects(!0)) e.isDestroyed || e.healthTrait.healToFull(void 0, s);
          n = !0;
        } else if (i.type === C.PowerupType.Reveal) (s.mapShroudTrait.revealMap(a, s), (n = !0));
        else if (i.type === C.PowerupType.Darkness) (s.mapShroudTrait.resetShroud(a, s), (n = !0));
        else if (i.type === C.PowerupType.Veteran) {
          if (!t.veteranTrait?.canGainVeterancy()) {
            const moneyPowerup = s.rules.powerups.powerups.find((powerup) => powerup.type === C.PowerupType.Money);
            return moneyPowerup ? this.grantPowerup(t, moneyPowerup, r, s) : undefined;
          }
          n = !0;
          var h,
            u = Number(i.data);
          for (h of this.getTechnosInCrateRadius(s, r))
            h.veteranTrait?.canGainVeterancy() && h.veteranTrait.promote(u, s);
        } else if (i.type === C.PowerupType.Armor) {
          if (1 === t.crateBonuses.armor) {
            n = !0;
            var d,
              g = Number(i.data);
            for (d of this.getUnitsInCrateRadius(s, r)) 1 === d.crateBonuses.armor && (d.crateBonuses.armor = g);
          }
        } else if (i.type === C.PowerupType.Firepower) {
          if (1 === t.crateBonuses.firepower) {
            n = !0;
            var p,
              m = Number(i.data);
            for (p of this.getUnitsInCrateRadius(s, r))
              1 === p.crateBonuses.firepower && (p.crateBonuses.firepower = m);
          }
        } else if (i.type === C.PowerupType.Speed) {
          if (1 === t.crateBonuses.speed) {
            n = !0;
            var f,
              y = Number(i.data);
            for (f of this.getUnitsInCrateRadius(s, r)) 1 === f.crateBonuses.speed && (f.crateBonuses.speed = y);
          }
        } else if (i.type === C.PowerupType.Cloak) {
          if (!t.cloakableTrait) {
            n = !0;
            for (var T of this.getUnitsInCrateRadius(s, r))
              T.cloakableTrait ||
                ((T.cloakableTrait = new CloakableTrait(T, s.rules.general.cloakDelay)),
                s.addObjectTrait(T, T.cloakableTrait));
          }
        } else if (i.type === C.PowerupType.ICBM) {
          const multiMissile = [...s.rules.superWeaponRules.values()].find((rule) => rule.type === x.SuperWeaponType.MultiMissile);
          if (multiMissile && a.superWeaponsTrait && !a.superWeaponsTrait.has(multiMissile.name)) {
            const superWeapon = s.createSuperWeapon(multiMissile.name, a, true);
            ((superWeapon.isGift = true), a.superWeaponsTrait.add(superWeapon), (n = true));
          }
        } else if (i.type === C.PowerupType.Invulnerability) {
          const ironCurtain = [...s.rules.superWeaponRules.values()].find((rule) => rule.type === x.SuperWeaponType.IronCurtain);
          ironCurtain && (s.traits.get(O.SuperWeaponsTrait).activateEffect(ironCurtain, a, s, r, undefined, true), (n = true));
        } else if (i.type === C.PowerupType.Explosion || i.type === C.PowerupType.Napalm) {
          n = !0;
          const damage = Number(i.data);
          const warheadName = i.type === C.PowerupType.Napalm ? s.rules.combatDamage.flameDamage : s.rules.combatDamage.c4Warhead;
          let e = new Warhead(s.rules.getWarhead(warheadName));
          e.detonate(
            s as unknown as WarheadGame,
            damage,
            t.tile,
            t.tileElevation,
            t.position.worldPosition,
            t.zone,
            R.CollisionType.None,
            s.createTarget(t, t.tile),
            {
              player: t.owner,
              weapon: void 0,
            },
            N.SpecialWarheadType.None,
            void 0,
            0,
          );
        } else {
          if (i.type !== C.PowerupType.Tiberium)
            return void console.warn(`Unhandled powerup type "${C.PowerupType[i.type]}"`);
          {
            let e = new RandomTileFinder(s.map.tiles, s.map.mapBounds, r, 2, s, (e: CrateTile) =>
                TiberiumTrait.canBePlacedOn(e, s.map),
              ),
              t,
              i = 0;
            for (; i++ < 6 && (t = e.getNextTile()); ) {
              var S = OreSpread.calculateOverlayId(k.TiberiumType.Ore, t);
              if (void 0 === S) throw new Error('Expected an overlayId');
              let e = s.createObject(w.ObjectType.Overlay, s.rules.getOverlayName(S));
              ((e.overlayId = S), (e.value = 3), s.spawnObject(e, t), (n = !0));
            }
          }
        }
        if (n) return i.type;
        const moneyPowerup = s.rules.powerups.powerups.find((powerup) => powerup.type === C.PowerupType.Money && 0 < powerup.probShares);
        return moneyPowerup ? this.grantPowerup(t, moneyPowerup, r, s) : undefined;
      }
    }
    getUnitsInCrateRadius(e: CrateGame, t: CrateTile): CrateUnit[] {
      return this.getTechnosInCrateRadius(e, t).filter((object) => object.isUnit());
    }
    getTechnosInCrateRadius(e: CrateGame, t: CrateTile): CrateUnit[] {
      let i = e.rules.crateRules.crateRadius,
        r = new RangeHelper(e.map.tileOccupation);
      const half = i / 2;
      const bounds = new Box2(new Vector2(t.rx - half, t.ry - half), new Vector2(t.rx + half, t.ry + half));
      return e.map.technosByTile
        .queryRange(bounds)
        .filter((e: CrateUnit) => e.isTechno() && r.tileDistance(e, t) <= i);
    }
  }
__export_CrateGeneratorTrait = d;
export {
  __export_UNSUPPORTED_POWERUP_TYPES as UNSUPPORTED_POWERUP_TYPES,
  __export_CrateGeneratorTrait as CrateGeneratorTrait,
};
