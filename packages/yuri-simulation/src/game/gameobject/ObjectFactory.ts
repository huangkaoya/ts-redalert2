import { ObjectType } from "../../engine/type/ObjectType";
import * as BuildingModule from "./Building";
import * as TerrainModule from "./Terrain";
import * as OverlayModule from "./Overlay";
import * as SmudgeModule from "./Smudge";
import * as InfantryModule from "./Infantry";
import * as VehicleModule from "./Vehicle";
import * as AircraftModule from "./Aircraft";
import { ObjectArt, type ObjectArtRules } from "../art/ObjectArt";
import { IniSection } from "../../data/IniSection";
import * as UnitOrderTraitModule from "./trait/UnitOrderTrait";
import { ObjectPosition } from "./ObjectPosition";
import * as AttackTraitModule from "./trait/AttackTrait";
import * as ProjectileModule from "./Projectile";
import * as DeployerTraitModule from "./trait/DeployerTrait";
import * as HealthTraitModule from "./trait/HealthTrait";
import * as BridgeTraitModule from "./trait/BridgeTrait";
import {
  BridgeOverlayTypes,
  OverlayBridgeType,
} from "../map/BridgeOverlayTypes";
import { OreOverlayTypes } from "../map/OreOverlayTypes";
import * as TiberiumTraitModule from "./trait/TiberiumTrait";
import * as TiberiumTreeTraitModule from "./trait/TiberiumTreeTrait";
import * as AutoRepairTraitModule from "./trait/AutoRepairTrait";
import * as VeteranTraitModule from "./trait/VeteranTrait";
import * as ArmedTraitModule from "./trait/ArmedTrait";
import * as SelfHealingTraitModule from "./trait/SelfHealingTrait";
import * as AmmoTraitModule from "./trait/AmmoTrait";
import * as DisguiseTraitModule from "./trait/DisguiseTrait";
import * as InvulnerableTraitModule from "./trait/InvulnerableTrait";
import * as WarpedOutTraitModule from "./trait/WarpedOutTrait";
import * as TntChargeTraitModule from "./trait/TntChargeTrait";
import * as MindControllableTraitModule from "./trait/MindControllableTrait";
import * as MindControllerTraitModule from "./trait/MindControllerTrait";
import * as LocomotorLiftTraitModule from "./trait/LocomotorLiftTrait";
import { PoweredUnitTrait } from "./trait/PoweredUnitTrait";
import { HouseSelfHealTrait } from "./trait/HouseSelfHealTrait";
import { DrainPowerTrait } from "./trait/DrainPowerTrait";
import * as TemporalTraitModule from "./trait/TemporalTrait";
import * as CloakableTraitModule from "./trait/CloakableTrait";
import * as AirSpawnTraitModule from "./trait/AirSpawnTrait";
import * as SpawnDebrisTraitModule from "./trait/SpawnDebrisTrait";
import * as DebrisModule from "./Debris";
import { DebrisRules } from "../rules/DebrisRules";
import { NotifyTick } from "./trait/interface/NotifyTick";
import * as SensorsTraitModule from "./trait/SensorsTrait";
import { GattlingTrait } from "./trait/GattlingTrait";
import { AirstrikeTrait } from "./trait/AirstrikeTrait";
import { SlaveMinerTrait } from "./trait/SlaveMinerTrait";
import type {
  ObjectFactoryBridges,
  ObjectFactoryTileOccupation,
  ObjectFactoryTiles,
} from './ObjectFactoryTypes';

interface ObjectFactoryPosition {
  subCell: number;
  setCenterOffset(offset: unknown): void;
}

interface ObjectFactoryTrait {}

interface ObjectFactoryTraits {
  add(trait: ObjectFactoryTrait): void;
  addToFront(trait: ObjectFactoryTrait): void;
  /** Accepts Notify* contract objects (symbol bags), matching {@link Traits.filter}. */
  filter(selector: object): ObjectFactoryTrait[];
}

/**
 * Rules duck for factory trait wiring. Techno checklist fields are optional so
 * {@link DebrisRules} / {@link ObjectArtRules} subclasses assign without castBridge.
 */
interface ObjectFactoryObjectRules extends Partial<ObjectArtRules> {
  airstrikeTeam?: number;
  ammo?: number;
  bombable?: boolean;
  canBeOccupied?: boolean;
  canDisguise?: boolean;
  canOccupyFire?: boolean;
  cloakable?: boolean;
  deployer?: boolean;
  firesPrimaryOnDeploy?: boolean;
  enslaves?: string;
  explodes?: boolean;
  immuneToPsionics?: boolean;
  initialAmmo?: number;
  isGattling?: boolean;
  maxDebris?: boolean | number;
  primary?: unknown;
  secondary?: unknown;
  selfHealing?: boolean;
  organic?: boolean;
  sensors?: boolean;
  spawns?: boolean;
  spawnsTiberium?: boolean;
  strength?: number;
  trainable?: boolean;
  weaponCount?: number;
  inviso?: boolean;
}

