import { RadarRules } from './general/RadarRules';
import { RepairRules } from './general/RepairRules';
import { VeteranRules } from './general/VeteranRules';
import { CrewRules } from './general/CrewRules';
import { PrismRules } from './general/PrismRules';
import { ThreatRules } from './general/ThreatRules';
import { ParadropRules } from './general/ParadropRules';
import { LightningStormRules } from './general/LightningStormRules';
import { V3RocketRules } from './general/V3RocketRules';
import { DMislRules } from './general/DMislRules';
import { CMislRules } from './general/CMislRules';
import { findMissileFamily } from './general/MissileRules';
import { HoverRules } from './general/HoverRules';
import { clamp } from '../../util/math';
import { readNativeFloat } from '../ai/NativeHouseDifficulty';
import type { IniSection } from '../../data/IniSection';

export enum PrereqCategory {
  Power,
  Factory,
  Barracks,
  Radar,
  Tech,
  Proc,
}

const prerequisiteKeyByCategory = new Map<PrereqCategory, string>()
  .set(PrereqCategory.Power, 'PrerequisitePower')
  .set(PrereqCategory.Factory, 'PrerequisiteFactory')
  .set(PrereqCategory.Barracks, 'PrerequisiteBarracks')
  .set(PrereqCategory.Radar, 'PrerequisiteRadar')
  .set(PrereqCategory.Tech, 'PrerequisiteTech')
  .set(PrereqCategory.Proc, 'PrerequisiteProc');

export type GeneralMissileRules = InstanceType<typeof V3RocketRules> | InstanceType<typeof DMislRules> | CMislRules;

export interface GeneralRulesValues {
  aiAutoDeployFrameDelay: number[];
  aiMinorSuperReadyPercent: number;
  aircraftFogReveal: number;
  alliedDisguise: string;
  baseUnit: string[];
  bridgeVoxelMax: number;
  buildSpeed: number;
  buildupTime: number;
  /** YR Genetic Mutator replacement infantry type. */
  brute: string;
  animToInfantry: string[];
  ionBlast: string;
  mutateExplosion: boolean;
  /** Side power-plant type names from [General] (AI / construction helpers). */
  gdiPowerPlant: string;
  nodRegularPower: string;
  nodAdvancedPower: string;
  thirdPowerPlant: string;
  /** Flyby path extension ([General] CameraRange). */
  cameraRange: number;
  chronoDelay: number;
  /** YR Force Shield duration in frames ([General] ForceShieldDuration). */
  forceShieldDuration: number;
  forceShieldBlackoutDuration: number;
  /** YR Force Shield effect radius in cells. */
  forceShieldRadius: number;
  /** YR Psychic Dominator capture radius in cells. */
  dominatorCaptureRange: number;
  dominatorDamage: number;
  dominatorWarhead: string;
  dominatorFirstAnim: string;
  dominatorSecondAnim: string;
  dominatorFireAtPercentage: number;
  chronoDistanceFactor: number;
  chronoHarvTooFarDistance: number;
  chronoMinimumDelay: number;
  chronoRangeMinimum: number;
  chronoTrigger: boolean;
  cliffBackImpassability: number;
  cloakDelay: number;
  cloakingStages: number;
  closeEnough: number;
  crew: InstanceType<typeof CrewRules>;
  defaultMirageDisguises: string[];
  dMisl: InstanceType<typeof DMislRules>;
  cMisl: CMislRules;
  dropPodWeapon: string;
  engineer: string;
  engineerAlwaysCaptureTech: boolean;
  engineerCaptureDelay: number;
  engineerCaptureLevel: number;
  engineerDamage: number;
  engineerTechSecureTime: number;
  flightLevel: number;
  guardAreaTargetingDelay: number;
  harvesterTooFarDistance: number;
  harvesterUnit: string[];
  hover: InstanceType<typeof HoverRules>;
  infantryBlinkDisguiseTime: number;
  lightningStorm: InstanceType<typeof LightningStormRules>;
  lowPowerPenaltyModifier: number;
  maxLowPowerProductionSpeed: number;
  maximumCheerRate: number;
  maximumQueuedObjects: number;
  maxWaypointPathLength: number;
  minLowPowerProductionSpeed: number;
  multipleFactory: number;
  normalTargetingDelay: number;
  padAircraft: string[];
  parachuteMaxFallRate: number;
  paradrop: InstanceType<typeof ParadropRules>;
  prism: InstanceType<typeof PrismRules>;
  purifierBonus: number;
  aiVirtualPurifiers: number[];
  /** YR Psychic Reveal radius (defaults toward RevealTriggerRadius). */
  psychicRevealRadius: number;
  radar: InstanceType<typeof RadarRules>;
  refundPercent: number;
  repair: InstanceType<typeof RepairRules>;
  returnStructures: boolean;
  revealTriggerRadius: number;
  shipSinkingWeight: number;
  sovietDisguise: string;
  spyMoneyStealPercent: number;
  spyPowerBlackout: number;
  technician: string;
  thirdDisguise: string;
  threat: InstanceType<typeof ThreatRules>;
  treeStrength: number;
  unitsUnsellable: boolean;
  v3Rocket: InstanceType<typeof V3RocketRules>;
  veteran: InstanceType<typeof VeteranRules>;
  wallBuildSpeedCoefficient: number;
}

