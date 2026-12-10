import type { IniValueReader } from './IniValueReader';

let __export_AudioVisualRules: typeof i;
class i {
  ini: IniValueReader | undefined;
  allyReveal: boolean | undefined;
  ambientChangeRate: number | undefined; ambientChangeStep: number | undefined; behind: string | undefined;
  benderOfSpoons: string | undefined; bridgeExplosions: string[] | undefined; chronoBeamColor: number[] | undefined;
  magnaBeamColor: [number, number, number] = [255, 200, 255];
  chronoBlast: string | undefined; chronoBlastDest: string | undefined; chronoPlacement: string | undefined;
  chronoSparkle1: string | undefined; conditionRed: number | undefined; conditionYellow: number | undefined;
  creditTicks: string[] | undefined; extraAircraftLight: number | undefined; extraInfantryLight: number | undefined;
  dropZoneAnim: string | undefined; dropZoneRadius: number | undefined;
  extraUnitLight: number | undefined; fireNames: string[] | undefined; flyerHelper: string | undefined;
  gravity: number | undefined; idleActionFrequency: number | undefined; impactLandSound: string | undefined;
  impactWaterSound: string | undefined; infantryExplode: string | undefined; flamingInfantry: string | undefined;
  infantryHeadPop: string | undefined; infantryNuked: string | undefined; ironCurtainInvokeAnim: string | undefined;
  /** YR Force Shield invoke blast (patched from [General] under YurisRevenge). */
  forceShieldInvokeAnim: string | undefined;
  /** YR Psychic Dominator charge / first-stage anim. */
  dominatorFirstAnim: string | undefined;
  /** YR Psychic Dominator blast / second-stage anim. */
  dominatorSecondAnim: string | undefined;
  /** YR: percent of DominatorFirstAnim at which SecondAnim + effect fire (FX timing TBD). */
  dominatorFireAtPercentage: number | undefined;
  psychicDominatorActivateSound: string | undefined;
  geneticMutatorActivateSound: string | undefined;
  mindClearedSound: string | undefined;
  /** YR: played at a Mastermind when overload damage sets in. */
  masterMindOverloadDeathSound: string | undefined;
  slavesFreeSound: string | undefined;
  enterGrinderSound: string | undefined;
  spyPlaneCamera: string | undefined;
  spyPlaneCameraFrames = 16;
  /** YR: InfantryVirus death anim. */
  infantryVirus: string | undefined;
  berserkColorWord = 0;
  forceShieldColorWord = 0;
  laserTargetColorWord = 0;
  /** YR: Brute smash / InfDeath=Brute anim (patched from [General] InfantryBrute). */
  infantryBrute: string | undefined;
  /** YR: Genetic Mutator / InfDeath=Mutate anim. */
  infantryMutate: string | undefined;
  /** YR Tank Bunker: played when a bunkerable vehicle docks and walls rise. */
  bunkerWallsUpSound: string | undefined;
  /** YR Tank Bunker: played when the bunkered vehicle leaves and walls lower. */
  bunkerWallsDownSound: string | undefined;
  warheadMetallicDebris: string[] = [];
  messageDuration: number | undefined; metallicDebris: string[] | undefined; nukeTakeOff: string | undefined;
  deadBodies: string[] | undefined; wake: string | undefined; parachute: string | undefined; moveFlash: string | undefined;
  warpOut: string | undefined; warpAway: string | undefined; weaponNullifyAnim: string | undefined;
  weatherConClouds: string[] | undefined; weatherConBoltExplosion: string | undefined; weatherConBolts: string[] | undefined;

