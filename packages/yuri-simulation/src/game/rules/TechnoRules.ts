import { ObjectType } from "../../engine/type/ObjectType";
import { SideType } from "../SideType";
import { SpeedType } from "../type/SpeedType";
import { PipColor } from "../type/PipColor";
import { OCCUPY_PIP_DEFAULT_FRAME, parsePipFrame } from "./pipFrame";
import {
  LocomotorType,
  defaultSpeedsByLocomotor,
  locomotorTypesByClsId,
} from "../type/LocomotorType";
import { MovementZone } from "../type/MovementZone";
import { ArmorType } from "../type/ArmorType";
import { LandTargeting } from "../type/LandTargeting";
import { NavalTargeting } from "../type/NavalTargeting";
import { ObjectRules } from "./ObjectRules";
import { WeaponType } from "../WeaponType";
import { VeteranAbility } from "../gameobject/unit/VeteranAbility";
import { VhpScan } from "../type/VhpScan";
import { Vector3 } from "../math/Vector3";
import type { GeneralRulesValues } from "./GeneralRules";
import type { IniValueReader } from "./IniValueReader";

type TechnoVector3 = InstanceType<typeof Vector3>;
type TechnoGeneralRules = Pick<
  GeneralRulesValues,
  "returnStructures" | "unitsUnsellable"
>;

export enum BuildCat {
  Combat = 0,
  Tech = 1,
  Resource = 2,
  Power = 3,
}

export enum FactoryType {
  None = 0,
  BuildingType = 1,
  InfantryType = 2,
  UnitType = 3,
  NavalUnitType = 4,
  AircraftType = 5,
}