export class GeneralRules implements GeneralRulesValues {
  constructor(private readonly usesYuriRadarEvents = false) {}

  aiAutoDeployFrameDelay!: number[];
  aiMinorSuperReadyPercent!: number;
  aircraftFogReveal!: number;
  alliedDisguise!: string;
  baseUnit!: string[];
  bridgeVoxelMax!: number;
  buildSpeed!: number;
  buildupTime!: number;
  brute!: string;
  animToInfantry!: string[];
  ionBlast!: string;
  mutateExplosion!: boolean;
  gdiPowerPlant!: string;
  nodRegularPower!: string;
  nodAdvancedPower!: string;
  thirdPowerPlant!: string;
  cameraRange!: number;
  chronoDelay!: number;
  forceShieldDuration!: number;
  forceShieldBlackoutDuration!: number;
  forceShieldRadius!: number;
  dominatorCaptureRange!: number;
  dominatorDamage!: number;
  dominatorWarhead!: string;
  dominatorFirstAnim!: string;
  dominatorSecondAnim!: string;
  dominatorFireAtPercentage!: number;
  chronoDistanceFactor!: number;
  chronoHarvTooFarDistance!: number;
  chronoMinimumDelay!: number;
  chronoRangeMinimum!: number;
  chronoTrigger!: boolean;
  cliffBackImpassability!: number;
  cloakDelay!: number;
  cloakingStages!: number;
  closeEnough!: number;
  crew!: InstanceType<typeof CrewRules>;
  defaultMirageDisguises!: string[];
  dMisl!: InstanceType<typeof DMislRules>;
  cMisl!: CMislRules;
  dropPodWeapon!: string;
  engineer!: string;
  engineerAlwaysCaptureTech!: boolean;
  engineerCaptureDelay!: number;
  engineerCaptureLevel!: number;
  engineerDamage!: number;
  engineerTechSecureTime!: number;
  flightLevel!: number;
  guardAreaTargetingDelay!: number;
  harvesterTooFarDistance!: number;
  harvesterUnit!: string[];
  hover!: InstanceType<typeof HoverRules>;
  infantryBlinkDisguiseTime!: number;
  lightningStorm!: InstanceType<typeof LightningStormRules>;
  lowPowerPenaltyModifier!: number;
  maxLowPowerProductionSpeed!: number;
  maximumCheerRate!: number;
  maximumQueuedObjects!: number;
  maxWaypointPathLength!: number;
  minLowPowerProductionSpeed!: number;
  multipleFactory!: number;
  normalTargetingDelay!: number;
  padAircraft!: string[];
  parachuteMaxFallRate!: number;
  paradrop!: InstanceType<typeof ParadropRules>;
  prism!: InstanceType<typeof PrismRules>;
  purifierBonus!: number;
  aiVirtualPurifiers!: number[];
  psychicRevealRadius!: number;
  radar!: InstanceType<typeof RadarRules>;
  refundPercent!: number;
  repair!: InstanceType<typeof RepairRules>;
  returnStructures!: boolean;
  revealTriggerRadius!: number;
  shipSinkingWeight!: number;
  sovietDisguise!: string;
  spyMoneyStealPercent!: number;
  spyPowerBlackout!: number;
  technician!: string;
  thirdDisguise!: string;
  threat!: InstanceType<typeof ThreatRules>;
  treeStrength!: number;
  unitsUnsellable!: boolean;
  v3Rocket!: InstanceType<typeof V3RocketRules>;
  veteran!: InstanceType<typeof VeteranRules>;
  wallBuildSpeedCoefficient!: number;
  readonly prereqCategories = new Map<PrereqCategory, string[]>();
  /** `[General] PrerequisiteProcAlternate=` — e.g. SMIN still counts as PROC. */
  prerequisiteProcAlternate: string[] = [];
  slaveMinerShortScan = 8;
  slaveMinerSlaveScan = 14;
  slaveMinerLongScan = 48;
  slaveMinerScanCorrection = 3;
  slaveMinerKickFrameDelay = 150;