  readIni(ini: IniValueReader): void {
    this.psychicDominatorActivateSound = ini.getString('PsychicDominatorActivateSound') || undefined;
    this.geneticMutatorActivateSound = ini.getString('GeneticMutatorActivateSound') || undefined;
    this.mindClearedSound = ini.getString('MindClearedSound') || undefined;
    this.masterMindOverloadDeathSound = ini.getString('MasterMindOverloadDeathSound') || undefined;
    this.slavesFreeSound = ini.getString('SlavesFreeSound') || undefined;
    this.enterGrinderSound = ini.getString('EnterGrinderSound') || undefined;
    this.spyPlaneCamera = ini.getString('SpyPlaneCamera') || undefined;
    this.spyPlaneCameraFrames = ini.getNumber('SpyPlaneCameraFrames', 16);
    const [red = 255, green = 200, blue = 255] = ini.getNumberArray('MagnaBeamColor');
    this.magnaBeamColor = [red, green, blue];
    ((this.ini = ini), (this.allyReveal = ini.getBool('AllyReveal')), (this.ambientChangeRate = ini.getNumber('AmbientChangeRate')), (this.ambientChangeStep = ini.getNumber('AmbientChangeStep')), (this.behind = ini.getString('Behind')), (this.benderOfSpoons = ini.getString('BenderOfSpoons') || void 0), (this.bridgeExplosions = ini.getArray('BridgeExplosions')), (this.chronoBeamColor = ini.getNumberArray('ChronoBeamColor')), (this.chronoBlast = ini.getString('ChronoBlast')), (this.chronoBlastDest = ini.getString('ChronoBlastDest')), (this.chronoPlacement = ini.getString('ChronoPlacement')), (this.chronoSparkle1 = ini.getString('ChronoSparkle1')), (this.conditionRed = ini.getNumber('ConditionRed')), (this.conditionYellow = ini.getNumber('ConditionYellow')), (this.creditTicks = ini.getArray('CreditTicks')), (this.dropZoneAnim = ini.getString('DropZoneAnim')), (this.dropZoneRadius = Math.max(0, ini.getNumber('DropZoneRadius'))), (this.extraAircraftLight = ini.getNumber('ExtraAircraftLight')), (this.extraInfantryLight = ini.getNumber('ExtraInfantryLight')), (this.extraUnitLight = ini.getNumber('ExtraUnitLight')));
    let fireTypes = ini.getString('DamageFireTypes');
    ((fireTypes = fireTypes || 'FIRE01,FIRE02,FIRE03'), (this.fireNames = fireTypes.split(/\.|,/).filter((value) => '' !== value)), (this.flyerHelper = ini.getString('FlyerHelper')), (this.gravity = ini.getNumber('Gravity')), (this.idleActionFrequency = 60 * ini.getNumber('IdleActionFrequency')), (this.impactLandSound = ini.getString('ImpactLandSound') || void 0), (this.impactWaterSound = ini.getString('ImpactWaterSound') || void 0), (this.infantryExplode = ini.getString('InfantryExplode')), (this.flamingInfantry = ini.getString('FlamingInfantry')), (this.infantryHeadPop = ini.getString('InfantryHeadPop')), (this.infantryNuked = ini.getString('InfantryNuked')), (this.ironCurtainInvokeAnim = ini.getString('IronCurtainInvokeAnim')), (this.forceShieldInvokeAnim = ini.getString('ForceShieldInvokeAnim') || void 0), (this.dominatorFirstAnim = ini.getString('DominatorFirstAnim') || void 0), (this.dominatorSecondAnim = ini.getString('DominatorSecondAnim') || void 0), (this.dominatorFireAtPercentage = ini.getNumber('DominatorFireAtPercentage') || void 0), (this.infantryVirus = ini.getString('InfantryVirus') || void 0), (this.infantryBrute = ini.getString('InfantryBrute') || void 0), (this.infantryMutate = ini.getString('InfantryMutate') || void 0), (this.bunkerWallsUpSound = ini.getString('BunkerWallsUpSound') || void 0), (this.bunkerWallsDownSound = ini.getString('BunkerWallsDownSound') || void 0), (this.messageDuration = ini.getNumber('MessageDuration', 10)), (this.metallicDebris = ini.getArray('MetallicDebris')), (this.nukeTakeOff = ini.getString('NukeTakeOff')), (this.deadBodies = ini.getArray('DeadBodies')), (this.wake = ini.getString('Wake')), (this.parachute = ini.getString('Parachute')), (this.moveFlash = ini.getString('MoveFlash')), (this.warpOut = ini.getString('WarpOut')), (this.warpAway = ini.getString('WarpAway')), (this.weaponNullifyAnim = ini.getString('WeaponNullifyAnim')), (this.weatherConClouds = ini.getArray('WeatherConClouds')), (this.weatherConBoltExplosion = ini.getString('WeatherConBoltExplosion')), (this.weatherConBolts = ini.getArray('WeatherConBolts')));
  }
}
__export_AudioVisualRules = i;
export { __export_AudioVisualRules as AudioVisualRules };
