import { ObjectType } from '../../engine/type/ObjectType';
import { fnv32a } from '../../util/math';
import type { StockSecretProduction } from '../player/production/StockSecretLab';
import { GarrisonTrait } from './trait/GarrisonTrait';
import * as TransportTraitModule from './trait/TransportTrait';
import * as TurretTraitModule from './trait/TurretTrait';
import * as TechnoRulesModule from '../rules/TechnoRules';
import * as BuildStatusChangeEventModule from '../event/BuildStatusChangeEvent';
import { PoweredTrait } from './trait/PoweredTrait';
import * as FactoryTraitModule from './trait/FactoryTrait';
import { DockTrait, type DockTiles } from './trait/DockTrait';
import type { DockOffset } from './trait/DockTypes';
import * as FreeUnitTraitModule from './trait/FreeUnitTrait';
import { Techno, type TechnoObject, type TechnoRuleValues } from './Techno';
import type { GameObjectPosition } from './GameObject';
import * as CrewedTraitModule from './trait/CrewedTrait';
import { CabHutTrait } from './trait/CabHutTrait';
import * as OilDerrickTraitModule from './trait/OilDerrickTrait';
import * as WallTraitModule from './trait/WallTrait';
import { Coords } from '../Coords';
import { OverpoweredTrait } from './trait/OverpoweredTrait';
import * as UnitRepairTraitModule from './trait/UnitRepairTrait';
import * as RallyTraitModule from './trait/RallyTrait';
import * as C4ChargeTraitModule from './trait/C4ChargeTrait';
import * as HelipadTraitModule from './trait/HelipadTrait';
import * as UnitReloadTraitModule from './trait/UnitReloadTrait';
import * as WaitForBuildUpTaskModule from './task/WaitForBuildUpTask';
import * as SuperWeaponTraitModule from './trait/SuperWeaponTrait';
import * as GapGeneratorTraitModule from './trait/GapGeneratorTrait';
import * as PsychicDetectorTraitModule from './trait/PsychicDetectorTrait';
import * as HospitalTraitModule from './trait/HospitalTrait';
import { Vector2 } from '../math/Vector2';
import * as DelayedKillTraitModule from './trait/DelayedKillTrait';
import { NotifyBuildStatus } from './trait/interface/NotifyBuildStatus';
import * as SecureProgressTraitModule from './trait/SecureProgressTrait';
import type { MapTilePosition3d } from '../map/TileTypes';
import type { NeutralPlayer } from '../EconomyTypes';
import type { PowerLevel } from '../player/trait/PowerTrait';
import type { TileFoundation } from '../map/tileFinder/TileFinderTypes';
import type { BridgeManager } from '../map/BridgeTypes';
import { GateTrait } from './trait/GateTrait';
import { TankBunkerTrait } from './trait/TankBunkerTrait';
import { ZoneType } from './unit/ZoneType';
import type { IniSection } from '../../data/IniSection';
import type { GameArt } from '../GameContracts';
import { GameSpeed } from '../GameSpeed';

import { BuildStatus } from './BuildStatus';
export { BuildStatus };

export type BuildingRuleValues = TechnoRuleValues &
  Pick<
    InstanceType<typeof TechnoRulesModule.TechnoRules>,
    | 'canBeOccupied'
    | 'canOccupyFire'
    | 'techLevel'
    | 'maxNumberOccupants'
    | 'passengers'
    | 'infantryAbsorb'
    | 'unitAbsorb'
    | 'sizeLimit'
    | 'extraPower'
    | 'factoryPlant'
    | 'infantryCostBonus'
    | 'unitsCostBonus'
    | 'aircraftCostBonus'
    | 'buildingsCostBonus'
    | 'defencesCostBonus'
    | 'bunker'
    | 'powersUnit'
    | 'capturable'
    | 'needsEngineer'
    | 'produceCashStartup'
    | 'produceCashAmount'
    | 'canC4'
    | 'wall'
    | 'eligibleForDelayKill'
    | 'bridgeRepairHut'
    | 'crewed'
    | 'turret'
    | 'overpowerable'
    | 'powered'
    | 'power'
    | 'factory'
    | 'cloning'
    | 'superWeapon'
    | 'numberOfDocks'
    | 'helipad'
    | 'unitRepair'
    | 'unitReload'
    | 'hospital'
    | 'freeUnit'
    | 'gapGenerator'
    | 'gapRadiusInCells'
    | 'psychicDetectionRadius'
    | 'naval'
    | 'gate'
    | 'gateCloseDelay'
    | 'deployTime'
  >;