let __export_TechnoRules: typeof b;
class b extends ObjectRules {
  static MAX_SIGHT: number;
  declare owner: string[];
  declare aiBasePlanningSide: SideType | undefined;
  declare requiredHouses: string[];
  declare forbiddenHouses: string[];
  declare requiresStolenAlliedTech: boolean;
  declare requiresStolenSovietTech: boolean;
  declare requiresStolenThirdTech: boolean;
  declare techLevel: number;
  declare cost: number;
  declare points: number;
  declare power: number;
  declare powered: boolean;
  declare prerequisite: string[];
  declare prerequisiteOverride: string[];
  declare soylent: number;
  declare crateGoodie: boolean;
  declare buildCat: BuildCat;
  declare adjacent: number;
  declare baseNormal: boolean;
  declare tickTank: boolean;
  declare buildLimit: number;
  declare airRangeBonus: number;
  declare guardRange: number;
  declare defaultToGuardArea: boolean;
  declare eligibileForAllyBuilding: boolean;
  declare numberImpassableRows: number;
  declare bridgeRepairHut: boolean;
  declare constructionYard: boolean;
  declare refinery: boolean;
  declare drainable: boolean;
  declare unitRepair: boolean;
  declare unitReload: boolean;
  declare unitSell: boolean;
  declare isBaseDefense: boolean;
  declare superWeapon: string | undefined;
  declare chargedAnimTime: number;
  declare naval: boolean;
  declare underwater: boolean;
  declare waterBound: boolean;
  declare orePurifier: boolean;
  declare cloning: boolean;
  declare grinding: boolean;
  declare nukeSilo: boolean;
  declare repairable: boolean;
  declare clickRepairable: boolean;
  declare unsellable: boolean;
  declare returnable: boolean;
  declare gdiBarracks: boolean;
  declare nodBarracks: boolean;
  declare numberOfDocks: number;
  declare factory: FactoryType;
  declare weaponsFactory: boolean;
  declare bib: boolean;
  /** Exit offset in native leptons, ordered by map x, map y, then elevation. */
  declare exitCoord: { x: number; y: number; z: number } | undefined;
  declare helipad: boolean;
  declare hospital: boolean;
  declare landTargeting: LandTargeting;
  declare navalTargeting: NavalTargeting;
  declare tooBigToFitUnderBridge: boolean;
  declare canBeOccupied: boolean;
  /** YR: building may shoot using occupants' OccupyWeapon. Absent/false in RA2. */
  declare canOccupyFire: boolean;
  declare maxNumberOccupants: number;
  declare leaveRubble: boolean;
  declare undeploysInto: string;
  declare deploysInto: string;
  declare deployTime: number;
  declare capturable: boolean;
  declare spyable: boolean;
  declare needsEngineer: boolean;
  declare c4: boolean;
  declare canC4: boolean;
  declare resourceDestination: boolean;
  declare resourceGatherer: boolean;
  declare airstrikeTeam: number;
  declare eliteAirstrikeTeam: number;
  declare airstrikeTeamType: string;
  declare eliteAirstrikeTeamType: string;
  declare airstrikeRechargeTime: number;
  declare eliteAirstrikeRechargeTime: number;
  declare eligibleForDelayKill: boolean;
  declare produceCashStartup: number;
  declare produceCashAmount: number;
  declare produceCashDelay: number;
  declare explosion: string[];
  declare explodes: boolean;
  declare ifvMode: number;
  declare turretIndexesByIfvMode: Map<number, number>;
  declare turret: boolean;
  declare turretSpins: boolean;
  declare turretCount: number;
  declare turretAnim: string;
  declare turretAnimIsVoxel: boolean;
  declare turretAnimX: number;
  declare turretAnimY: number;
  declare turretAnimZAdjust: number;
  declare isChargeTurret: boolean;
  declare overpowerable: boolean;
  declare freeUnit: string;
  declare primary: string | undefined;
  declare secondary: string | undefined;
  declare elitePrimary: string | undefined;
  declare eliteSecondary: string | undefined;
  declare weaponCount: number;
  declare deathWeapon: string | undefined;
  declare deathWeaponDamageModifier: number;
  declare occupyWeapon: string | undefined;
  declare eliteOccupyWeapon: string | undefined;
  /** YR: gattling weapon stage cycling. */
  declare isGattling: boolean;
  declare weaponStages: number;
  declare gattlingStages: number[];
  declare eliteGattlingStages: number[];
  declare rateUp: number;
  declare rateDown: number;
  /** YR: slave miner / enslaver. */
  declare enslaves: string | undefined;
  declare harvestRate: number;
  declare slaved: boolean;
  declare slaveReloadRate: number;
  declare slavesNumber: number;
  declare slaveRegenRate: number;
  /** YR Bio Reactor: power added per embarked infantry. */
  declare extraPower: number;
  /** YR Tank Bunker building flag (`Bunker=yes`, e.g. NATBNK). */
  declare bunker: boolean;
  /** YR Tank Bunker eligibility for vehicles (Units default yes). */
  declare bunkerable: boolean;
  /** YR Robot Tank: offline without an operational PowersUnit= building. */
  declare poweredUnit: boolean;
  /** YR Robot Control Center: vehicle type name this building keeps online. */
  declare powersUnit: string | undefined;
  declare infantryGainSelfHeal: number;
  declare unitsGainSelfHeal: number;
  /** YR Industrial Plant vehicle cost modifier building. */
  declare factoryPlant: boolean;
  declare infantryCostBonus: number;
  declare unitsCostBonus: number;
  declare aircraftCostBonus: number;
  declare buildingsCostBonus: number;
  declare defencesCostBonus: number;
  declare veteranAbilities: Set<VeteranAbility>;
  declare eliteAbilities: Set<VeteranAbility>;
  declare selfHealing: boolean;
  declare wall: boolean;
  declare gate: boolean;
  declare gateCloseDelay: number;
  declare armor: ArmorType;
  declare strength: number;
  declare immune: boolean;
  declare immuneToRadiation: boolean;
  declare immuneToPoison: boolean;
  declare berserkFriendly: boolean;
  declare attackFriendlies: boolean;
  declare immuneToPsionics: boolean;
  declare mindControlRingOffset: number;
  declare typeImmune: boolean;
  declare damageSelf: boolean;
  declare warpable: boolean;
  declare isTilter: boolean;
  declare walkRate: number;
  declare idleRate: number;
  declare noSpawnAlt: boolean;
  declare crusher: boolean;
  declare tiltsWhenCrushes: boolean;
  declare omniCrusher: boolean;
  declare omniCrushResistant: boolean;
  declare deployedCrushable: boolean;
  declare consideredAircraft: boolean;
  declare crashable: boolean;
  declare landable: boolean;
  declare airportBound: boolean;
  declare balloonHover: boolean;
  declare hoverAttack: boolean;
  declare omniFire: boolean;
  declare fighter: boolean;
  declare flightLevel: number | undefined;
  declare locomotor: LocomotorType;
  declare speedType: SpeedType | undefined;
  declare speed: number;
  declare movementZone: MovementZone;
  declare fearless: boolean;
  declare deployer: boolean;
  declare deployToLand: boolean;
  declare deployingAnim: string | undefined;
  declare deployFire: boolean;
  declare firesPrimaryOnDeploy: boolean;
  declare deployFireWeapon: number;
  declare undeployDelay: number;
  declare fraidycat: boolean;
  declare isHuman: boolean;
  declare organic: boolean;
  declare occupier: boolean;
  declare engineer: boolean;
  declare ivan: boolean;
  declare civilian: boolean;
  declare agent: boolean;
  declare infiltrate: boolean;
  declare threatPosed: number;
  declare specialThreatValue: number;
  declare canPassiveAquire: boolean;
  declare canRetaliate: boolean;
  declare preventAttackMove: boolean;
  declare opportunityFire: boolean;
  declare distributedFire: boolean;
  declare radialFireSegments: number;
  declare attackCursorOnFriendlies: boolean;
  declare bombable: boolean;
  declare trainable: boolean;
  declare crewed: boolean;
  declare parasiteable: boolean;
  declare suppressionThreshold: number;
  declare reselectIfLimboed: boolean;
  declare rejoinTeamIfLimboed: boolean;
  declare weight: number;
  declare accelerates: boolean;
  declare accelerationFactor: number;
  declare teleporter: boolean;
  declare canDisguise: boolean;
  declare disguiseWhenStill: boolean;
  declare permaDisguise: boolean;
  declare detectDisguise: boolean;
  declare detectDisguiseRange: number;
  declare cloakable: boolean;
  declare cloakingSpeed: number;
  declare sensors: boolean;
  declare sensorArray: boolean;
  declare sensorsSight: number;
  declare burstDelay: Array<number | undefined>;
  declare vhpScan: VhpScan;
  declare pip: PipColor;
  declare mindControlPips: boolean;
  declare pipsDrawForAll: boolean;
  /** YR Infantry OccupyPip → pips.shp frame (PersonPurple=12, default PersonGreen=7). */
  declare occupyPip: number;
  declare passengers: number;
  declare openTopped: boolean;
  declare openTransportWeapon: number;
  /** YR Bio Reactor: infantry may enter as cargo (`InfantryAbsorb=yes`). */
  declare infantryAbsorb: boolean;
  /** YR: vehicles may enter as cargo (`UnitAbsorb=yes`). */
  declare unitAbsorb: boolean;
  declare gunner: boolean;
  declare ammo: number;
  declare initialAmmo: number;
  declare manualReload: boolean;
  declare reloadRate: number;
  declare storage: number;
  declare spawned: boolean;
  /** YR/RA2 aircraft: do not slow over target (rulesmd FlyBy=). */
  declare flyBy: boolean;
  declare spawns: string;
  declare spawnsNumber: number;
  declare spawnRegenRate: number;
  declare spawnReloadRate: number;
  declare missileSpawn: boolean;
  declare size: number;
  declare sizeLimit: number;
  declare sight: number;
  declare spySat: boolean;
  declare gapGenerator: boolean;
  declare gapRadiusInCells: number;
  declare psychicDetectionRadius: number;
  declare hasRadialIndicator: boolean;
  declare harvester: boolean;
  declare unloadingClass: string;
  declare dock: string[];
  declare radar: boolean;
  declare radarInvisible: boolean;
  declare revealToAll: boolean;
  declare selectable: boolean;
  declare isSelectableCombatant: boolean;
  declare invisibleInGame: boolean;
  declare moveToShroud: boolean;
  declare leadershipRating: number;
  declare unnatural: boolean;
  declare natural: boolean;
  declare buildTimeMultiplier: number;
  declare allowedToStartInMultiplayer: boolean;
  declare rot: number;
  declare jumpjetAccel: number;
  declare jumpjetClimb: number;
  declare jumpjetCrash: number;
  declare jumpjetDeviation: number;
  declare jumpjetHeight: number;
  declare jumpjetNoWobbles: boolean;
  declare jumpjetSpeed: number;
  declare jumpjetTurnRate: number;
  declare jumpjetWobbles: number;
  declare pitchSpeed: number;
  declare pitchAngle: number;
  declare damageParticleSystems: string[];
  declare damageSmokeOffset: TechnoVector3;
  declare minDebris: number;
  declare maxDebris: number;
  declare debrisTypes: string[];
  declare debrisAnims: string[];
  declare isLightpost: boolean;
  declare lightVisibility: number;
  declare lightIntensity: number;
  declare lightRedTint: number;
  declare lightGreenTint: number;
  declare lightBlueTint: number;
  declare ambientSound: string | undefined;
  declare createSound: string | undefined;
  declare mindClearedSound: string | undefined;
  declare deploySound: string | undefined;
  declare undeploySound: string | undefined;
  declare voiceSelect: string | undefined;
  declare voiceSelectEnslaved: string | undefined;
  declare voiceMove: string | undefined;
  declare voiceAttack: string | undefined;
  declare voiceFeedback: string | undefined;
  declare voiceSpecialAttack: string | undefined;
  declare voiceEnter: string | undefined;
  declare voiceCapture: string | undefined;
  declare voiceCrashing: string | undefined;
  declare crashingSound: string | undefined;
  declare impactLandSound: string | undefined;
  declare auxSound1: string | undefined;
  declare auxSound2: string | undefined;
  declare dieSound: string | undefined;
  declare moveSound: string | undefined;
  declare enterWaterSound: string | undefined;
  declare leaveWaterSound: string | undefined;
  declare turretRotateSound: string | undefined;
  declare workingSound: string | undefined;
  declare notWorkingSound: string | undefined;
  declare chronoInSound: string | undefined;
  declare chronoOutSound: string | undefined;
  declare enterTransportSound: string | undefined;
  declare leaveTransportSound: string | undefined;

