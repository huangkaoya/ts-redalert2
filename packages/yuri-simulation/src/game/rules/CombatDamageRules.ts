import type { IniValueReader } from './IniValueReader';

let __export_CombatDamageRules: typeof i;
class i {
  ballisticScatter: number | undefined;
  bridgeStrength: number | undefined;
  c4Delay: number | undefined;
  c4Warhead: string | undefined;
  crushWarhead: string | undefined;
  fallingDamageMultiplier = 1;
  currentStrengthDamage = true;
  deathWeapon: string | undefined;
  dMislEliteWarhead: string | undefined;
  dMislWarhead: string | undefined;
  cMislEliteWarhead: string | undefined;
  cMislWarhead: string | undefined;
  flameDamage: string | undefined;
  ironCurtainDuration: number | undefined;
  /** YR Force Shield duration (falls back to IronCurtainDuration when unset). */
  forceShieldDuration: number | undefined;
  ivanDamage: number | undefined;
  ivanIconFlickerRate: number | undefined;
  ivanTimedDelay: number | undefined;
  ivanWarhead: string | undefined;
  splashList: string[] | undefined;
  v3EliteWarhead: string | undefined;
  v3Warhead: string | undefined;
  /** YR: overrides range of weapons fired by garrison occupants. */
  occupyWeaponRange: number | undefined;
  /** YR: multiplies occupant weapon damage while garrisoned. */
  occupyDamageMultiplier: number | undefined;
  openToppedDamageMultiplier: number | undefined;
  openToppedRangeBonus: number | undefined;
  /** YR: multiplies occupant weapon ROF while garrisoned. */
  occupyRofMultiplier: number | undefined;
  /** YR Tank Bunker: multiplies bunkered vehicle weapon damage. */
  bunkerDamageMultiplier: number | undefined;
  /** YR Tank Bunker: ROF delay divisor while bunkered (higher = faster fire). */
  bunkerRofMultiplier: number | undefined;
  /** YR Tank Bunker: flat range cells added to bunkered vehicle weapons. */
  bunkerWeaponRangeBonus: number | undefined;
  /**
   * YR Psychic Reveal radius in cells.
   * Stock rulesmd places this under [CombatDamage] (recomp RulesClass CombatDamage arm);
   * not under [General].
   */
  psychicRevealRadius: number | undefined;
  /** YR Mastermind: captive-count thresholds selecting OverloadDamage/Frames rows. */
  overloadCount: number[] = [];
  overloadDamage: number[] = [];
  overloadFrames: number[] = [];
  drainAnimationType: string | undefined;
  drainMoneyFrameDelay = 0;
  drainMoneyAmount = 0;
  controlledAnimationType: string | undefined;
  permaControlledAnimationType: string | undefined;
  mindControlAttackLineFrames = 20;

  readIni(ini: Pick<IniValueReader, 'getBool' | 'getNumber' | 'getString' | 'getArray' | 'getNumberArray'>): void {
    this.crushWarhead = ini.getString('CrushWarhead');
    this.fallingDamageMultiplier = ini.getNumber('FallingDamageMultiplier', 1);
    this.currentStrengthDamage = ini.getBool('CurrentStrengthDamage', true);
    this.controlledAnimationType = ini.getString('ControlledAnimationType') || undefined;
    this.permaControlledAnimationType = ini.getString('PermaControlledAnimationType') || undefined;
    this.mindControlAttackLineFrames = ini.getNumber('MindControlAttackLineFrames', 20);
    ((this.ballisticScatter = ini.getNumber('BallisticScatter')),
      (this.bridgeStrength = ini.getNumber('BridgeStrength')),
      (this.c4Delay = ini.getNumber('C4Delay')),
      (this.c4Warhead = ini.getString('C4Warhead')),
      (this.deathWeapon = ini.getString('DeathWeapon')),
      (this.dMislEliteWarhead = ini.getString('DMislEliteWarhead')),
      (this.dMislWarhead = ini.getString('DMislWarhead')),
      (this.cMislWarhead = ini.getString('CMislWarhead')),
      (this.cMislEliteWarhead = ini.getString('CMislEliteWarhead', this.cMislWarhead)),
      (this.flameDamage = ini.getString('FlameDamage')),
      (this.ironCurtainDuration = ini.getNumber('IronCurtainDuration')),
      (this.forceShieldDuration = ini.getNumber('ForceShieldDuration')),
      (this.ivanDamage = ini.getNumber('IvanDamage')),
      (this.ivanIconFlickerRate = ini.getNumber('IvanIconFlickerRate')),
      (this.ivanTimedDelay = ini.getNumber('IvanTimedDelay')),
      (this.ivanWarhead = ini.getString('IvanWarhead')),
      (this.splashList = ini.getArray('SplashList')),
      (this.v3EliteWarhead = ini.getString('V3EliteWarhead')),
      (this.v3Warhead = ini.getString('V3Warhead')),
      (this.occupyWeaponRange = ini.getNumber('OccupyWeaponRange')),
      (this.occupyDamageMultiplier = ini.getNumber('OccupyDamageMultiplier', 1)),
      (this.openToppedDamageMultiplier = ini.getNumber('OpenToppedDamageMultiplier', 1)),
      (this.openToppedRangeBonus = ini.getNumber('OpenToppedRangeBonus')),
      (this.occupyRofMultiplier = ini.getNumber('OccupyROFMultiplier', 1)),
      (this.bunkerDamageMultiplier = ini.getNumber('BunkerDamageMultiplier', 1)),
      (this.bunkerRofMultiplier = ini.getNumber('BunkerROFMultiplier', 1)),
      (this.bunkerWeaponRangeBonus = ini.getNumber('BunkerWeaponRangeBonus', 0)),
      (this.psychicRevealRadius = ini.getNumber('PsychicRevealRadius')),
      (this.overloadCount = ini.getNumberArray('OverloadCount')),
      (this.overloadDamage = ini.getNumberArray('OverloadDamage')),
      (this.overloadFrames = ini.getNumberArray('OverloadFrames')),
      (this.drainAnimationType = ini.getString('DrainAnimationType') || undefined),
      (this.drainMoneyFrameDelay = Math.max(0, Math.trunc(ini.getNumber('DrainMoneyFrameDelay')))),
      (this.drainMoneyAmount = Math.max(0, Math.trunc(ini.getNumber('DrainMoneyAmount')))));
  }
}
__export_CombatDamageRules = i;
export { __export_CombatDamageRules as CombatDamageRules };