export interface BuildingFoundation {
  width: number;
  height: number;
}

export interface BuildingArt {
  art?: IniSection;
  foundation: BuildingFoundation;
  dockingOffsets: DockOffset[];
  gateStages: number;
}

export interface BuildingRuntime {
  currentTick: number;
  rules: { general: { buildupTime: number }; audioVisual?: { conditionYellow?: number } };
  art?: Pick<GameArt, 'getAnimation'>;
  events: { dispatch(event: unknown): void };
}

export interface BuildingFactoryContext {
  audioVisual: { conditionRed: number };
  general: { engineerTechSecureTime: number };
  combatDamage: {
    bunkerDamageMultiplier?: number;
    bunkerRofMultiplier?: number;
    bunkerWeaponRangeBonus?: number;
  };
}

export interface BuildingStatusListener {
  [key: symbol]: (previousStatus: BuildStatus, building: BuildingObject, game: BuildingRuntime) => void;
}

export interface BuildingTraitCollection {
  add(trait: unknown): void;
  filter<Trait>(notification: typeof NotifyBuildStatus): Trait[];
  getAll(): unknown[];
  dispose(): void;
}

export interface BuildingObject extends TechnoObject<BuildingRuleValues, BuildingArt, BuildingRuntime> {
  rules: BuildingRuleValues;
  art: BuildingArt;
  traits: BuildingTraitCollection;
  owner: NeutralPlayer & { powerTrait?: { level: PowerLevel }; buildings?: Iterable<{ helipadTrait?: unknown; dockTrait?: { getAvailableDockCount(): number } }> };
  healthTrait: { health: number };
  tile: MapTilePosition3d | undefined;
  position: GameObjectPosition<MapTilePosition3d | undefined>;
  direction: number;
  /** Required by TransportTrait (bio-reactor passengers); buildings are never on bridges. */
  onBridge: boolean;
  zone: ZoneType;
  showWeaponRange: boolean;
  unitOrderTrait: { hasTasks(): boolean; addTask(task: unknown): void; getCurrentTask(): unknown };
  attackTrait?: { setDisabled(disabled: boolean): void };
  poweredTrait?: Pick<InstanceType<typeof PoweredTrait>, 'isPoweredOn'>;
  overpoweredTrait?: Pick<InstanceType<typeof OverpoweredTrait>, 'hasChargersToPowerOn'>;
  primaryWeapon?: unknown;
  secondaryWeapon?: unknown;
  buildStatus: BuildStatus;
  stockSecretProduction?: StockSecretProduction;
  grindingAnimation?: { startTick: number; endTick: number };
  setInitialBuildStatus(status: BuildStatus): void;
  setBuildStatus(status: BuildStatus, game: BuildingRuntime): void;
  getFoundation(): BuildingFoundation & TileFoundation;
  getUiName(): string;
}

