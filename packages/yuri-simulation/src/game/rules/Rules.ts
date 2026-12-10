import * as __dep0 from '../../util/Color';
import * as __dep1 from '../../engine/type/ObjectType';
import * as __dep2 from './CountryRules';
import * as __dep3 from './WeaponRules';
import * as __dep4 from './AudioVisualRules';
import * as __dep5 from './GeneralRules';
import * as __dep6 from './MpDialogSettings';
import * as __dep7 from '../type/LandType';
import * as __dep8 from './LandRules';
import * as __dep9 from './WarheadRules';
import * as __dep10 from './ProjectileRules';
import * as __dep11 from './ObjectRulesFactory';
import * as __dep12 from './CombatDamageRules';
import * as __dep13 from './TiberiumRules';
import * as __dep14 from './AiRules';
import * as __dep15 from './ElevationModelRules';
import * as __dep16 from './RadiationRules';
import * as __dep17 from './SuperWeaponRules';
import * as __dep18 from './CrateRules';
import * as __dep19 from './PowerupsRules';
import * as __dep20 from './mpAllowedColors';
import * as __dep21 from '../../util/typeGuard';
import * as __dep22 from '../Weapon';
import type { IniFile } from '../../data/IniFile';
import type { SpecialFlags } from '../../data/map/SpecialFlags';
import type { ObjectType as RulesObjectType } from '../../engine/type/ObjectType';
import type { LandType as RulesLandType } from '../type/LandType';
let __export_Rules: typeof x;
type RulesLogger = { debug(message: string): void };
type RulesColor = InstanceType<typeof __dep0.Color>;
type CountryRules = InstanceType<typeof __dep2.CountryRules>;
type WeaponRules = InstanceType<typeof __dep3.WeaponRules>;
type AudioVisualRules = InstanceType<typeof __dep4.AudioVisualRules>;
type GeneralRules = InstanceType<typeof __dep5.GeneralRules>;
type MpDialogSettings = InstanceType<typeof __dep6.MpDialogSettings>;
type LandRules = InstanceType<typeof __dep8.LandRules>;
type WarheadRules = InstanceType<typeof __dep9.WarheadRules>;
type ProjectileRules = InstanceType<typeof __dep10.ProjectileRules>;
type ObjectRules = InstanceType<typeof import('./ObjectRules').ObjectRules>;
type TechnoRules = InstanceType<typeof import('./TechnoRules').TechnoRules>;
type OverlayRules = InstanceType<typeof import('./OverlayRules').OverlayRules>;
type TerrainRules = InstanceType<typeof import('./TerrainRules').TerrainRules>;
type SmudgeRules = InstanceType<typeof import('./SmudgeRules').SmudgeRules>;
type DebrisRules = InstanceType<typeof import('./DebrisRules').DebrisRules>;
type CombatDamageRules = InstanceType<typeof __dep12.CombatDamageRules>;
type TiberiumRules = InstanceType<typeof __dep13.TiberiumRules>;
type AiRules = InstanceType<typeof __dep14.AiRules>;
type ElevationModelRules = InstanceType<typeof __dep15.ElevationModelRules>;
type RadiationRules = InstanceType<typeof __dep16.RadiationRules>;
type SuperWeaponRules = InstanceType<typeof __dep17.SuperWeaponRules>;
type CrateRules = InstanceType<typeof __dep18.CrateRules>;
type PowerupsRules = InstanceType<typeof __dep19.PowerupsRules>;
type RulesObject = ObjectRules | TechnoRules | OverlayRules | TerrainRules | SmudgeRules | DebrisRules;
type RulesObjectForType<Type extends RulesObjectType> = Type extends RulesObjectType.Building | RulesObjectType.Infantry | RulesObjectType.Vehicle | RulesObjectType.Aircraft
  ? TechnoRules
  : Type extends RulesObjectType.Overlay
    ? OverlayRules
    : Type extends RulesObjectType.Terrain
      ? TerrainRules
      : Type extends RulesObjectType.Smudge
        ? SmudgeRules
        : Type extends RulesObjectType.VoxelAnim
          ? DebrisRules
          : ObjectRules;
