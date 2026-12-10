import { ObjectRules } from './ObjectRules';

let __export_ProjectileRules: typeof r;
class r extends ObjectRules {
  acceleration: number | undefined;
  arcing: boolean | undefined;
  courseLockDuration: number | undefined;
  detonationAltitude: number | undefined;
  firersPalette: boolean | undefined;
  flakScatter: boolean | undefined;
  inaccurate: boolean | undefined;
  inviso: boolean | undefined;
  isAntiAir: boolean | undefined;
  isAntiGround: boolean | undefined;
  level: boolean | undefined;
  rot: number | undefined;
  iniRot: number | undefined;
  shadow: boolean | undefined;
  shrapnelWeapon: string | undefined;
  shrapnelCount: number | undefined;
  subjectToCliffs: boolean | undefined;
  subjectToElevation: boolean | undefined;
  subjectToWalls: boolean | undefined;
  vertical: boolean | undefined;

  parse(): void {
    super.parse();
    var rotation = this.ini.getNumber('ROT', 0);
    let acceleration = this.ini.getNumber('Acceleration');
    (1 !== rotation || acceleration || (acceleration = Number.POSITIVE_INFINITY),
      (acceleration = acceleration || 3),
      (this.acceleration = acceleration),
      (this.arcing = this.ini.getBool('Arcing')),
      (this.courseLockDuration = this.ini.getNumber('CourseLockDuration')),
      (this.detonationAltitude = this.ini.getNumber('DetonationAltitude')),
      (this.firersPalette = this.ini.getBool('FirersPalette')),
      (this.flakScatter = this.ini.getBool('FlakScatter')),
      (this.inaccurate = this.ini.getBool('Inaccurate')),
      (this.inviso = this.ini.getBool('Inviso')),
      (this.isAntiAir = this.ini.getBool('AA')),
      (this.isAntiGround = this.ini.getBool('AG', !0)),
      (this.level = this.ini.getBool('Level')),
      (this.rot = ObjectRules.iniRotToDegsPerTick(rotation)),
      (this.iniRot = rotation),
      (this.shadow = this.ini.getBool('Shadow', !0)),
      (this.shrapnelWeapon = this.ini.getString('ShrapnelWeapon') || void 0),
      (this.shrapnelCount = this.ini.getNumber('ShrapnelCount')),
      (this.subjectToCliffs = this.ini.getBool('SubjectToCliffs')),
      (this.subjectToElevation = this.ini.getBool('SubjectToElevation')),
      (this.subjectToWalls = this.ini.getBool('SubjectToWalls')),
      (this.vertical = this.ini.getBool('Vertical')));
  }
}
__export_ProjectileRules = r;
export { __export_ProjectileRules as ProjectileRules };