let __export_Building: typeof B;
class B extends Techno<BuildingRuleValues, BuildingArt, BuildingRuntime, MapTilePosition3d> implements BuildingObject {
  grindingAnimation?: BuildingObject['grindingAnimation'];
  declare owner: BuildingObject['owner'];
  declare healthTrait: BuildingObject['healthTrait'];
  declare unitOrderTrait: BuildingObject['unitOrderTrait'];
  declare attackTrait: BuildingObject['attackTrait'];
  declare rules: BuildingRuleValues;
  declare art: BuildingArt;
  declare traits: BuildingTraitCollection;
  direction: number;
  onBridge: boolean;
  zone: ZoneType;
  showWeaponRange: boolean;
  stockSecretProduction?: StockSecretProduction;
  private _buildStatus: BuildStatus;
  lastBuildStatus: BuildStatus;
  garrisonTrait: InstanceType<typeof GarrisonTrait> | undefined;
  transportTrait: InstanceType<typeof TransportTraitModule.TransportTrait> | undefined;
  secureProgressTrait: InstanceType<typeof SecureProgressTraitModule.SecureProgressTrait> | undefined;
  c4ChargeTrait: InstanceType<typeof C4ChargeTraitModule.C4ChargeTrait> | undefined;
  delayedKillTrait: InstanceType<typeof DelayedKillTraitModule.DelayedKillTrait> | undefined;
  cabHutTrait: InstanceType<typeof CabHutTrait> | undefined;
  crewedTrait: InstanceType<typeof CrewedTraitModule.CrewedTrait> | undefined;
  turretTrait: InstanceType<typeof TurretTraitModule.TurretTrait> | undefined;
  overpoweredTrait: InstanceType<typeof OverpoweredTrait> | undefined;
  poweredTrait: InstanceType<typeof PoweredTrait> | undefined;
  factoryTrait: InstanceType<typeof FactoryTraitModule.FactoryTrait> | undefined;
  superWeaponTrait: InstanceType<typeof SuperWeaponTraitModule.SuperWeaponTrait> | undefined;
  dockTrait: InstanceType<typeof DockTrait> | undefined;
  tankBunkerTrait: InstanceType<typeof TankBunkerTrait> | undefined;
  helipadTrait: InstanceType<typeof HelipadTraitModule.HelipadTrait> | undefined;
  unitRepairTrait: InstanceType<typeof UnitRepairTraitModule.UnitRepairTrait> | undefined;
  unitReloadTrait: InstanceType<typeof UnitReloadTraitModule.UnitReloadTrait> | undefined;
  hospitalTrait: InstanceType<typeof HospitalTraitModule.HospitalTrait> | undefined;
  rallyTrait: InstanceType<typeof RallyTraitModule.RallyTrait> | undefined;
  wallTrait: InstanceType<typeof WallTraitModule.WallTrait> | undefined;
  gapGeneratorTrait: InstanceType<typeof GapGeneratorTraitModule.GapGeneratorTrait> | undefined;
  psychicDetectorTrait: InstanceType<typeof PsychicDetectorTraitModule.PsychicDetectorTrait> | undefined;
  gateTrait: InstanceType<typeof GateTrait> | undefined;
  freeUnitTrait: InstanceType<typeof FreeUnitTraitModule.FreeUnitTrait> | undefined;

  get buildStatus(): BuildStatus {
    return this._buildStatus;
  }

  startGrindingAnimation(game: BuildingRuntime): void {
    // Native swaps out the ActiveAnim slot once. Further entries play their
    // own sound but leave the running SpecialAnim in place.
    if (this.grindingAnimation && game.currentTick < this.grindingAnimation.endTick) return;
    const buildingArt = this.art.art;
    if (!buildingArt?.getString('ActiveAnim')) return;
    const damaged = this.healthTrait.health <= 100 * (game.rules.audioVisual?.conditionYellow ?? 0.5);
    const name = (damaged && buildingArt.getString('SpecialAnimDamaged')) || buildingArt.getString('SpecialAnim');
    const art = name && game.art?.getAnimation?.(name)?.art;
    if (!art) return;

    const start = art.getNumber('Start');
    const loopStart = art.getNumber('LoopStart');
    const loopEnd = art.getNumber('LoopEnd', art.getNumber('End', start) + 1);
    const loops = art.getNumber('LoopCount', 1);
    const baseRate = 60 * GameSpeed.BASE_TICKS_PER_SECOND;
    const rate = art.getNumber('Rate', baseRate);
    const frames = Math.max(1, loopEnd - start) + Math.max(0, loops - 1) * Math.max(1, loopEnd - loopStart);
    const duration = loops === -1 ? Infinity : Math.ceil(frames * baseRate / Math.max(1, rate));
    this.grindingAnimation = { startTick: game.currentTick, endTick: game.currentTick + duration };
  }