let a: typeof __dep0;
let n: typeof __dep1;
let s: typeof __dep2;
let r: typeof __dep3;
let i: typeof __dep4;
let o: typeof __dep5;
let l: typeof __dep6;
let c: typeof __dep7;
let h: typeof __dep8;
let u: typeof __dep9;
let d: typeof __dep10;
let g: typeof __dep11;
let p: typeof __dep12;
let m: typeof __dep13;
let f: typeof __dep14;
let y: typeof __dep15;
let T: typeof __dep16;
let v: typeof __dep17;
let b: typeof __dep18;
let S: typeof __dep19;
let w: typeof __dep20;
let E: typeof __dep21;
let C: typeof __dep22;
(function (e) {
  a = e;
})(__dep0);
(function (e) {
  n = e;
})(__dep1);
(function (e) {
  s = e;
})(__dep2);
(function (e) {
  r = e;
})(__dep3);
(function (e) {
  i = e;
})(__dep4);
(function (e) {
  o = e;
})(__dep5);
(function (e) {
  l = e;
})(__dep6);
(function (e) {
  c = e;
})(__dep7);
(function (e) {
  h = e;
})(__dep8);
(function (e) {
  u = e;
})(__dep9);
(function (e) {
  d = e;
})(__dep10);
(function (e) {
  g = e;
})(__dep11);
(function (e) {
  p = e;
})(__dep12);
(function (e) {
  m = e;
})(__dep13);
(function (e) {
  f = e;
})(__dep14);
(function (e) {
  y = e;
})(__dep15);
(function (e) {
  T = e;
})(__dep16);
(function (e) {
  v = e;
})(__dep17);
(function (e) {
  b = e;
})(__dep18);
(function (e) {
  S = e;
})(__dep19);
(function (e) {
  w = e;
})(__dep20);
(function (e) {
  E = e;
})(__dep21);
(function (e) {
  C = e;
})(__dep22);
class x {
  declare ini: IniFile;
  declare logger: RulesLogger | undefined;
  declare buildingTypes: Map<number, string>;
  declare vehicleTypes: Map<number, string>;
  declare infantryTypes: Map<number, string>;
  declare aircraftTypes: Map<number, string>;
  declare terrainTypes: Map<number, string>;
  declare overlayTypes: Map<number, string>;
  declare overlayIdsByType: Map<string, number>;
  declare animationTypes: Map<number, string>;
  declare animationNames: Set<string>;
  declare voxelAnimTypes: Map<number, string>;
  declare smudgeTypes: Map<number, string>;
  declare warheadTypes: Map<number, string>;
  declare tiberiumTypes: Map<number, string>;
  declare superWeaponTypes: Map<number, string>;
  declare countryTypes: Map<number, string>;
  declare weaponTypes: Map<number, string>;
  declare allObjectRules: Map<RulesObjectType, Map<string, RulesObject>>;
  declare buildingRules: Map<string, TechnoRules>;
  declare infantryRules: Map<string, TechnoRules>;
  declare vehicleRules: Map<string, TechnoRules>;
  declare aircraftRules: Map<string, TechnoRules>;
  declare terrainRules: Map<string, TerrainRules>;
  declare overlayRules: Map<string, OverlayRules>;
  declare smudgeRules: Map<string, SmudgeRules>;
  declare voxelAnimRules: Map<string, DebrisRules>;
  declare countryRules: Map<string, CountryRules>;
  declare warheadRules: Map<string, WarheadRules>;
  declare powerups: PowerupsRules;
  declare colors: Map<string, RulesColor>;
  declare general: GeneralRules;
  mutateWarhead = '';
  mutateExplosionWarhead = '';
  declare ai: AiRules;
  declare crateRules: CrateRules;
  declare elevationModel: ElevationModelRules;
  declare mpDialogSettings: MpDialogSettings;
  declare audioVisual: AudioVisualRules;
  declare combatDamage: CombatDamageRules;
  declare radiation: RadiationRules;
  declare landRules: Map<RulesLandType, LandRules>;
  declare tiberiumRules: Map<string, TiberiumRules>;
  declare superWeaponRules: Map<string, SuperWeaponRules>;
  declare cachedWeaponRules: Map<string, WeaponRules>;
  declare cachedProjectileRules: Map<string, ProjectileRules>;