  constructor(
    type: ObjectType,
    ini: IniValueReader,
    index: number,
    generalRules: TechnoGeneralRules,
  ) {
    super(type, ini, index, generalRules);
  }

  override parse(): void {
    super.parse();
    this.owner = this.ini.getArray("Owner");
    const aiBasePlanningSide = this.ini.getNumber("AIBasePlanningSide");
    this.aiBasePlanningSide =
      -1 !== aiBasePlanningSide && void 0 !== SideType[aiBasePlanningSide]
        ? aiBasePlanningSide
        : undefined;
    this.requiredHouses = this.ini.getArray("RequiredHouses");
    this.forbiddenHouses = this.ini.getArray("ForbiddenHouses");
    this.requiresStolenAlliedTech = this.ini.getBool(
      "RequiresStolenAlliedTech",
    );
    this.requiresStolenSovietTech = this.ini.getBool(
      "RequiresStolenSovietTech",
    );
    this.requiresStolenThirdTech = this.ini.getBool("RequiresStolenThirdTech");
    this.techLevel = this.ini.getNumber("TechLevel", -1);
    this.cost = this.ini.getNumber("Cost");
    this.points = this.ini.getNumber("Points");
    this.power = this.ini.getNumber("Power");
    this.powered = this.ini.getBool("Powered");
    this.prerequisite = this.ini.getArray("Prerequisite");
    this.prerequisiteOverride = this.ini.getArray("PrerequisiteOverride");
    this.soylent = this.ini.getNumber("Soylent");
    this.crateGoodie = this.ini.getBool("CrateGoodie");
    this.buildCat = this.ini.getEnum(
      "BuildCat",
      BuildCat,
      BuildCat.Combat,
    ) as BuildCat;
    this.adjacent = this.ini.getNumber("Adjacent", 1);
    this.baseNormal = this.ini.getBool("BaseNormal", true);
    this.tickTank = this.ini.getBool("TickTank");
    this.buildLimit = this.ini.getNumber(
      "BuildLimit",
      Number.POSITIVE_INFINITY,
    );
    this.airRangeBonus = this.ini.getNumber("AirRangeBonus");
    this.guardRange = this.ini.getNumber("GuardRange");
    this.defaultToGuardArea = this.ini.getBool("DefaultToGuardArea");
    this.eligibileForAllyBuilding = this.ini.getBool(
      "EligibileForAllyBuilding",
    );
    this.numberImpassableRows = this.ini.getNumber("NumberImpassableRows");
    this.bridgeRepairHut = this.ini.getBool("BridgeRepairHut");
    this.constructionYard = this.ini.getBool("ConstructionYard");
    this.refinery = this.ini.getBool("Refinery");
    this.drainable = this.ini.getBool("Drainable");
    this.unitRepair = this.ini.getBool("UnitRepair");
    this.unitReload = this.ini.getBool("UnitReload");
    this.unitSell = this.ini.getBool("UnitSell");
    this.isBaseDefense = this.ini.getBool("IsBaseDefense");
    this.superWeapon = this.parseWeaponName(this.ini.getString("SuperWeapon"));
    this.chargedAnimTime = this.ini.getNumber("ChargedAnimTime");

    const naval = this.ini.getBool("Naval");
    const generalRules = this.generalRules as TechnoGeneralRules;
    this.naval = naval;
    this.underwater = this.ini.getBool("Underwater");
    this.waterBound = this.ini.getBool("WaterBound");
    this.orePurifier = this.ini.getBool("OrePurifier");
    this.cloning = this.ini.getBool("Cloning");
    this.grinding = this.ini.getBool("Grinding");
    this.nukeSilo = this.ini.getBool("NukeSilo");
    this.repairable = this.ini.getBool(
      "Repairable",
      this.type === ObjectType.Building,
    );
    this.clickRepairable = this.ini.getBool(
      "ClickRepairable",
      this.type === ObjectType.Building,
    );
    this.unsellable = this.ini.getBool(
      "Unsellable",
      this.type !== ObjectType.Building && generalRules.unitsUnsellable,
    );
    this.returnable = this.ini.getBool(
      "Returnable",
      generalRules.returnStructures,
    );
    this.gdiBarracks = this.ini.getBool("GDIBarracks");
    this.nodBarracks = this.ini.getBool("NODBarracks");
    this.numberOfDocks = this.ini.getNumber("NumberOfDocks");
    this.unitRepair && !this.numberOfDocks && (this.numberOfDocks = 1);
    this.factory = this.ini.getEnum(
      "Factory",
      FactoryType,
      FactoryType.None,
    ) as FactoryType;
    this.factory === FactoryType.UnitType &&
      naval &&
      (this.factory = FactoryType.NavalUnitType);
    this.weaponsFactory = this.ini.getBool("WeaponsFactory");
    this.bib = this.ini.getBool("Bib");
    const exitCoord = this.ini.getNumberArray("ExitCoord");
    this.exitCoord =
      exitCoord.length === 3 && exitCoord.every(Number.isFinite)
        ? { x: exitCoord[0], y: exitCoord[1], z: exitCoord[2] }
        : undefined;
    this.helipad = this.ini.getBool("Helipad");
    this.hospital = this.ini.getBool("Hospital");
    this.landTargeting = this.ini.getEnumNumeric(
      "LandTargeting",
      LandTargeting,
      LandTargeting.LandOk,
    );
    this.navalTargeting = this.ini.getEnumNumeric(
      "NavalTargeting",
      NavalTargeting,
      NavalTargeting.UnderwaterNever,
    );
    this.tooBigToFitUnderBridge = this.ini.getBool(
      "TooBigToFitUnderBridge",
      this.type === ObjectType.Building,
    );
    this.canBeOccupied = this.ini.getBool("CanBeOccupied");
    this.canOccupyFire = this.ini.getBool("CanOccupyFire");
    this.maxNumberOccupants = this.ini.getNumber("MaxNumberOccupants");
    this.leaveRubble = this.ini.getBool("LeaveRubble");
    this.undeploysInto = this.ini.getString("UndeploysInto");
    this.deploysInto = this.ini.getString("DeploysInto");
    this.deployTime = this.ini.getNumber("DeployTime");
    this.capturable = this.ini.getBool("Capturable");
    this.spyable = this.ini.getBool("Spyable");
    this.needsEngineer = this.ini.getBool("NeedsEngineer");
    this.c4 = this.ini.getBool("C4");
    this.canC4 = this.ini.getBool("CanC4", true);
    this.resourceDestination = this.ini.getBool("ResourceDestination");
    this.resourceGatherer = this.ini.getBool("ResourceGatherer");
    this.airstrikeTeam = this.ini.getNumber("AirstrikeTeam");
    this.eliteAirstrikeTeam = this.ini.getNumber("EliteAirstrikeTeam", this.airstrikeTeam);
    this.airstrikeTeamType = this.ini.getString("AirstrikeTeamType");
    this.eliteAirstrikeTeamType = this.ini.getString("EliteAirstrikeTeamType") || this.airstrikeTeamType;
    this.airstrikeRechargeTime = this.ini.getNumber("AirstrikeRechargeTime");
    this.eliteAirstrikeRechargeTime = this.ini.getNumber("EliteAirstrikeRechargeTime", this.airstrikeRechargeTime);
    this.eligibleForDelayKill = this.ini.getBool("EligibleForDelayKill");
    this.produceCashStartup = this.ini.getNumber("ProduceCashStartup");
    this.produceCashAmount = this.ini.getNumber("ProduceCashAmount");
    this.produceCashDelay = this.ini.getNumber("ProduceCashDelay");
    this.explosion = this.ini.getArray("Explosion");
    this.explodes = this.ini.getBool("Explodes");
    this.ifvMode = this.ini.getNumber("IFVMode");
    this.turretIndexesByIfvMode = this.parseTurretIndexes();
    this.turret = this.ini.getBool("Turret");
    this.turretSpins = this.ini.getBool("TurretSpins");
    this.turretCount = this.ini.getNumber("TurretCount", this.turret ? 1 : 0);
    this.turretAnim = this.ini.getString("TurretAnim");
    this.turretAnimIsVoxel = this.ini.getBool("TurretAnimIsVoxel");
    this.turretAnimX = this.ini.getNumber("TurretAnimX");
    this.turretAnimY = this.ini.getNumber("TurretAnimY");
    this.turretAnimZAdjust = this.ini.getNumber("TurretAnimZAdjust");
    this.isChargeTurret = this.ini.getBool("IsChargeTurret");
    this.overpowerable = this.ini.getBool("Overpowerable");
    this.freeUnit = this.ini.getString("FreeUnit");
    this.primary = this.parseWeaponName(this.ini.getString("Primary"));
    this.secondary = this.parseWeaponName(this.ini.getString("Secondary"));
    this.elitePrimary = this.parseWeaponName(
      this.ini.getString("ElitePrimary"),
    );
    this.eliteSecondary = this.parseWeaponName(
      this.ini.getString("EliteSecondary"),
    );
    this.weaponCount = this.ini.getNumber("WeaponCount");
    this.deathWeapon = this.parseWeaponName(this.ini.getString("DeathWeapon"));
    this.deathWeaponDamageModifier = this.ini.getNumber(
      "DeathWeaponDamageModifier",
      1,
    );
    this.occupyWeapon = this.parseWeaponName(
      this.ini.getString("OccupyWeapon"),
    );
    this.eliteOccupyWeapon = this.parseWeaponName(
      this.ini.getString("EliteOccupyWeapon"),
    );
    this.isGattling = this.ini.getBool("IsGattling");
    const stageCount = this.ini.getNumber("WeaponStages", 1);
    this.weaponStages = this.isGattling
      ? Math.max(1, Math.min(6, Math.floor(this.weaponCount / 2), stageCount))
      : 0;
    this.gattlingStages = Array.from({ length: this.weaponStages }, (_, index) =>
      this.ini.getNumber("Stage" + (index + 1)),
    );
    this.eliteGattlingStages = this.gattlingStages.map((threshold, index) =>
      this.ini.getNumber("EliteStage" + (index + 1), threshold),
    );
    this.rateUp = this.ini.getNumber("RateUp");
    this.rateDown = this.ini.getNumber("RateDown");
    this.enslaves = this.ini.getString("Enslaves") || undefined;
    this.slavesNumber = this.ini.getNumber("SlavesNumber");
    this.slaveRegenRate = this.ini.getNumber("SlaveRegenRate");
    this.extraPower = this.ini.getNumber("ExtraPower");
    this.bunker = this.ini.getBool("Bunker");
    // Tank bunker buildings use a single dock slot for the bunkered vehicle.
    this.bunker && !this.numberOfDocks && (this.numberOfDocks = 1);
    // Units default to yes, others default to no (rulesmd Bunkerable comment).
    this.bunkerable = this.ini.getBool(
      "Bunkerable",
      this.type === ObjectType.Vehicle,
    );
    this.poweredUnit = this.ini.getBool("PoweredUnit");
    this.powersUnit = this.ini.getString("PowersUnit") || undefined;
    this.infantryGainSelfHeal = Math.trunc(this.ini.getNumber("InfantryGainSelfHeal"));
    this.unitsGainSelfHeal = Math.trunc(this.ini.getNumber("UnitsGainSelfHeal"));
    this.factoryPlant = this.ini.getBool("FactoryPlant");
    this.infantryCostBonus = this.ini.getNumber("InfantryCostBonus", 1);
    this.unitsCostBonus = this.ini.getNumber("UnitsCostBonus", 1);
    this.aircraftCostBonus = this.ini.getNumber("AircraftCostBonus", 1);
    this.buildingsCostBonus = this.ini.getNumber("BuildingsCostBonus", 1);
    this.defencesCostBonus = this.ini.getNumber("DefencesCostBonus", 1);
    this.veteranAbilities = new Set(
      this.ini.getEnumArray(
        "VeteranAbilities",
        VeteranAbility,
      ) as VeteranAbility[],
    );
    this.eliteAbilities = new Set([
      ...this.veteranAbilities,
      ...(this.ini.getEnumArray(
        "EliteAbilities",
        VeteranAbility,
      ) as VeteranAbility[]),
    ]);
    this.selfHealing = this.ini.getBool("SelfHealing");
    this.wall = this.ini.getBool("Wall");
    this.gate = this.ini.getBool("Gate");
    this.gateCloseDelay = this.ini.getNumber("GateCloseDelay");
    this.armor = this.ini.getEnum(
      "Armor",
      ArmorType,
      ArmorType.None,
      true,
    ) as ArmorType;
    this.strength = Math.floor(this.ini.getNumber("Strength"));
    this.immune = this.ini.getBool("Immune");
    this.immuneToRadiation = this.ini.getBool("ImmuneToRadiation");
    this.immuneToPoison = this.ini.getBool("ImmuneToPoison");
    this.berserkFriendly = this.ini.getBool("BerserkFriendly");
    this.attackFriendlies = this.ini.getBool("AttackFriendlies");
    this.immuneToPsionics = this.ini.getBool("ImmuneToPsionics", this.type === ObjectType.Building);
    this.mindControlRingOffset = this.ini.getNumber("MindControlRingOffset", 140);
    this.typeImmune = this.ini.getBool("TypeImmune");
    this.damageSelf = this.ini.getBool("DamageSelf");
    this.warpable = this.ini.getBool("Warpable", true);
    this.isTilter = this.ini.getBool("IsTilter", true);
    this.walkRate = this.ini.getNumber("WalkRate", 1);
    this.idleRate = this.ini.getNumber("IdleRate", 0);
    this.noSpawnAlt = this.ini.getBool("NoSpawnAlt");
    this.crusher = this.ini.getBool("Crusher");
    this.tiltsWhenCrushes = this.ini.getBool("TiltsWhenCrushes", true);
    this.omniCrusher = this.ini.getBool("OmniCrusher");
    this.omniCrushResistant = this.ini.getBool("OmniCrushResistant");
    this.deployedCrushable = this.ini.getBool("DeployedCrushable", true);
    this.consideredAircraft = this.ini.getBool("ConsideredAircraft");
    this.crashable = this.ini.getBool("Crashable");

    const landable = this.ini.getBool("Landable");
    this.landable = landable;
    this.airportBound = this.ini.getBool("AirportBound");
    this.balloonHover = this.ini.getBool("BalloonHover");
    this.hoverAttack = this.ini.getBool("HoverAttack");
    this.omniFire = this.ini.getBool("OmniFire");
    this.fighter = this.ini.getBool("Fighter");
    this.flightLevel = this.ini.getNumber("FlightLevel") || undefined;

    const locomotorId = this.ini.getString("Locomotor");
    const defaultLocomotor =
      this.type === ObjectType.Building
        ? LocomotorType.Statue
        : LocomotorType.Chrono;
    if (locomotorId) {
      const locomotor = locomotorTypesByClsId.get(locomotorId);
      locomotor
        ? (this.locomotor = locomotor)
        : (console.warn(
            `Object rules "${this.name}" has invalid Locomotor "${locomotorId}"`,
          ),
          (this.locomotor = defaultLocomotor));
    } else this.locomotor = defaultLocomotor;
    if (this.locomotor !== LocomotorType.Statue) {
      let defaultSpeed = defaultSpeedsByLocomotor.get(this.locomotor);
      void 0 === defaultSpeed &&
        (this.type === ObjectType.Aircraft || this.consideredAircraft
          ? (defaultSpeed = SpeedType.Winged)
          : this.type === ObjectType.Vehicle
            ? (defaultSpeed = this.crusher ? SpeedType.Track : SpeedType.Wheel)
            : this.type === ObjectType.Infantry &&
              (defaultSpeed = SpeedType.Foot));
      this.speedType = this.ini.getEnum(
        "SpeedType",
        SpeedType,
        defaultSpeed,
        true,
      ) as SpeedType | undefined;
    }
    const speedTicks = [
      LocomotorType.Ship,
      LocomotorType.Vehicle,
      LocomotorType.Chrono,
    ].includes(this.locomotor)
      ? 65
      : 100;
    this.speed = ObjectRules.iniSpeedToLeptonsPerTick(
      this.ini.getNumber("Speed"),
      speedTicks,
    );
    this.movementZone = this.ini.getEnum(
      "MovementZone",
      MovementZone,
      MovementZone.Normal,
    ) as MovementZone;
    this.fearless = this.ini.getBool("Fearless");
    const isSimpleDeployer = this.ini.getBool("IsSimpleDeployer");
    this.deployToLand = this.type === ObjectType.Vehicle && isSimpleDeployer && this.ini.getBool("DeployToLand");
    this.deployingAnim = this.deployToLand ? this.ini.getString("DeployingAnim") || undefined : undefined;
    this.deployer = this.ini.getBool("Deployer") || this.deployToLand;
    this.deployFire = this.ini.getBool("DeployFire");
    this.deployFireWeapon = this.ini.getNumber(
      "DeployFireWeapon",
      WeaponType.Secondary,
    );
    this.undeployDelay = this.ini.getNumber("UndeployDelay");
    this.fraidycat = this.ini.getBool("Fraidycat", false);
    this.isHuman = !this.ini.getBool("NotHuman");
    this.organic =
      this.type === ObjectType.Infantry || this.ini.getBool("Organic");
    this.occupier = this.ini.getBool("Occupier");
    this.engineer = this.ini.getBool("Engineer");
    this.ivan = this.ini.getBool("Ivan");
    this.civilian = this.ini.getBool("Civilian");
    this.agent = this.ini.getBool("Agent");
    this.infiltrate = this.ini.getBool("Infiltrate");
    this.threatPosed = this.ini.getNumber("ThreatPosed");
    this.specialThreatValue = this.ini.getNumber("SpecialThreatValue");
    this.canPassiveAquire = this.ini.getBool("CanPassiveAquire", true);
    this.canRetaliate = this.ini.getBool("CanRetaliate", true);
    this.preventAttackMove = this.ini.getBool("PreventAttackMove");
    this.opportunityFire = this.ini.getBool("OpportunityFire");
    this.distributedFire = this.ini.getBool("DistributedFire");
    this.radialFireSegments = this.ini.getNumber("RadialFireSegments");
    this.attackCursorOnFriendlies = this.ini.getBool(
      "AttackCursorOnFriendlies",
    );
    this.bombable = this.ini.getBool("Bombable", true);
    this.trainable = this.ini.getBool(
      "Trainable",
      this.type !== ObjectType.Building,
    );
    this.crewed = this.ini.getBool("Crewed");
    this.parasiteable = this.ini.getBool(
      "Parasiteable",
      this.type !== ObjectType.Building,
    );
    this.suppressionThreshold = this.ini.getNumber("SuppressionThreshold");
    this.reselectIfLimboed = this.ini.getBool("ReselectIfLimboed");
    this.rejoinTeamIfLimboed = this.ini.getBool("RejoinTeamIfLimboed");
    this.weight = this.ini.getNumber("Weight");
    this.accelerates = this.ini.getBool("Accelerates", true);
    this.accelerationFactor = this.ini.getNumber("AccelerationFactor", 0.03);
    this.teleporter = this.ini.getBool("Teleporter");
    this.canDisguise = this.ini.getBool("CanDisguise");
    this.disguiseWhenStill = this.ini.getBool("DisguiseWhenStill");
    this.permaDisguise = this.ini.getBool("PermaDisguise");
    this.detectDisguise = this.ini.getBool("DetectDisguise");
    this.detectDisguiseRange = this.ini.getNumber("DetectDisguiseRange");
    this.cloakable = this.ini.getBool("Cloakable");
    this.cloakingSpeed = this.ini.getNumber("CloakingSpeed", 7);
    this.sensors = this.ini.getBool("Sensors");
    this.sensorArray = this.ini.getBool("SensorArray");
    this.sensorsSight = this.ini.getNumber("SensorsSight");
    this.burstDelay = this.parseBurstDelay();
    this.vhpScan = this.ini.getEnum(
      "VHPScan",
      VhpScan,
      VhpScan.None,
      true,
    ) as VhpScan;
    this.pip = this.ini.getEnum(
      "Pip",
      PipColor,
      PipColor.Green,
      true,
    ) as PipColor;
    this.occupyPip = parsePipFrame(
      this.ini.getString("OccupyPip") || undefined,
      OCCUPY_PIP_DEFAULT_FRAME,
    );
    this.mindControlPips = this.ini.getString("PipScale").trim().toLowerCase() === "mindcontrol";
    this.pipsDrawForAll = this.type === ObjectType.Building && this.ini.getBool("PipsDrawForAll");
    this.passengers = this.ini.getNumber("Passengers");
    this.firesPrimaryOnDeploy = this.type === ObjectType.Vehicle && this.deployFire && !isSimpleDeployer && this.passengers < 1;
    this.openTopped = this.ini.getBool("OpenTopped");
    this.openTransportWeapon = this.ini.getNumber("OpenTransportWeapon", -1);
    this.infantryAbsorb = this.ini.getBool("InfantryAbsorb");
    this.unitAbsorb = this.ini.getBool("UnitAbsorb");
    this.harvestRate = this.ini.getNumber("HarvestRate");
    this.slaved = this.ini.getBool("Slaved");
    this.slaveReloadRate = this.ini.getNumber("SlaveReloadRate");
    this.gunner = this.ini.getBool("Gunner");
    this.ammo = this.ini.getNumber("Ammo", -1);
    this.initialAmmo = this.ini.getNumber("InitialAmmo", -1);
    this.manualReload = this.ini.getBool(
      "ManualReload",
      this.type === ObjectType.Aircraft,
    );
    this.reloadRate = this.ini.getNumber("ReloadRate", -1);
    this.storage = this.ini.getNumber("Storage");
    this.spawned = this.ini.getBool("Spawned");
    /** YR/RA2: aircraft does not slow over the target (Spy Plane / FlyBy=yes). */
    this.flyBy = this.ini.getBool("FlyBy");
    this.spawns = this.ini.getString("Spawns");
    this.spawnsNumber = this.ini.getNumber("SpawnsNumber");
    this.spawnRegenRate = this.ini.getNumber("SpawnRegenRate");
    this.spawnReloadRate = this.ini.getNumber("SpawnReloadRate");
    this.missileSpawn = this.ini.getBool("MissileSpawn");
    this.size = this.ini.getNumber("Size", 1);
    this.sizeLimit = this.ini.getNumber("SizeLimit");
    this.sight = Math.min(
      b.MAX_SIGHT,
      this.needsEngineer ? 6 : this.ini.getNumber("Sight", 1),
    );
    this.spySat = this.ini.getBool("SpySat");
    this.gapGenerator = this.ini.getBool("GapGenerator");
    this.gapRadiusInCells = this.ini.getNumber("GapRadiusInCells");
    this.psychicDetectionRadius = this.ini.getNumber("PsychicDetectionRadius");
    this.hasRadialIndicator = this.ini.getBool("HasRadialIndicator");
    this.harvester = this.ini.getBool("Harvester");
    this.unloadingClass = this.ini.getString("UnloadingClass");
    this.dock = this.ini.getArray("Dock");
    this.radar = this.ini.getBool("Radar");
    this.radarInvisible = this.ini.getBool("RadarInvisible");
    this.revealToAll = this.ini.getBool("RevealToAll");
    this.selectable =
      !(this.type === ObjectType.Aircraft && !landable) &&
      this.ini.getBool("Selectable", true);
    this.isSelectableCombatant = this.ini.getBool("IsSelectableCombatant");
    this.invisibleInGame = this.ini.getBool("InvisibleInGame");
    this.moveToShroud = this.ini.getBool(
      "MoveToShroud",
      this.type !== ObjectType.Aircraft,
    );
    this.leadershipRating = this.ini.getNumber("LeadershipRating", 5);
    this.unnatural = this.ini.getBool("Unnatural");
    this.natural = this.ini.getBool("Natural");
    this.buildTimeMultiplier = this.ini.getFixed("BuildTimeMultiplier", 1);
    this.allowedToStartInMultiplayer = this.ini.getBool(
      "AllowedToStartInMultiplayer",
      true,
    );
    this.rot = ObjectRules.iniRotToDegsPerTick(this.ini.getNumber("ROT", 0));
    this.jumpjetAccel = this.ini.getNumber("JumpJetAccel", 2);
    this.jumpjetClimb = this.ini.getNumber("JumpjetClimb", 5);
    this.jumpjetCrash = this.ini.getNumber("JumpjetCrash", 5);
    this.jumpjetDeviation = this.ini.getNumber("JumpjetDeviation", 40);
    this.jumpjetHeight = this.ini.getNumber("JumpjetHeight", 500);
    this.jumpjetNoWobbles = this.ini.getBool("JumpjetNoWobbles");
    this.jumpjetSpeed = this.ini.getNumber("JumpjetSpeed", 14);
    this.jumpjetTurnRate = ObjectRules.iniRotToDegsPerTick(
      this.ini.getNumber("JumpJetTurnRate", 4),
    );
    this.jumpjetWobbles = this.ini.getNumber("JumpjetWobbles", 0.15);
    this.pitchSpeed = this.ini.getNumber("PitchSpeed", 0.25);
    this.pitchAngle = 1 <= this.pitchSpeed ? 0 : 20;
    this.damageParticleSystems = this.ini.getArray("DamageParticleSystems");

    const damageSmokeOffset = this.ini.getNumberArray(
      "DamageSmokeOffset",
      undefined,
      [0, 0, 0],
    );
    this.damageSmokeOffset = new Vector3(
      damageSmokeOffset[0],
      damageSmokeOffset[2] / Math.SQRT2,
      damageSmokeOffset[1],
    );
    this.minDebris = this.ini.getNumber("MinDebris");
    this.maxDebris = this.ini.getNumber("MaxDebris");
    this.debrisTypes = this.ini.getArray("DebrisTypes");
    this.debrisAnims = this.ini.getArray("DebrisAnims");
    this.isLightpost = "GALITE" === this.imageName;
    this.lightVisibility = this.ini.getNumber("LightVisibility", 5000);
    this.lightIntensity = this.ini.getNumber("LightIntensity");
    this.lightRedTint = this.ini.getNumber("LightRedTint", 1);
    this.lightGreenTint = this.ini.getNumber("LightGreenTint", 1);
    this.lightBlueTint = this.ini.getNumber("LightBlueTint", 1);
    this.ambientSound = this.ini.getString("AmbientSound") || undefined;
    this.createSound = this.ini.getString("CreateSound") || undefined;
    this.mindClearedSound = this.ini.getString("MindClearedSound") || undefined;
    this.deploySound = this.ini.getString("DeploySound") || undefined;
    this.undeploySound = this.ini.getString("UndeploySound") || undefined;
    this.voiceSelect = this.ini.getString("VoiceSelect") || undefined;
    this.voiceSelectEnslaved = this.ini.getString("VoiceSelectEnslaved") || undefined;
    this.voiceMove = this.ini.getString("VoiceMove") || undefined;
    this.voiceAttack = this.ini.getString("VoiceAttack") || undefined;
    this.voiceFeedback = this.ini.getString("VoiceFeedback") || undefined;
    this.voiceSpecialAttack =
      this.ini.getString("VoiceSpecialAttack") || this.ini.getString("VoiceSecondaryWeaponAttack") || undefined;
    this.voiceEnter = this.ini.getString("VoiceEnter") || undefined;
    this.voiceCapture = this.ini.getString("VoiceCapture") || undefined;
    this.voiceCrashing = this.ini.getString("VoiceCrashing") || undefined;
    this.crashingSound = this.ini.getString("CrashingSound") || undefined;
    this.impactLandSound = this.ini.getString("ImpactLandSound") || undefined;
    this.auxSound1 = this.ini.getString("AuxSound1") || undefined;
    this.auxSound2 = this.ini.getString("AuxSound2") || undefined;
    this.dieSound = this.ini.getString("DieSound") || undefined;
    this.moveSound = this.ini.getString("MoveSound") || undefined;
    this.enterWaterSound = this.ini.getString("EnterWaterSound") || undefined;
    this.leaveWaterSound = this.ini.getString("LeaveWaterSound") || undefined;
    this.turretRotateSound =
      this.ini.getString("TurretRotateSound") || undefined;
    this.workingSound = this.ini.getString("WorkingSound") || undefined;
    this.notWorkingSound = this.ini.getString("NotWorkingSound") || undefined;
    this.chronoInSound = this.ini.getString("ChronoInSound") || undefined;
    this.chronoOutSound = this.ini.getString("ChronoOutSound") || undefined;
    this.enterTransportSound =
      this.ini.getString("EnterTransportSound") || undefined;
    this.leaveTransportSound =
      this.ini.getString("LeaveTransportSound") || undefined;
  }