  static factory(
    this: new (name: string, rules: BuildingRuleValues, art: BuildingArt) => B,
    e: string,
    t: BuildingRuleValues,
    i: BuildingFactoryContext,
    r: BuildingArt,
    s: DockTiles,
    a: BridgeManager,
  ): B {
    const n = new this(e, t, r);
    return (
      t.canBeOccupied &&
        ((n.garrisonTrait = new GarrisonTrait(n, i.audioVisual.conditionRed, t.maxNumberOccupants)),
        n.traits.add(n.garrisonTrait)),
      t.passengers > 0 &&
        ((n.transportTrait = new TransportTraitModule.TransportTrait(n)),
        n.traits.add(n.transportTrait)),
      t.capturable &&
        t.needsEngineer &&
        (0 < t.produceCashStartup || 0 < t.produceCashAmount) &&
        ((n.secureProgressTrait = new (SecureProgressTraitModule.SecureProgressTrait as new (time: number) => InstanceType<typeof SecureProgressTraitModule.SecureProgressTrait>)(i.general.engineerTechSecureTime)),
        n.traits.add(n.secureProgressTrait)),
      t.canC4 &&
        !t.wall &&
        ((n.c4ChargeTrait = new (C4ChargeTraitModule.C4ChargeTrait as new () => InstanceType<typeof C4ChargeTraitModule.C4ChargeTrait>)()),
        n.traits.add(n.c4ChargeTrait)),
      t.eligibleForDelayKill &&
        ((n.delayedKillTrait = new (DelayedKillTraitModule.DelayedKillTrait as new () => InstanceType<typeof DelayedKillTraitModule.DelayedKillTrait>)()),
        n.traits.add(n.delayedKillTrait)),
      t.bridgeRepairHut &&
        ((n.cabHutTrait = new CabHutTrait(n, a)),
        n.traits.add(n.cabHutTrait)),
      t.crewed &&
        ((n.crewedTrait = new (CrewedTraitModule.CrewedTrait as new () => InstanceType<typeof CrewedTraitModule.CrewedTrait>)()),
        n.traits.add(n.crewedTrait)),
      t.turret &&
        ((n.turretTrait = new (TurretTraitModule.TurretTrait as new () => InstanceType<typeof TurretTraitModule.TurretTrait>)()),
        n.traits.add(n.turretTrait)),
      t.overpowerable &&
        ((n.overpoweredTrait = new OverpoweredTrait(n)),
        n.traits.add(n.overpoweredTrait)),
      ((t.powered && 0 !== t.power) || t.needsEngineer) &&
        ((n.poweredTrait = new PoweredTrait(n)),
        n.traits.add(n.poweredTrait)),
      (t.factory || t.cloning) &&
        ((n.factoryTrait = new (FactoryTraitModule.FactoryTrait as new (type: unknown, cloning: boolean) => InstanceType<typeof FactoryTraitModule.FactoryTrait>)(
          t.cloning ? TechnoRulesModule.FactoryType.InfantryType : t.factory,
          t.cloning,
        )),
        n.traits.add(n.factoryTrait)),
      t.superWeapon &&
        ((n.superWeaponTrait = new (SuperWeaponTraitModule.SuperWeaponTrait as new (name: string) => InstanceType<typeof SuperWeaponTraitModule.SuperWeaponTrait>)(t.superWeapon)),
        n.traits.add(n.superWeaponTrait)),
      t.numberOfDocks &&
        ((n.dockTrait = new DockTrait(n, s, t.numberOfDocks, r.dockingOffsets)),
        n.traits.add(n.dockTrait),
        t.helipad &&
          ((n.helipadTrait = new (HelipadTraitModule.HelipadTrait as new () => InstanceType<typeof HelipadTraitModule.HelipadTrait>)()),
          n.traits.add(n.helipadTrait)),
        (t.unitRepair || t.unitReload) &&
          ((n.unitRepairTrait = new (UnitRepairTraitModule.UnitRepairTrait as new () => InstanceType<typeof UnitRepairTraitModule.UnitRepairTrait>)()),
          n.traits.add(n.unitRepairTrait)),
        t.unitReload &&
          ((n.unitReloadTrait = new (UnitReloadTraitModule.UnitReloadTrait as new () => InstanceType<typeof UnitReloadTraitModule.UnitReloadTrait>)()),
          n.traits.add(n.unitReloadTrait))),
      t.bunker &&
        ((n.tankBunkerTrait = new TankBunkerTrait(n, i.combatDamage)),
        n.traits.add(n.tankBunkerTrait)),
      t.hospital &&
        ((n.hospitalTrait = new (HospitalTraitModule.HospitalTrait as new () => InstanceType<typeof HospitalTraitModule.HospitalTrait>)()),
        n.traits.add(n.hospitalTrait)),
      (t.factory || t.cloning || t.numberOfDocks) &&
        ((n.rallyTrait = new (RallyTraitModule.RallyTrait as new () => InstanceType<typeof RallyTraitModule.RallyTrait>)()),
        n.traits.add(n.rallyTrait)),
      t.freeUnit &&
        ((n.freeUnitTrait = new (FreeUnitTraitModule.FreeUnitTrait as new () => InstanceType<typeof FreeUnitTraitModule.FreeUnitTrait>)()),
        n.traits.add(n.freeUnitTrait)),
      t.produceCashStartup &&
        n.traits.add(new (OilDerrickTraitModule.OilDerrickTrait as new () => InstanceType<typeof OilDerrickTraitModule.OilDerrickTrait>)()),
      t.wall &&
        ((n.wallTrait = new (WallTraitModule.WallTrait as new () => InstanceType<typeof WallTraitModule.WallTrait>)()),
        n.traits.add(n.wallTrait)),
      t.gapGenerator &&
        ((n.gapGeneratorTrait = new (GapGeneratorTraitModule.GapGeneratorTrait as new (radiusTiles: number) => InstanceType<typeof GapGeneratorTraitModule.GapGeneratorTrait>)(t.gapRadiusInCells)),
        n.traits.add(n.gapGeneratorTrait)),
      t.psychicDetectionRadius &&
        ((n.psychicDetectorTrait = new (PsychicDetectorTraitModule.PsychicDetectorTrait as new (radiusTiles: number) => InstanceType<typeof PsychicDetectorTraitModule.PsychicDetectorTrait>)(t.psychicDetectionRadius)),
        n.traits.add(n.psychicDetectorTrait)),
      t.gate &&
        ((n.gateTrait = new GateTrait(n)),
        n.traits.add(n.gateTrait)),
      n
    );
  }