  constructor(
    e: IniFile,
    t?: RulesLogger,
    readonly usesYuriRules = false,
    private readonly authoredWeaponTypes?: ReadonlyMap<number, string>,
  ) {
    ((this.ini = e),
      (this.logger = t),
      (this.buildingTypes = new Map()),
      (this.vehicleTypes = new Map()),
      (this.infantryTypes = new Map()),
      (this.aircraftTypes = new Map()),
      (this.terrainTypes = new Map()),
      (this.overlayTypes = new Map()),
      (this.overlayIdsByType = new Map()),
      (this.animationTypes = new Map()),
      (this.animationNames = new Set()),
      (this.voxelAnimTypes = new Map()),
      (this.smudgeTypes = new Map()),
      (this.warheadTypes = new Map()),
      (this.tiberiumTypes = new Map()),
      (this.superWeaponTypes = new Map()),
      (this.countryTypes = new Map()),
      (this.weaponTypes = new Map()),
      (this.allObjectRules = new Map()),
      (this.buildingRules = new Map()),
      (this.infantryRules = new Map()),
      (this.vehicleRules = new Map()),
      (this.aircraftRules = new Map()),
      (this.terrainRules = new Map()),
      (this.overlayRules = new Map()),
      (this.smudgeRules = new Map()),
      (this.voxelAnimRules = new Map()),
      (this.countryRules = new Map()),
      (this.warheadRules = new Map()),
      (this.powerups = new S.PowerupsRules()),
      (this.colors = new Map()),
      (this.general = new o.GeneralRules(usesYuriRules)),
      (this.ai = new f.AiRules()),
      (this.crateRules = new b.CrateRules()),
      (this.elevationModel = new y.ElevationModelRules()),
      (this.mpDialogSettings = new l.MpDialogSettings()),
      (this.audioVisual = new i.AudioVisualRules()),
      (this.combatDamage = new p.CombatDamageRules()),
      (this.radiation = new T.RadiationRules()),
      (this.landRules = new Map()),
      (this.tiberiumRules = new Map()),
      (this.superWeaponRules = new Map()),
      (this.cachedWeaponRules = new Map()),
      (this.cachedProjectileRules = new Map()),
      this.init());
  }
  hasObject(e: string, t: RulesObjectType): boolean | undefined {
    return this.allObjectRules.get(t)?.has(e);
  }
  getObject<Type extends RulesObjectType>(e: string, t: Type): RulesObjectForType<Type> {
    var i = this.allObjectRules.get(t)?.get(e);
    if (!i) throw new Error(`Missing rules for object "${e}"`);
    return i as RulesObjectForType<Type>;
  }
  getTechnoByInternalId(e: number, t: RulesObjectType): TechnoRules {
    let i: string | undefined;
    if (t === n.ObjectType.Building) i = this.buildingTypes.get(e);
    else if (t === n.ObjectType.Infantry) i = this.infantryTypes.get(e);
    else if (t === n.ObjectType.Vehicle) i = this.vehicleTypes.get(e);
    else {
      if (t !== n.ObjectType.Aircraft) throw new Error(`Type ${n.ObjectType[t]} is not a techno type`);
      i = this.aircraftTypes.get(e);
    }
    if (void 0 === i) throw new Error(`Object type "${n.ObjectType[t]}" with ID "${e}" not found`);
    return this.getObject(i, t) as TechnoRules;
  }
  getBuilding(e: string): TechnoRules {
    var t = this.buildingRules.get(e);
    if (!t) throw new Error(`Missing rules for building "${e}"`);
    return t;
  }
  getWeapon(e: string): WeaponRules {
    let t = this.cachedWeaponRules.get(e);
    if (!t) {
      var i = this.ini.getSection(e);
      if (!i) throw new Error(`Weapon ${e} is missing ini section`);
      ((t = new r.WeaponRules(i)), this.cachedWeaponRules.set(e, t));
    }
    return t;
  }
  getWeaponByInternalId(e: number): WeaponRules {
    const t = (this.authoredWeaponTypes ?? this.weaponTypes).get(e);
    if (!t) throw new RangeError(`Weapon with internal ID "${e}" not found`);
    return this.getWeapon(t);
  }
  getWarhead(t: string): WarheadRules {
    let i = t.toLowerCase(),
      r = this.warheadRules.get(i);
    if (!r) {
      let e = this.ini.getSection(t);
      if (!e && ((e = this.ini.getOrderedSections().find((e) => e.name.toLowerCase() === i)), !e))
        throw new Error('Unknown warhead ' + t);
      ((r = new u.WarheadRules(e)), this.warheadRules.set(i, r));
    }
    return r;
  }
  getProjectile(t: string): ProjectileRules {
    let i = t.toLowerCase(),
      r = this.cachedProjectileRules.get(i);
    if (!r) {
      let e = this.ini.getSection(t);
      if (!e && ((e = this.ini.getOrderedSections().find((e) => e.name.toLowerCase() === i)), !e))
        throw new Error(`Projectile ${t} is missing ini section`);
      ((r = new d.ProjectileRules(n.ObjectType.Projectile, e)),
        this.cachedProjectileRules.set(i, r));
    }
    return r;
  }
  getOverlayName(e: number): string {
    var t = this.overlayTypes.get(e);
    if (!t) throw new Error('Invalid overlay id ' + e);
    return t;
  }
  hasOverlayId(e: number): boolean {
    return this.overlayTypes.has(e);
  }
  getOverlayId(e: string): number {
    var t = this.overlayIdsByType.get(e);
    if (void 0 === t) throw new Error('Invalid overlay name ' + e);
    return t;
  }
  getOverlay(e: string): OverlayRules {
    var t = this.overlayRules.get(e);
    if (!t) throw new Error(`Missing rules for overlay "${e}"`);
    return t;
  }
  getAnimationName(e: number): string | undefined {
    return this.animationTypes.get(e);
  }
  getCountry(e: string): CountryRules {
    if (!this.countryRules.has(e)) throw new Error('Unknown country ' + e);
    return this.countryRules.get(e) as CountryRules;
  }
  getMultiplayerCountries(): CountryRules[] {
    return [...this.countryRules.values()].filter((e) => e.multiplay);
  }
  getMultiplayerColors(): Map<string, RulesColor> {
    let t = new Map<string, RulesColor>();
    return (
      w.mpAllowedColors.forEach((e) => {
        if (!this.colors.has(e))
          throw new Error(`Multiplayer color "${e}" does not exist in the rules [Colors] section.`);
        t.set(e, this.colors.get(e) as RulesColor);
      }),
      t
    );
  }
  getLandRules(e: RulesLandType): LandRules {
    let t = this.landRules.get(e);
    var i;
    return (
      t ||
        ((i = e === c.LandType.Cliff ? 'Rock' : c.LandType[e]),
        (t = new h.LandRules().readIni(this.ini.getOrCreateSection(i))),
        this.landRules.set(e, t)),
      t
    );
  }
  getTiberium(e: number): TiberiumRules | undefined {
    var t = this.tiberiumTypes.get(e);
    if (!t) throw new Error('Unknown tiberium type ' + e);
    return this.tiberiumRules.get(t);
  }
  getSuperWeapon(e: string): SuperWeaponRules {
    if (!this.superWeaponRules.has(e)) throw new Error(`Unknown superweapon type "${e}"`);
    return this.superWeaponRules.get(e) as SuperWeaponRules;
  }
  hasSuperWeapon(e: string): boolean {
    return this.superWeaponRules.has(e);
  }
  getIni(): IniFile {
    return this.ini;
  }
  applySpecialFlags(e: Pick<SpecialFlags, 'initialVeteran'> | { initialVeteran?: boolean }) {
    e.initialVeteran && (this.general.veteran.initialVeteran = !0);
  }
  init(): void {
    (this.readAudioVisual(),
      this.readCombatDamage(),
      this.readRadiation(),
      this.readGeneral(),
      this.readAi(),
      this.readCrateRules(),
      this.readElevationModel(),
      this.readMpDialogSettings(),
      this.readObjectTypes('BuildingTypes', this.buildingTypes),
      this.readObjectTypes('InfantryTypes', this.infantryTypes),
      this.readObjectTypes('VehicleTypes', this.vehicleTypes),
      this.readObjectTypes('AircraftTypes', this.aircraftTypes),
      this.readObjectTypes('TerrainTypes', this.terrainTypes),
      this.readObjectTypes('SmudgeTypes', this.smudgeTypes),
      this.readObjectTypes('Animations', this.animationTypes),
      (this.animationNames = new Set(this.animationTypes.values())),
      this.combatDamage.permaControlledAnimationType && this.animationNames.add(this.combatDamage.permaControlledAnimationType),
      this.readObjectTypes('VoxelAnims', this.voxelAnimTypes),
      this.readObjectTypes('OverlayTypes', this.overlayTypes),
      this.overlayTypes.forEach((e, t) => this.overlayIdsByType.set(e, t)),
      this.readColors(),
      this.readObjectTypes('Countries', this.countryTypes),
      this.readObjectTypes('Warheads', this.warheadTypes),
      this.readObjectTypes('Tiberiums', this.tiberiumTypes),
      this.readObjectTypes('SuperWeaponTypes', this.superWeaponTypes),
      this.allObjectRules
        .set(n.ObjectType.Building, this.buildingRules as Map<string, RulesObject>)
        .set(n.ObjectType.Infantry, this.infantryRules as Map<string, RulesObject>)
        .set(n.ObjectType.Vehicle, this.vehicleRules as Map<string, RulesObject>)
        .set(n.ObjectType.Aircraft, this.aircraftRules as Map<string, RulesObject>)
        .set(n.ObjectType.Terrain, this.terrainRules as Map<string, RulesObject>)
        .set(n.ObjectType.Overlay, this.overlayRules as Map<string, RulesObject>)
        .set(n.ObjectType.Smudge, this.smudgeRules as Map<string, RulesObject>)
        .set(n.ObjectType.VoxelAnim, this.voxelAnimRules as Map<string, RulesObject>),
      this.readObjects(n.ObjectType.Building, this.buildingTypes, this.buildingRules as Map<string, RulesObject>),
      this.readObjects(n.ObjectType.Infantry, this.infantryTypes, this.infantryRules as Map<string, RulesObject>),
      this.readObjects(n.ObjectType.Vehicle, this.vehicleTypes, this.vehicleRules as Map<string, RulesObject>),
      this.readObjects(n.ObjectType.Aircraft, this.aircraftTypes, this.aircraftRules as Map<string, RulesObject>),
      this.usesYuriRules && this.resolveYuriPrerequisites(),
      this.readObjects(n.ObjectType.Terrain, this.terrainTypes, this.terrainRules as Map<string, RulesObject>),
      this.readObjects(n.ObjectType.Overlay, this.overlayTypes, this.overlayRules as Map<string, RulesObject>),
      this.readObjects(n.ObjectType.Smudge, this.smudgeTypes, this.smudgeRules as Map<string, RulesObject>),
      this.readObjects(n.ObjectType.VoxelAnim, this.voxelAnimTypes, this.voxelAnimRules as Map<string, RulesObject>),
      this.readCountries(),
      this.readWarheads(),
      this.readPowerups(),
      this.readTiberiums(),
      this.readSuperWeapons(),
      this.buildWeaponsList());
  }
  readAudioVisual(): void {
    var e = this.ini.getSection('AudioVisual');
    if (!e) throw new Error('Missing [AudioVisual] section');
    this.audioVisual.readIni(e);
    const metallicDebris = this.ini.getSection('General')?.getString('MetallicDebris') ?? e.getString('MetallicDebris');
    // The native warhead fallback retains the names read through a 128-byte INI value buffer.
    this.audioVisual.warheadMetallicDebris = metallicDebris ? metallicDebris.slice(0, 127).split(',').map(name => name.trim()) : [];
    const colorAdd = this.ini.getSection('ColorAdd');
    const colorNames = [...(colorAdd?.entries.keys() ?? [])];
    const getColorWord = (colorIndex: number): number => {
      const colorName = colorIndex >= 0 && colorIndex < 16 ? colorNames[colorIndex] : undefined;
      const [rawRed = 0, rawGreen = 0, rawBlue = 0] = colorName ? colorAdd!.getNumberArray(colorName) : [];
      const red = rawRed & 0xff;
      const green = rawGreen & 0xff;
      const blue = rawBlue & 0xff;
      // The original RGB565 conversion falls through its two RGB555 cases.
      return (
        (red << 11 | green << 5 | blue) |
        (red << 11 | (green >> 1) << 6 | blue) |
        (red << 10 | (green >> 1) << 5 | blue)
      ) & 0xffff;
    };
    this.audioVisual.berserkColorWord = getColorWord(e.getNumber('BerserkColor'));
    this.audioVisual.forceShieldColorWord = getColorWord(e.getNumber('ForceShieldColor'));
    this.audioVisual.laserTargetColorWord = getColorWord(e.getNumber('LaserTargetColor'));
  }
  readCombatDamage(): void {
    var e = this.ini.getSection('CombatDamage');
    if (!e) throw new Error('Missing [CombatDamage] section');
    this.combatDamage.readIni(e);
  }
  readRadiation(): void {
    var e = this.ini.getSection('Radiation');
    if (!e) throw new Error('Missing [Radiation] section');
    this.radiation.readIni(e);
  }
  readGeneral(): void {
    var e = this.ini.getSection('General');
    if (!e) throw new Error('Missing [General] section');
    this.general.readIni(e);
    const specialWeapons = this.ini.getSection('SpecialWeapons');
    this.mutateWarhead = specialWeapons?.getString('MutateWarhead') ?? '';
    this.mutateExplosionWarhead = specialWeapons?.getString('MutateExplosionWarhead') ?? '';
    // Stock rulesmd keeps PsychicRevealRadius under [CombatDamage]; recomp's
    // RulesClass CombatDamage arm reads it there. Prefer that value when
    // [General] omits the key (GeneralRules otherwise falls back to RevealTriggerRadius=9).
    const fromCombat = this.combatDamage?.psychicRevealRadius;
    if (fromCombat && !e.getNumber('PsychicRevealRadius', 0)) {
      this.general.psychicRevealRadius = fromCombat;
    }
  }
  readAi(): void {
    var e = this.ini.getSection('AI');
    if (!e) throw new Error('Missing [AI] section');
    this.ai.readIni(e);
  }
  readCrateRules(): void {
    var e = this.ini.getSection('CrateRules');
    if (!e) throw new Error('Missing [CrateRules] section');
    this.crateRules.readIni(e);
  }
  readElevationModel(): void {
    var e = this.ini.getSection('ElevationModel');
    if (!e) throw new Error('Missing [ElevationModel] section');
    this.elevationModel.readIni(e);
  }
  readMpDialogSettings(): void {
    var e = this.ini.getSection('MultiplayerDialogSettings');
    if (!e) throw new Error('Missing [MultiplayerDialogSettings] section');
    this.mpDialogSettings.readIni(e);
  }
  readObjectTypes(i: string, r: Map<number, string>): void {
    let e = this.ini.getSection(i);
    if (!e) throw new Error(`Missing [${i}] section`);
    let s = 0,
      a = new Set<string>();
    e.entries.forEach((e, t) => {
      'string' == typeof e
        ? Number.isNaN(Number(t))
          ? this.logger?.debug(`Non-numeric id "${t}" found in rules section [${i}]. Skipping.`)
          : a.has(e)
            ? this.logger?.debug(`Duplicate type "${e}" in rules section [${i}]. Skipping.`)
            : (r.set(s++, e), a.add(e))
        : this.logger?.debug(`Non-string type found in rules section [${i}]. Skipping.`);
    });
  }
  readColors(): void {
    let e = this.ini.getSection('Colors');
    if (!e) throw new Error('Missing [Colors] section');
    e.entries.forEach((e, t) => {
      const [hue, saturation, value] = (e as string).split(',');
      const color = a.Color.fromHsv(parseInt(hue, 10), parseInt(saturation, 10), parseInt(value, 10));
      this.colors.set(t, color);
    });
  }
  readObjects(r: RulesObjectType, e: Map<number, string>, s: Map<string, RulesObject>): void {
    e.forEach((e, t) => {
      const iniSection = this.ini.getSection(e);
      iniSection
        ? s.set(
            e,
            new g.ObjectRulesFactory().create(
              r,
              iniSection,
              this.general,
              t,
            ) as RulesObject,
          )
        : this.logger?.debug(n.ObjectType[r] + ` type "${e}" has no rules section`);
    });
  }
  private resolveYuriPrerequisites(): void {
    const valid = new Set([...this.buildingTypes.values()].map(name => name.toUpperCase()));
    for (const category of this.general.prereqCategories.keys()) {
      valid.add(o.PrereqCategory[category].toUpperCase());
    }
    // gamemd's prerequisite reader (004770E0) only appends a token after
    // resolving a generic category or finding its BuildingType ID.
    const resolves = (name: string) => valid.has(name.toUpperCase());
    for (const table of [this.buildingRules, this.infantryRules, this.vehicleRules, this.aircraftRules]) {
      for (const rules of table.values()) {
        rules.prerequisite = rules.prerequisite.filter(resolves);
        rules.prerequisiteOverride = rules.prerequisiteOverride.filter(resolves);
      }
    }
  }
  readCountries(): void {
    this.countryTypes.forEach((e, t) => {
      var i = this.ini.getSection(e);
      if (!i) throw new Error('Missing ini section for country ' + e);
      let r = new s.CountryRules(t);
      (r.readIni(i), this.countryRules.set(e, r));
    });
  }
  readWarheads(): void {
    this.warheadTypes.forEach((e) => {
      const iniSection = this.ini.getSection(e);
      iniSection
        ? this.warheadRules.set(
            e.toLowerCase(),
            new u.WarheadRules(iniSection),
          )
        : this.logger?.debug(`Warhead "${e}" has no rules section`);
    });
  }
  readPowerups(): void {
    var e = this.ini.getSection('Powerups');
    if (!e) throw new Error('Missing [Powerups] section');
    this.powerups.readIni(e);
  }
  readTiberiums(): void {
    this.tiberiumTypes.forEach((e, t) => {
      var i = this.ini.getSection(e);
      if (!i) throw new Error('Missing rules section for tiberium type ' + e);
      this.tiberiumRules.set(e, new m.TiberiumRules(t).readIni(i));
    });
  }
  readSuperWeapons(): void {
    this.superWeaponTypes.forEach((e, t) => {
      var i = this.ini.getSection(e);
      if (!i) throw new Error('Missing rules section for superweapon type ' + e);
      this.superWeaponRules.set(e, new v.SuperWeaponRules(t).readIni(i));
    });
  }
  buildWeaponsList(): void {
    let e = new Set<string>();
    e.add(this.general.dropPodWeapon);
    for (var t of this.superWeaponRules.values()) t.weaponType && e.add(t.weaponType);
    e.add(C.Weapon.NUKE_PAYLOAD_NAME);
    for (let a of [
      ...this.buildingRules.values(),
      ...this.aircraftRules.values(),
      ...this.vehicleRules.values(),
      ...this.infantryRules.values(),
    ])
      for (const weaponName of [
        a.deathWeapon,
        a.primary,
        a.secondary,
        a.elitePrimary,
        a.eliteSecondary,
        a.occupyWeapon,
        a.eliteOccupyWeapon,
        ...(a.weaponCount
          ? new Array(a.weaponCount)
              .fill(0)
              .map((e, t) => [a.getWeaponAtIndex(t), a.getEliteWeaponAtIndex(t)])
              .flat()
          : []),
      ]
        .filter(E.isNotNullOrUndefined)
        .filter((e) => '' !== e))
        e.add(weaponName);
    let s = 0;
    for (const weaponName of e) this.weaponTypes.set(s++, weaponName);
  }
}
__export_Rules = x;
export { __export_Rules as Rules };