  readIni(ini: IniSection): void {
    // Westwood stores this list in hard, medium, easy order. Campaign Guard
    // infantry use it before deploying their secondary stance/weapon.
    this.aiAutoDeployFrameDelay = ini.getNumberArray(
      'AIAutoDeployFrameDelay',
      /,\s*/,
      [15, 25, 100],
    );
    this.aiMinorSuperReadyPercent = clamp(ini.getFixed('AIMinorSuperReadyPercent', 0.7), 0, 1);
    this.aircraftFogReveal = ini.getNumber('AircraftFogReveal');
    this.alliedDisguise = ini.getString('AlliedDisguise');
    this.baseUnit = ini.getArray('BaseUnit');
    this.bridgeVoxelMax = ini.getNumber('BridgeVoxelMax');
    this.buildSpeed = ini.getFixed('BuildSpeed');
    this.buildupTime = ini.getNumber('BuildupTime');
    this.animToInfantry = ini.getArray('AnimToInfantry');
    this.brute = this.animToInfantry[0] ?? 'BRUTE';
    this.ionBlast = ini.getString('IonBlast');
    this.mutateExplosion = ini.getBool('MutateExplosion');
    this.gdiPowerPlant = ini.getString('GDIPowerPlant');
    this.nodRegularPower = ini.getString('NodRegularPower');
    this.nodAdvancedPower = ini.getString('NodAdvancedPower');
    this.thirdPowerPlant = ini.getString('ThirdPowerPlant');
    this.cameraRange = ini.getNumber('CameraRange', 9);
    this.chronoDelay = ini.getNumber('ChronoDelay');
    this.forceShieldDuration = ini.getNumber('ForceShieldDuration', 400);
    this.forceShieldBlackoutDuration = ini.getNumber('ForceShieldBlackoutDuration', 800);
    this.forceShieldRadius = ini.getNumber('ForceShieldRadius', 10);
    this.dominatorCaptureRange = ini.getNumber('DominatorCaptureRange', 2);
    this.dominatorDamage = ini.getNumber('DominatorDamage', 50);
    this.dominatorWarhead = ini.getString('DominatorWarhead');
    this.dominatorFirstAnim = ini.getString('DominatorFirstAnim');
    this.dominatorSecondAnim = ini.getString('DominatorSecondAnim');
    this.dominatorFireAtPercentage = ini.getNumber('DominatorFireAtPercentage', 50);
    this.chronoDistanceFactor = ini.getNumber('ChronoDistanceFactor', 32);
    this.chronoHarvTooFarDistance = ini.getNumber('ChronoHarvTooFarDistance');
    this.chronoMinimumDelay = ini.getNumber('ChronoMinimumDelay');
    this.chronoRangeMinimum = ini.getNumber('ChronoRangeMinimum');
    this.chronoTrigger = ini.getBool('ChronoTrigger', true);
    this.cliffBackImpassability = ini.getNumber('CliffBackImpassability', 2);
    this.cloakDelay = ini.getNumber('CloakDelay');
    this.cloakingStages = ini.getNumber('CloakingStages', 9);
    this.closeEnough = ini.getNumber('CloseEnough');
    this.crew = new CrewRules().readIni(ini);
    this.defaultMirageDisguises = ini.getArray('DefaultMirageDisguises');
    this.dMisl = new DMislRules().readIni(ini);
    this.cMisl = new CMislRules().readIni(ini, this.dMisl.acceleration);
    this.dropPodWeapon = ini.getString('DropPodWeapon');
    this.engineer = ini.getString('Engineer');
    this.engineerCaptureLevel = ini.getFixed('EngineerCaptureLevel', 0.25);
    this.engineerCaptureDelay = ini.getNumber('EngineerCaptureDelay', 12);
    this.engineerDamage = ini.getFixed('EngineerDamage', 0.437);
    this.engineerAlwaysCaptureTech = ini.getBool('EngineerAlwaysCaptureTech', true);
    this.engineerTechSecureTime = ini.getNumber('EngineerTechSecureTime', 4);
    this.flightLevel = ini.getNumber('FlightLevel');
    this.guardAreaTargetingDelay = ini.getNumber('GuardAreaTargetingDelay');
    this.harvesterTooFarDistance = ini.getNumber('HarvesterTooFarDistance');
    this.harvesterUnit = ini.getArray('HarvesterUnit');
    this.hover = new HoverRules().readIni(ini);
    this.infantryBlinkDisguiseTime = ini.getNumber('InfantryBlinkDisguiseTime');
    this.lightningStorm = new LightningStormRules().readIni(ini);
    this.lowPowerPenaltyModifier = ini.getNumber('LowPowerPenaltyModifier', 1);
    this.minLowPowerProductionSpeed = ini.getFixed('MinLowPowerProductionSpeed', 0.5);
    this.maxLowPowerProductionSpeed = ini.getFixed('MaxLowPowerProductionSpeed', 1);
    this.maximumCheerRate = ini.getNumber('MaximumCheerRate');
    this.maximumQueuedObjects = ini.getNumber('MaximumQueuedObjects');
    this.maxWaypointPathLength = ini.getNumber('MaxWaypointPathLength');
    this.multipleFactory = ini.getFixed('MultipleFactory', 1);
    this.normalTargetingDelay = ini.getNumber('NormalTargetingDelay');
    this.padAircraft = ini.getArray('PadAircraft');
    this.parachuteMaxFallRate = ini.getNumber('ParachuteMaxFallRate');
    this.paradrop = new ParadropRules().readIni(ini);
    this.prism = new PrismRules().readIni(ini);
    this.purifierBonus = this.usesYuriRadarEvents ? readNativeFloat(ini, 'PurifierBonus', .25) : ini.getNumber('PurifierBonus');
    this.aiVirtualPurifiers = ini.getNumberArray('AIVirtualPurifiers', undefined, [4, 2, 0]);
    this.psychicRevealRadius = ini.getNumber('PsychicRevealRadius', 0);
    this.radar = new RadarRules(this.usesYuriRadarEvents).readIni(ini);
    this.refundPercent = clamp(ini.getNumber('RefundPercent'), 0, 1);
    this.repair = new RepairRules().readIni(ini);
    this.returnStructures = ini.getBool('ReturnStructures');
    this.revealTriggerRadius = Math.min(10, ini.getNumber('RevealTriggerRadius'));
    if (!this.psychicRevealRadius) {
      this.psychicRevealRadius = this.revealTriggerRadius;
    }
    this.shipSinkingWeight = ini.getNumber('ShipSinkingWeight');
    this.sovietDisguise = ini.getString('SovietDisguise');
    this.spyMoneyStealPercent = ini.getNumber('SpyMoneyStealPercent');
    this.spyPowerBlackout = ini.getNumber('SpyPowerBlackout');
    this.technician = ini.getString('Technician');
    this.thirdDisguise = ini.getString('ThirdDisguise');
    this.threat = new ThreatRules().readIni(ini);
    this.treeStrength = ini.getNumber('TreeStrength');
    this.unitsUnsellable = ini.getBool('UnitsUnsellable');
    this.v3Rocket = new V3RocketRules().readIni(ini);
    this.veteran = new VeteranRules().readIni(ini);
    this.wallBuildSpeedCoefficient = ini.getFixed('WallBuildSpeedCoefficient');
    this.prerequisiteProcAlternate = ini.getArray('PrerequisiteProcAlternate');
    this.slaveMinerShortScan = ini.getNumber('SlaveMinerShortScan', 8);
    this.slaveMinerSlaveScan = ini.getNumber('SlaveMinerSlaveScan', 14);
    this.slaveMinerLongScan = ini.getNumber('SlaveMinerLongScan', 48);
    this.slaveMinerScanCorrection = ini.getNumber('SlaveMinerScanCorrection', 3);
    this.slaveMinerKickFrameDelay = ini.getNumber('SlaveMinerKickFrameDelay', 150);
    this.readPrereqCategories(ini);
  }

  private readPrereqCategories(ini: IniSection): void {
    for (const [category, key] of prerequisiteKeyByCategory) {
      if (!ini.has(key)) throw new Error(`Missing prerequisite category ${key} in [General] section`);
      this.prereqCategories.set(category, ini.getArray(key));
    }
  }

  getMissileRules(name: string): GeneralMissileRules {
    const family = findMissileFamily<GeneralMissileRules>(this, name);
    if (!family) throw new Error(`Unsupported missile type "${name}"`);
    return this[family];
  }
}