  constructor(e: string, t: BuildingRuleValues, i: BuildingArt) {
    (super(ObjectType.Building, e, t, i),
      (this.showWeaponRange = false),
      (this.direction = 0),
      (this.onBridge = false),
      (this.zone = ZoneType.Ground),
      (this._buildStatus = BuildStatus.BuildUp),
      (this.lastBuildStatus = this.buildStatus),
      (this.gateTrait = void 0),
      (this.freeUnitTrait = void 0));
  }

  isBuilding(): boolean {
    return true;
  }

  override getHash(): number {
    const hash = super.getHash();
    const reward = this.stockSecretProduction;
    return reward ? fnv32a([hash, reward.type, ...Array.from(reward.name, letter => letter.charCodeAt(0))]) : hash;
  }

  getFoundation(): BuildingFoundation {
    return this.art.foundation;
  }

  getFoundationCenterOffset(): Vector2 {
    const foundation = this.getFoundation();
    return new Vector2(
      (foundation.width / 2) * Coords.LEPTONS_PER_TILE,
      (foundation.height / 2) * Coords.LEPTONS_PER_TILE,
    );
  }

  update(e: BuildingRuntime): void {
    (this.buildStatus !== BuildStatus.BuildUp ||
      this.unitOrderTrait.hasTasks() ||
      this.unitOrderTrait.addTask(
        new (WaitForBuildUpTaskModule.WaitForBuildUpTask as new (minutes: number, game: BuildingRuntime) => unknown)(
          e.rules.general.buildupTime,
          e,
        ),
      ),
      this.attackTrait?.setDisabled(this.buildStatus !== BuildStatus.Ready || (!!this.poweredTrait && !this.poweredTrait.isPoweredOn())),
      super.update(e));
  }

  setBuildStatus(e: BuildStatus, t: BuildingRuntime): void {
    this._buildStatus = e;
    const previousStatus = this.lastBuildStatus;
    this.buildStatus !== previousStatus &&
      ((this.lastBuildStatus = this.buildStatus),
      this.traits
        .filter<BuildingStatusListener>(NotifyBuildStatus)
        .forEach((listener) => listener[NotifyBuildStatus.onStatusChange](previousStatus, this, t)),
      t.events.dispatch(new BuildStatusChangeEventModule.BuildStatusChangeEvent(this, this.buildStatus)));
  }

  /**
   * Restore a serialized/preplaced building state without replaying the
   * construction-complete transition. RA2 suppresses BuildingType.FreeUnit
   * while Scenario INI objects are being placed; only buildings genuinely
   * constructed during play should notify BuildUp -> Ready listeners.
   */
  setInitialBuildStatus(status: BuildStatus): void {
    this._buildStatus = status;
    this.lastBuildStatus = status;
  }
}
__export_Building = B;
export { __export_Building as Building };