interface ObjectFactoryObject {
  airstrikeTrait?: ObjectFactoryTrait;
  armedTrait?: ObjectFactoryTrait;
  ammoTrait?: ObjectFactoryTrait;
  airSpawnTrait?: ObjectFactoryTrait;
  art: { toOverlay: boolean };
  attackTrait?: ObjectFactoryTrait;
  autoRepairTrait?: ObjectFactoryTrait;
  bridgeTrait?: ObjectFactoryTrait;
  cachedTraits: { tick: ObjectFactoryTrait[] };
  cloakableTrait?: ObjectFactoryTrait;
  deployerTrait?: ObjectFactoryTrait;
  disguiseTrait?: ObjectFactoryTrait;
  gattlingTrait?: ObjectFactoryTrait;
  healthTrait?: ObjectFactoryTrait;
  houseSelfHealTrait?: HouseSelfHealTrait;
  id: number;
  invulnerableTrait?: ObjectFactoryTrait;
  mindControllableTrait?: ObjectFactoryTrait;
  mindControllerTrait?: ObjectFactoryTrait;
  locomotorLiftTrait?: ObjectFactoryTrait;
  name: string;
  slaveMinerTrait?: ObjectFactoryTrait;
  position: ObjectFactoryPosition;
  poweredUnitTrait?: InstanceType<typeof PoweredUnitTrait>;
  primaryWeapon?: {
    warhead: { rules: { mindControl: boolean; isLocomotor?: boolean } };
    rules: { damage: number; infiniteMindControl?: boolean; drainWeapon?: boolean };
  };
  rules: ObjectFactoryObjectRules & { poweredUnit?: boolean };
  secondaryWeapon?: {
    warhead: { rules: { mindControl: boolean; isLocomotor?: boolean } };
    rules?: { drainWeapon?: boolean };
  };
  sensorsTrait?: ObjectFactoryTrait;
  temporalTrait?: ObjectFactoryTrait;
  tntChargeTrait?: InstanceType<typeof TntChargeTraitModule.TntChargeTrait>;
  traits: ObjectFactoryTraits;
  unitOrderTrait?: ObjectFactoryTrait;
  veteranTrait?: ObjectFactoryTrait;
  warpedOutTrait?: ObjectFactoryTrait;
  getFoundationCenterOffset(): unknown;
  isAircraft(): boolean;
  isBuilding(): boolean;
  isInfantry(): boolean;
  isOverlay(): boolean;
  isTechno(): boolean;
  isTerrain(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
}

export interface ObjectFactoryRules {
  audioVisual: { conditionRed: number; conditionYellow: number };
  combatDamage: {
    bridgeStrength: number;
    bunkerDamageMultiplier?: number;
    bunkerRofMultiplier?: number;
    bunkerWeaponRangeBonus?: number;
  };
  general: { cloakDelay: number; treeStrength: number; veteran: unknown };
  getAnimation(name: string): unknown;
  getIni(): { getOrCreateSection(name: string): unknown };
  getObject(name: string, type: number): ObjectFactoryObjectRules;
  getOverlayId(name: string): number;
  getProjectile(name: string): ObjectArtRules & { inviso: boolean };
  getTiberium(type: unknown): unknown;
  hasObject(name: string, type: number): boolean;
}

export type {
  ObjectFactoryBridges,
  ObjectFactoryTileOccupation,
  ObjectFactoryTiles,
} from './ObjectFactoryTypes';

type ObjectCreator = { factory(...args: unknown[]): ObjectFactoryObject };
type TraitConstructor = new (...args: unknown[]) => ObjectFactoryTrait;

const asCreator = (value: unknown): ObjectCreator => value as ObjectCreator;
const asTraitConstructor = (value: unknown): TraitConstructor =>
  value as TraitConstructor;

let __export_ObjectFactory: typeof i;
class i {
  tiles: ObjectFactoryTiles;
  tileOccupation: ObjectFactoryTileOccupation;
  bridges: ObjectFactoryBridges;
  nextObjectId: { value: number };

