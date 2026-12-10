import { ObjectRules } from './ObjectRules';
import type { IniReaderSource, IniValueReader } from './IniValueReader';

let __export_WeaponRules: typeof r;
class r {
  rules: IniValueReader;
  ambientDamage!: number;
  anim!: string[];
  areaFire!: boolean;
  burst!: number;
  cellRangefinding!: boolean;
  damage!: number;
  decloakToFire!: boolean;
  /** YR Floating Disc: secondary attaches and zeroes the target building's power contribution. */
  drainWeapon!: boolean;
  diskLaser!: boolean;
  fireOnce!: boolean;
  /** YR Mastermind: no finite MC capacity gate; enables CombatDamage Overload*=. */
  infiniteMindControl!: boolean;
  isAlternateColor!: boolean;
  isElectricBolt!: boolean;
  isHouseColor!: boolean;
  isLaser!: boolean;
  isMagBeam!: boolean;
  isRadBeam!: boolean;
  isSonic!: boolean;
  laserDuration!: number;
  laserInnerColor!: number[];
  laserOuterColor!: number[];
  limboLaunch!: boolean;
  minimumRange!: number;
  migAttackCursor!: boolean;
  name!: string;
  neverUse!: boolean;
  fireInTransport!: boolean;
  openToppedAnim!: string;
  occupantAnim!: string;
  omniFire!: boolean;
  projectile!: string;
  radLevel!: number;
  /** Signed INI range used by the native target scan. */
  iniRange!: number;
  range!: number;
  report!: string[];
  downReport!: string[];
  revealOnFire!: boolean;
  rof!: number;
  sabotageCursor!: boolean;
  spawner!: boolean;
  iniSpeed!: number;
  speed!: number;
  suicide!: boolean;
  useSparkParticles!: boolean;
  warhead!: string;

  constructor(e: IniReaderSource) {
    ((this.rules = e), this.parse());
  }
  parse(): void {
    ((this.ambientDamage = this.rules.getNumber('AmbientDamage')),
      (this.anim = this.rules.getArray('Anim')),
      (this.areaFire = this.rules.getBool('AreaFire')),
      (this.burst = this.rules.getNumber('Burst', 1)),
      (this.cellRangefinding = this.rules.getBool('CellRangefinding')),
      (this.damage = this.rules.getNumber('Damage')),
      (this.decloakToFire = this.rules.getBool('DecloakToFire', !0)),
      (this.drainWeapon = this.rules.getBool('DrainWeapon')),
      (this.diskLaser = this.rules.getBool('DiskLaser')),
      (this.fireOnce = this.rules.getBool('FireOnce')),
      (this.infiniteMindControl = this.rules.getBool('InfiniteMindControl')),
      (this.isAlternateColor = this.rules.getBool('IsAlternateColor')),
      (this.isElectricBolt = this.rules.getBool('IsElectricBolt')),
      (this.isHouseColor = this.rules.getBool('IsHouseColor')),
      (this.isLaser = this.rules.getBool('IsLaser')),
      (this.isMagBeam = this.rules.getBool('IsMagBeam')),
      (this.isRadBeam = this.rules.getBool('IsRadBeam')),
      (this.isSonic = this.rules.getBool('IsSonic')),
      (this.laserDuration = this.rules.getNumber('LaserDuration')),
      (this.laserInnerColor = this.rules.getNumberArray('LaserInnerColor')),
      (this.laserOuterColor = this.rules.getNumberArray('LaserOuterColor')),
      (this.limboLaunch = this.rules.getBool('LimboLaunch')),
      (this.migAttackCursor = this.rules.getBool('MigAttackCursor')),
      (this.minimumRange = this.rules.getNumber('MinimumRange')),
      (this.name = this.rules.name),
      (this.neverUse = this.rules.getBool('NeverUse')),
      (this.fireInTransport = this.rules.getBool('FireInTransport', true)),
      (this.openToppedAnim = this.rules.getString('OpenToppedAnim')),
      (this.occupantAnim = this.rules.getString('OccupantAnim')),
      (this.omniFire = this.rules.getBool('OmniFire')),
      (this.projectile = this.rules.getString('Projectile')),
      (this.radLevel = this.rules.getNumber('RadLevel')),
      (this.iniRange = this.rules.getNumber('Range')),
      (this.range = this.iniRange === -2 ? Number.POSITIVE_INFINITY : this.iniRange),
      (this.report = this.rules.getArray('Report')),
      (this.downReport = this.rules.getArray('DownReport')),
      (this.revealOnFire = this.rules.getBool('RevealOnFire', !0)),
      (this.rof = this.rules.getNumber('ROF')),
      (this.sabotageCursor = this.rules.getBool('SabotageCursor')),
      (this.spawner = this.rules.getBool('Spawner')));
    const e = this.rules.getNumber('Speed');
    ((this.iniSpeed = e),
      (this.speed = ObjectRules.iniSpeedToLeptonsPerTick(e, 100)),
      (this.suicide = this.rules.getBool('Suicide')),
      (this.useSparkParticles = this.rules.getBool('UseSparkParticles')),
      (this.warhead = this.rules.getString('Warhead')));
  }
}
__export_WeaponRules = r;
export { __export_WeaponRules as WeaponRules };
