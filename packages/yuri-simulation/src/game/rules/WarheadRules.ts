import { InfDeathType } from '../gameobject/infantry/InfDeathType';
import { LocomotorType, locomotorTypesByClsId } from '../type/LocomotorType';
import type { IniValueReader } from './IniValueReader';

let __export_WarheadRules: typeof r;
class r {
  rules: IniValueReader;
  verses: Map<number, number>;
  affectsAllies!: boolean;
  airstrike!: boolean;
  animList!: string[];
  bombDisarm!: boolean;
  bright!: boolean;
  bullets!: boolean;
  causesDelayKill!: boolean;
  cellSpread!: number;
  combatLightSize!: number;
  conventional!: boolean;
  culling!: boolean;
  delayKillAtMax!: number;
  delayKillFrames!: number;
  minDebris!: number;
  maxDebris!: number;
  debrisTypes!: string[];
  debrisMaximums!: number[];
  electricAssault!: boolean;
  emEffect!: boolean;
  infDeath!: InfDeathType;
  /** YR Magnetron: install warhead Locomotor= on the hit vehicle (pull/lift). */
  isLocomotor!: boolean;
  /**
   * YR Tank Bunker: when yes, damage the docked vehicle and skip the bunker building;
   * when no, damage the bunker and skip the docked vehicle.
   */
  penetratesBunker!: boolean;
  ivanBomb!: boolean;
  /** CLSID resolved when IsLocomotor=yes (stock Magnetron → Jumpjet). */
  locomotor: LocomotorType | undefined;
  makesDisguise!: boolean;
  mindControl!: boolean;
  nukeMaker!: boolean;
  paralyzes!: number;
  parasite!: boolean;
  percentAtMax!: number;
  proneDamage!: number;
  psychicDamage!: boolean;
  radiation!: boolean;
  poison!: boolean;
  psychedelic!: boolean;
  rocker!: boolean;
  sonic!: boolean;
  temporal!: boolean;
  wallAbsoluteDestroyer!: boolean;
  wall!: boolean;
  wood!: boolean;

  constructor(e: IniValueReader) {
    ((this.rules = e), (this.verses = new Map()), this.parse());
  }
  get name(): string {
    return this.rules.name;
  }
  parse(): void {
    ((this.affectsAllies = this.rules.getBool('AffectsAllies', !0)),
      (this.airstrike = this.rules.getBool('Airstrike')),
      (this.animList = this.rules.getArray('AnimList')),
      (this.bombDisarm = this.rules.getBool('BombDisarm')),
      (this.bright = this.rules.getBool('Bright')),
      (this.bullets = this.rules.getBool('Bullets')),
      (this.causesDelayKill = this.rules.getBool('CausesDelayKill')),
      (this.cellSpread = this.rules.getNumber('CellSpread')),
      (this.combatLightSize = Math.fround(this.rules.getNumber('CombatLightSize'))),
      (this.conventional = this.rules.getBool('Conventional')),
      (this.culling = this.rules.getBool('Culling')),
      (this.delayKillAtMax = this.rules.getNumber('DelayKillAtMax')),
      (this.delayKillFrames = this.rules.getNumber('DelayKillFrames')),
      (this.minDebris = this.rules.getNumber('MinDebris') | 0),
      (this.maxDebris = this.rules.getNumber('MaxDebris') | 0),
      (this.debrisTypes = this.rules.getArray('DebrisTypes')),
      (this.debrisMaximums = this.rules.getNumberArray('DebrisMaximums')),
      (this.electricAssault = this.rules.getBool('ElectricAssault')),
      (this.emEffect = this.rules.getBool('EMEffect')),
      (this.infDeath = this.rules.getEnumNumeric('InfDeath', InfDeathType, InfDeathType.None)),
      (this.isLocomotor = this.rules.getBool('IsLocomotor')),
      (this.penetratesBunker = this.rules.getBool('PenetratesBunker')),
      (this.ivanBomb = this.rules.getBool('IvanBomb')),
      (this.makesDisguise = this.rules.getBool('MakesDisguise')),
      (this.mindControl = this.rules.getBool('MindControl')),
      (this.nukeMaker = this.rules.getBool('NukeMaker')),
      (this.paralyzes = this.rules.getNumber('Paralyzes')),
      (this.parasite = this.rules.getBool('Parasite')),
      (this.percentAtMax = this.rules.getNumber('PercentAtMax', 1)),
      (this.proneDamage = this.rules.getFixed('ProneDamage', 1)),
      (this.psychicDamage = this.rules.getBool('PsychicDamage')),
      (this.radiation = this.rules.getBool('Radiation')),
      (this.poison = this.rules.getBool('Poison')),
      (this.psychedelic = this.rules.getBool('Psychedelic')),
      (this.rocker = this.rules.getBool('Rocker')),
      (this.sonic = this.rules.getBool('Sonic')),
      (this.temporal = this.rules.getBool('Temporal')));
    const e = this.rules.getFixedArray('Verses');
    (e.forEach((e, t) => this.verses.set(t, e)),
      (this.wallAbsoluteDestroyer = this.rules.getBool('WallAbsoluteDestroyer')),
      (this.wall = this.rules.getBool('Wall')),
      (this.wood = this.rules.getBool('Wood')));
    const locomotorId = this.rules.getString('Locomotor');
    if (locomotorId) {
      const normalized = locomotorId.toLowerCase();
      let resolved: LocomotorType | undefined;
      for (const [clsId, kind] of locomotorTypesByClsId) {
        if (clsId.toLowerCase() === normalized) {
          resolved = kind;
          break;
        }
      }
      this.locomotor = resolved;
      if (this.isLocomotor && resolved === undefined) {
        console.warn(`Warhead "${this.name}" IsLocomotor has unknown Locomotor "${locomotorId}"`);
      }
    } else {
      this.locomotor = undefined;
    }
  }
}
__export_WarheadRules = r;
export { __export_WarheadRules as WarheadRules };
export type WarheadRulesInstance = r;