  constructor(
    tiles: ObjectFactoryTiles,
    tileOccupation: ObjectFactoryTileOccupation,
    bridges: ObjectFactoryBridges,
    nextObjectId: { value: number },
  ) {
    ((this.tiles = tiles),
      (this.tileOccupation = tileOccupation),
      (this.bridges = bridges),
      (this.nextObjectId = nextObjectId));
  }

  create(
    objectType: number,
    name: string,
    rules: ObjectFactoryRules,
    artRules: ObjectFactoryRules,
  ): ObjectFactoryObject {
    const Building = asCreator(BuildingModule.Building);
    const Terrain = asCreator(TerrainModule.Terrain);
    const Overlay = asCreator(OverlayModule.Overlay);
    const Smudge = asCreator(SmudgeModule.Smudge);
    const Infantry = asCreator(InfantryModule.Infantry);
    const Vehicle = asCreator(VehicleModule.Vehicle);
    const Aircraft = asCreator(AircraftModule.Aircraft);
    const Projectile = asCreator(ProjectileModule.Projectile);
    const Debris = asCreator(DebrisModule.Debris);
    let objectRules: ObjectFactoryObjectRules;
    let art: { toOverlay: boolean } | unknown;
    if (objectType === ObjectType.Debris) {
      objectRules = rules.hasObject(name, ObjectType.VoxelAnim)
        ? ((art = artRules.getObject(name, ObjectType.VoxelAnim)),
          rules.getObject(name, ObjectType.VoxelAnim))
        : ((art = artRules.getAnimation(name)),
          new DebrisRules(
            ObjectType.Debris,
            artRules.getIni().getOrCreateSection(name) as ConstructorParameters<
              typeof DebrisRules
            >[1],
          ));
    } else if (objectType === ObjectType.Projectile) {
      const projectileRules = rules.getProjectile(name);
      objectRules = projectileRules;
      art = projectileRules.inviso
        ? new ObjectArt(ObjectType.Projectile, projectileRules, new IniSection(name))
        : artRules.getProjectile(name);
    } else {
      ((objectRules = rules.getObject(name, objectType)),
        (art = artRules.getObject(name, objectType)));
    }
    let object: ObjectFactoryObject;
    switch (objectType) {
      case ObjectType.Building:
        object = Building.factory(
          name,
          objectRules,
          rules,
          art,
          this.tiles,
          this.bridges,
        );
        break;
      case ObjectType.Infantry:
        object = Infantry.factory(name, objectRules, art, this.tileOccupation);
        break;
      case ObjectType.Vehicle:
        object = Vehicle.factory(
          name,
          objectRules,
          art,
          rules,
          this.tileOccupation,
        );
        break;
      case ObjectType.Aircraft:
        object = Aircraft.factory(
          name,
          objectRules,
          art,
          rules,
          this.tileOccupation,
        );
        break;
      case ObjectType.Terrain:
        object = Terrain.factory(name, objectRules, art);
        break;
      case ObjectType.Overlay:
        object = Overlay.factory(name, objectRules, art);
        break;
      case ObjectType.Smudge:
        object = Smudge.factory(name, objectRules, art);
        break;
      case ObjectType.Projectile:
        object = Projectile.factory(
          name,
          objectRules,
          art,
          this.tileOccupation,
        );
        break;
      case ObjectType.Debris:
        object = Debris.factory(name, objectRules, art, this.tileOccupation);
        break;
      default:
        throw new Error("Not implemented");
    }
    ((object.id = this.nextObjectId.value++),
      (object.position = new ObjectPosition(
        this.tiles,
        this.tileOccupation as unknown as ConstructorParameters<typeof ObjectPosition>[1],
      )));
    object.isUnit()
      ? (object.position.subCell = 0)
      : object.isBuilding() &&
        object.position.setCenterOffset(object.getFoundationCenterOffset());
    const UnitOrderTrait = asTraitConstructor(
      UnitOrderTraitModule.UnitOrderTrait,
    );
    const AttackTrait = asTraitConstructor(AttackTraitModule.AttackTrait);
    const DeployerTrait = asTraitConstructor(DeployerTraitModule.DeployerTrait);
    const HealthTrait = asTraitConstructor(HealthTraitModule.HealthTrait);
    const BridgeTrait = asTraitConstructor(BridgeTraitModule.BridgeTrait);
    const TiberiumTrait = asTraitConstructor(TiberiumTraitModule.TiberiumTrait);
    const TiberiumTreeTrait = asTraitConstructor(
      TiberiumTreeTraitModule.TiberiumTreeTrait,
    );
    const AutoRepairTrait = asTraitConstructor(
      AutoRepairTraitModule.AutoRepairTrait,
    );
    const VeteranTrait = asTraitConstructor(VeteranTraitModule.VeteranTrait);
    const ArmedTrait = asTraitConstructor(ArmedTraitModule.ArmedTrait);
    const SelfHealingTrait = asTraitConstructor(
      SelfHealingTraitModule.SelfHealingTrait,
    );
    const AmmoTrait = asTraitConstructor(AmmoTraitModule.AmmoTrait);
    const DisguiseTrait = asTraitConstructor(DisguiseTraitModule.DisguiseTrait);
    const InvulnerableTrait = asTraitConstructor(
      InvulnerableTraitModule.InvulnerableTrait,
    );
    const WarpedOutTrait = asTraitConstructor(
      WarpedOutTraitModule.WarpedOutTrait,
    );
    const TntChargeTrait = TntChargeTraitModule.TntChargeTrait;
    const MindControllableTrait = asTraitConstructor(
      MindControllableTraitModule.MindControllableTrait,
    );
    const MindControllerTrait = asTraitConstructor(
      MindControllerTraitModule.MindControllerTrait,
    );
    const LocomotorLiftTrait = asTraitConstructor(
      LocomotorLiftTraitModule.LocomotorLiftTrait,
    );
    const TemporalTrait = asTraitConstructor(TemporalTraitModule.TemporalTrait);
    const CloakableTrait = asTraitConstructor(
      CloakableTraitModule.CloakableTrait,
    );
    const AirSpawnTrait = asTraitConstructor(AirSpawnTraitModule.AirSpawnTrait);
    const SpawnDebrisTrait = asTraitConstructor(
      SpawnDebrisTraitModule.SpawnDebrisTrait,
    );
    const SensorsTrait = asTraitConstructor(SensorsTraitModule.SensorsTrait);
    if (object.isTechno()) {
      const yuriOccupyFireBuilding =
        object.isBuilding() &&
        object.rules.canBeOccupied &&
        object.rules.canOccupyFire;
      if (
        object.rules.primary ||
        object.rules.secondary ||
        object.rules.weaponCount ||
        object.rules.explodes ||
        yuriOccupyFireBuilding
      )
        ((object.armedTrait = new ArmedTrait(object, rules)),
          object.traits.add(object.armedTrait));
      if (object.rules.isGattling && (object.rules.weaponCount ?? 0) > 1) {
        const gattlingTrait = new GattlingTrait();
        object.gattlingTrait = gattlingTrait;
        object.traits.add(gattlingTrait);
      }
      if (object.rules.enslaves) {
        const slaveMinerTrait = new SlaveMinerTrait();
        object.slaveMinerTrait = slaveMinerTrait;
        object.traits.add(slaveMinerTrait);
      }
      if (-1 !== object.rules.ammo)
        ((object.ammoTrait = new AmmoTrait(
          object.rules.ammo,
          -1 !== object.rules.initialAmmo
            ? object.rules.initialAmmo
            : undefined,
        )),
          object.traits.add(object.ammoTrait));
      ((object.unitOrderTrait = new UnitOrderTrait(object)),
        object.traits.addToFront(object.unitOrderTrait));
      if (object.primaryWeapon || object.secondaryWeapon || yuriOccupyFireBuilding)
        ((object.attackTrait = new AttackTrait(
          this.tiles,
          this.tileOccupation,
        )),
          object.traits.add(object.attackTrait));
      if ((object.rules.airstrikeTeam ?? 0) > 0) {
        object.airstrikeTrait = new AirstrikeTrait();
        object.traits.add(object.airstrikeTrait);
      }
      if ((object.isInfantry() || object.isVehicle()) && object.rules.deployer && !object.rules.firesPrimaryOnDeploy)
        ((object.deployerTrait = new DeployerTrait(object)),
          object.traits.add(object.deployerTrait));
      if (
        (object.isInfantry() || object.isVehicle()) &&
        object.rules.canDisguise
      )
        ((object.disguiseTrait = new DisguiseTrait()),
          object.traits.add(object.disguiseTrait));
      if (object.rules.cloakable)
        ((object.cloakableTrait = new CloakableTrait(
          object,
          rules.general.cloakDelay,
        )),
          object.traits.add(object.cloakableTrait));
      if (object.rules.sensors)
        ((object.sensorsTrait = new SensorsTrait()),
          object.traits.add(object.sensorsTrait));
      ((object.autoRepairTrait = new AutoRepairTrait(!object.isBuilding())),
        object.traits.add(object.autoRepairTrait));
      // Trainable controls organic XP gain, not whether a scenario may assign
      // a fixed rank.  RA2 campaign TeamTypes deliberately spawn otherwise
      // non-trainable units (for example ALL08 engineers) as elite.
      if (object.rules.trainable)
        ((object.veteranTrait = new VeteranTrait(
          object,
          rules.general.veteran,
        )),
          object.traits.add(object.veteranTrait));
      else if (object.isUnit())
        object.veteranTrait = new VeteranTrait(
          object,
          rules.general.veteran,
        );
      if (object.rules.selfHealing) object.traits.add(new SelfHealingTrait());
      if (object.isInfantry() || object.isVehicle()) {
        const arm = object.isInfantry() || object.rules.organic ? 'infantry' : 'units';
        object.houseSelfHealTrait = new HouseSelfHealTrait(arm);
        object.traits.add(object.houseSelfHealTrait);
      }
      ((object.invulnerableTrait = new InvulnerableTrait()),
        object.traits.add(object.invulnerableTrait));
      ((object.warpedOutTrait = new WarpedOutTrait(object)),
        object.traits.add(object.warpedOutTrait));
      ((object.temporalTrait = new TemporalTrait(object)),
        object.traits.add(object.temporalTrait));
      ((object.locomotorLiftTrait = new LocomotorLiftTrait(object)),
        object.traits.add(object.locomotorLiftTrait));
      if (object.rules.bombable && !object.art.toOverlay)
        ((object.tntChargeTrait = new TntChargeTrait()),
          object.traits.add(object.tntChargeTrait));
      if (!object.rules.immuneToPsionics)
        ((object.mindControllableTrait = new MindControllableTrait(object)),
          object.traits.add(object.mindControllableTrait));
      // The native manager is created from rookie weapon slot zero.
      const primary = object.primaryWeapon;
      if (primary?.warhead.rules.mindControl) {
        const maxCapacity = primary.rules.damage;
        const infinite = !!primary.rules.infiniteMindControl;
        ((object.mindControllerTrait = new MindControllerTrait(
          object,
          maxCapacity,
          infinite,
        )),
          object.traits.add(object.mindControllerTrait));
      }
      if (object.isVehicle() && object.rules.poweredUnit) {
        object.poweredUnitTrait = new PoweredUnitTrait();
        object.traits.add(object.poweredUnitTrait);
      }
      if (
        [object.primaryWeapon, object.secondaryWeapon].some(
          (weapon) => weapon?.rules.drainWeapon,
        )
      ) {
        const drainPowerTrait = new DrainPowerTrait();
        (object as { drainPowerTrait?: DrainPowerTrait }).drainPowerTrait = drainPowerTrait;
        object.traits.add(drainPowerTrait);
      }
      if (object.rules.spawns)
        ((object.airSpawnTrait = new AirSpawnTrait()),
          object.traits.add(object.airSpawnTrait));
      if (object.rules.maxDebris) object.traits.add(new SpawnDebrisTrait());
    }
    let bridge = false;
    if (object.isTechno() || object.isOverlay() || object.isTerrain()) {
      bridge =
        object.isOverlay() &&
        BridgeOverlayTypes.isBridge(rules.getOverlayId(object.name));
      let strength = object.rules.strength;
      (!strength &&
        object.isTerrain() &&
        (strength = rules.general.treeStrength),
        bridge && (strength = rules.combatDamage.bridgeStrength));
      if (strength || object.isTechno())
        ((object.healthTrait = new HealthTrait(
          strength,
          object,
          rules.audioVisual.conditionYellow,
          rules.audioVisual.conditionRed,
        )),
          object.traits.add(object.healthTrait));
      if (object.isOverlay() && bridge) {
        ((object.bridgeTrait = new BridgeTrait(this.bridges)),
          object.traits.add(object.bridgeTrait));
        if (
          BridgeOverlayTypes.getOverlayBridgeType(
            rules.getOverlayId(object.name),
          ) === OverlayBridgeType.Concrete
        )
          object.traits.add(new SpawnDebrisTrait());
      }
    }
    if (object.isOverlay()) {
      const tiberiumType = OreOverlayTypes.getOverlayTibType(
        rules.getOverlayId(object.name),
      );
      tiberiumType !== undefined &&
        object.traits.add(
          new TiberiumTrait(object, rules.getTiberium(tiberiumType)),
        );
    }
    if (object.isTerrain() && object.rules.spawnsTiberium)
      object.traits.add(new TiberiumTreeTrait(object.rules));
    object.cachedTraits.tick.push(...object.traits.filter(NotifyTick));
    return object;
  }
}
__export_ObjectFactory = i;
export { __export_ObjectFactory as ObjectFactory };