  parseWeaponName(name: string): string | undefined {
    return name && "none" !== name.toLowerCase() ? name : undefined;
  }

  parseTurretIndexes(): Map<number, number> {
    const turretIndexes = new Map<number, number>();
    this.ini.getBool("Gunner") &&
      this.ini.entries.forEach((value, key) => {
        const weaponMatch = key.match(/^(.*)TurretWeapon$/i);
        weaponMatch &&
          ((weaponMatch[1] += "TurretIndex"),
          this.ini.has(weaponMatch[1]) &&
            turretIndexes.set(
              Number(value),
              this.ini.getNumber(weaponMatch[1]),
            ));
      });
    return turretIndexes;
  }

  parseBurstDelay(): Array<number | undefined> {
    const burstDelay: Array<number | undefined> = [];
    for (let index = 0; index < 4; ++index)
      burstDelay.push(
        this.ini.has("BurstDelay" + index)
          ? this.ini.getNumber("BurstDelay" + index)
          : undefined,
      );
    return burstDelay;
  }

  hasOwner(country: { name: string }): boolean {
    return !!this.owner.length && -1 !== this.owner.indexOf(country.name);
  }

  isAvailableTo(country: { name: string }): boolean {
    return (
      (!this.requiredHouses.length ||
        -1 !== this.requiredHouses.indexOf(country.name)) &&
      -1 === this.forbiddenHouses.indexOf(country.name)
    );
  }

  getWeaponAtIndex(index: number): string | undefined {
    return this.parseWeaponName(this.ini.getString("Weapon" + (index + 1)));
  }

  getEliteWeaponAtIndex(index: number): string | undefined {
    return this.parseWeaponName(
      this.ini.getString("EliteWeapon" + (index + 1)),
    );
  }
}
((b.MAX_SIGHT = 11), (__export_TechnoRules = b));
export { __export_TechnoRules as TechnoRules };
