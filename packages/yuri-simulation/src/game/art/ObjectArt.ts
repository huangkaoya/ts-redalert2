import { Coords } from '../Coords';
import { LandType } from '../type/LandType';
import { ObjectType } from '../../engine/type/ObjectType';
import { PaletteType } from '../../engine/type/PaletteType';
import { LightingType } from '../../engine/type/LightingType';
import { OverlayRules } from '../rules/OverlayRules';
import { ProjectileRules } from '../rules/ProjectileRules';
import { TechnoRules } from '../rules/TechnoRules';
import { TerrainRules } from '../rules/TerrainRules';
import { ObjectRules } from '../rules/ObjectRules';
import { FlhCoords } from './FlhCoords';
import { SequenceReader, type SequenceParams } from './SequenceReader';
import { Vector2 } from '../math/Vector2';
import { Vector3 } from '../math/Vector3';
import type { IniSection } from '../../data/IniSection';

/** Art.ini root — IniFile or any section bag with nested getSection. */
interface ArtIni {
  getSection(name: string): IniSection | undefined;
}

interface RotorArt {
  name: string;
  axis: Vector3;
  speed: number | undefined;
  idleSpeed: number | undefined;
}

interface MuzzleFlashArt {
  x: number;
  y: number;
}

/**
 * ObjectArt only depends on ObjectRules at construction time. Concrete rule
 * subclasses are retained at runtime for the palette, lighting and geometry
 * branches below.
 */
/** Rules accepted by ObjectArt — ObjectRules and subclasses (ProjectileRules, etc.). */
export type ObjectArtRules = InstanceType<typeof ObjectRules>;
type TechnoObjectRules = InstanceType<typeof TechnoRules>;
type FlhCoordinates = InstanceType<typeof FlhCoords>;

let __export_ObjectArt: typeof ObjectArt;
class ObjectArt {
  static readonly DEFAULT_LINE_TRAIL_DEC = 16;
  static readonly MISSING_CAMEO = 'xxicon';

  type: ObjectType;
  rules: ObjectArtRules;
  art: IniSection;
  sequences = new Map<unknown, SequenceParams>();
  dockingOffsets: Vector3[] = [];
  image!: string;
  report: string | undefined;
  rotors: RotorArt[] | undefined;
  noHva!: boolean;
  startSound: string | undefined;
  muzzleFlash: MuzzleFlashArt[] | undefined;
  paletteType!: PaletteType;
  lightingType!: LightingType;
  customPaletteName: string | undefined;
  remapable!: boolean;
  flat!: boolean;
  queueingCell: Vector2 | undefined;
  demandLoad!: boolean;
  useLineTrail!: boolean;
  lineTrailColor: number[] | undefined;
  lineTrailColorDecrement: number | undefined;
  crater!: boolean;
  forceBigCraters!: boolean;
  scorch!: boolean;
  height!: number;
  isVoxel!: boolean;
  occupyHeight!: number;
  canHideThings!: boolean;
  canBeHidden!: boolean;
  addOccupy!: Vector2[];
  removeOccupy!: Vector2[];
  rotates!: boolean;
  toOverlay: string | undefined;

  static getDefaultPalette(objectType: ObjectType): PaletteType {
    switch (objectType) {
      case ObjectType.Building:
      case ObjectType.Aircraft:
      case ObjectType.Infantry:
      case ObjectType.Vehicle:
      case ObjectType.Projectile:
      case ObjectType.VoxelAnim:
        return PaletteType.Unit;
      case ObjectType.Overlay:
        return PaletteType.Overlay;
      case ObjectType.Smudge:
      case ObjectType.Terrain:
        return PaletteType.Iso;
      default:
        ObjectType.Animation;
        return PaletteType.Anim;
    }
  }

  static getDefaultLighting(objectType: ObjectType): LightingType {
    switch (objectType) {
      case ObjectType.Animation:
        return LightingType.None;
      case ObjectType.Aircraft:
      case ObjectType.Building:
      case ObjectType.Infantry:
      case ObjectType.Vehicle:
        return LightingType.Ambient;
      case ObjectType.Projectile:
      case ObjectType.VoxelAnim:
        return LightingType.Global;
      case ObjectType.Overlay:
      case ObjectType.Smudge:
      case ObjectType.Terrain:
      default:
        return LightingType.Full;
    }
  }

  static getDefaultRemapability(objectType: ObjectType): boolean {
    switch (objectType) {
      case ObjectType.Aircraft:
      case ObjectType.Building:
      case ObjectType.Infantry:
      case ObjectType.Vehicle:
        return true;
      case ObjectType.Overlay:
      case ObjectType.Smudge:
      case ObjectType.Terrain:
      case ObjectType.Animation:
      case ObjectType.Projectile:
      case ObjectType.VoxelAnim:
        return false;
      default:
        throw new Error('Unknown object type ' + objectType);
    }
  }

  static getDefaultDrawOffset(objectType: ObjectType): Vector2 {
    switch (objectType) {
      case ObjectType.Animation:
      case ObjectType.Building:
      case ObjectType.Vehicle:
      case ObjectType.Infantry:
      case ObjectType.Overlay:
      case ObjectType.Smudge:
      case ObjectType.Projectile:
      case ObjectType.VoxelAnim:
        return new Vector2(0, 0);
      case ObjectType.Terrain:
      case ObjectType.Aircraft:
        return new Vector2(0, (Coords.ISO_TILE_SIZE + 1) / 2);
      default:
        throw new Error('Unknown object type ' + objectType);
    }
  }

  static getDefaultShadow(objectType: ObjectType): boolean {
    switch (objectType) {
      case ObjectType.Overlay:
      case ObjectType.Building:
      case ObjectType.Infantry:
      case ObjectType.Terrain:
      case ObjectType.Vehicle:
      case ObjectType.Aircraft:
        return true;
      default:
      case ObjectType.Smudge:
      case ObjectType.Animation:
      case ObjectType.Projectile:
      case ObjectType.VoxelAnim:
        return false;
    }
  }

  static getDefaultHeight(objectType: ObjectType): number {
    switch (objectType) {
      case ObjectType.Building:
        return 2;
      case ObjectType.Infantry:
      case ObjectType.Vehicle:
      case ObjectType.Aircraft:
        return 1;
      default:
        return 0;
    }
  }

  static factory(objectType: ObjectType, rules: ObjectArtRules, artIni: ArtIni, artSection: IniSection): ObjectArt {
    const result = new this(objectType, rules, artSection);
    if (objectType === ObjectType.Infantry) {
      const sequenceName = artSection.getString('Sequence');
      const sequenceSection = sequenceName ? artIni.getSection(sequenceName) : undefined;
      if (sequenceSection) result.sequences = new SequenceReader().readIni(sequenceSection);
    }
    return result;
  }

  constructor(objectType: ObjectType, rules: ObjectArtRules, art: IniSection) {
    ((this.type = objectType), (this.rules = rules), (this.art = art), this.init());
  }

  private init(): void {
    ((this.image = [ObjectType.Infantry, ObjectType.Vehicle, ObjectType.Aircraft].includes(this.type)
      ? ''
      : this.art.getString('Image')),
      (this.report = this.art.getString('Report') || undefined),
      this.readRotors(),
      (this.noHva = this.art.getBool('NoHVA')),
      (this.startSound = this.art.getString('StartSound') || undefined),
      this.readMuzzleFlash(),
      this.readPaletteAndLightingTypes(),
      this.readRemapability(),
      this.readFlatness(),
      this.readDockingOffsets());
    const queueingCell = this.art.getNumberArray('QueueingCell');
    ((this.queueingCell = queueingCell.length ? new Vector2(queueingCell[0], queueingCell[1]) : undefined),
      (this.demandLoad = this.art.getBool('DemandLoad')));
    const useLineTrail = this.art.getBool('UseLineTrail');
    const lineTrailColor = this.art.getNumberArray('LineTrailColor');
    const lineTrailColorDecrement = this.art.getNumber('LineTrailColorDecrement', ObjectArt.DEFAULT_LINE_TRAIL_DEC);
    (useLineTrail && lineTrailColor.length
      ? ((this.useLineTrail = true),
        (this.lineTrailColor = lineTrailColor),
        (this.lineTrailColorDecrement = lineTrailColorDecrement))
      : (this.useLineTrail = false),
      (this.crater = this.art.getBool('Crater')),
      (this.forceBigCraters = this.art.getBool('ForceBigCraters')),
      (this.scorch = this.art.getBool('Scorch')),
      (this.height = this.art.getNumber('Height', ObjectArt.getDefaultHeight(this.type))),
      (this.isVoxel = this.art.getBool('Voxel')),
      (this.occupyHeight = this.art.getNumber('OccupyHeight', this.height)),
      this.type === ObjectType.Building
        ? (this.canHideThings = this.art.getBool('CanHideThings', true))
        : (this.canHideThings = false),
      (this.canBeHidden = this.art.getBool('CanBeHidden', true)),
      (this.addOccupy = this.readAddRemoveOccupy('AddOccupy')),
      (this.removeOccupy = this.readAddRemoveOccupy('RemoveOccupy')),
      (this.rotates = this.art.getBool('Rotates')),
      (this.toOverlay = this.art.getString('ToOverlay') || undefined));
  }

  get imageName(): string {
    return (this.image || this.rules.imageName) + (this.rules.alternateArcticArt ? 'A' : '');
  }

  get cameo(): string {
    return (this.art.getString('Cameo') || ObjectArt.MISSING_CAMEO).toLowerCase();
  }

  get altCameo(): string {
    return (this.art.getString('AltCameo') || this.cameo).toLowerCase();
  }

  get useTheaterExtension(): boolean {
    return this.art.getBool('Theater');
  }

  /** Highest gate animation stage. RA2's GateStages=9 addresses frames 0..9. */
  get gateStages(): number {
    return Math.max(0, Math.floor(this.art.getNumber('GateStages')));
  }

  private readPaletteAndLightingTypes(): void {
    ((this.paletteType = PaletteType.Default),
      (this.lightingType = LightingType.Default),
      this.rules instanceof OverlayRules &&
        this.rules.noUseTileLandType &&
        ((this.paletteType = PaletteType.Iso), (this.lightingType = LightingType.Full)),
      this.art.getBool('TerrainPalette') || this.art.getBool('ShouldUseCellDrawer')
        ? (this.paletteType = PaletteType.Iso)
        : this.art.getBool('AnimPalette')
          ? ((this.paletteType = PaletteType.Anim), (this.lightingType = LightingType.None))
          : this.art.getString('Palette') &&
            ((this.paletteType = PaletteType.Custom), (this.customPaletteName = this.art.getString('Palette'))),
      this.art.getBool('AltPalette') && (this.paletteType = PaletteType.Unit),
      (this.rules instanceof OverlayRules || this.rules instanceof TechnoRules) &&
        this.rules.wall &&
        ((this.paletteType = PaletteType.Unit), (this.lightingType = LightingType.Ambient)),
      (this.rules instanceof TerrainRules || this.rules instanceof TechnoRules) &&
        this.rules.gate &&
        (this.paletteType = PaletteType.Unit),
      this.rules instanceof TerrainRules &&
        this.rules.spawnsTiberium &&
        ((this.paletteType = PaletteType.Unit), (this.lightingType = LightingType.None)),
      this.rules instanceof OverlayRules &&
        (this.rules.isVeins && ((this.paletteType = PaletteType.Unit), (this.lightingType = LightingType.None)),
        this.rules.isVeinholeMonster && ((this.paletteType = PaletteType.Unit), (this.lightingType = LightingType.None)),
        this.rules.tiberium && (this.lightingType = LightingType.None),
        this.rules.land === LandType.Railroad &&
          ((this.paletteType = PaletteType.Iso), (this.lightingType = LightingType.Full)),
        this.rules.crate && ((this.paletteType = PaletteType.Iso), (this.lightingType = LightingType.Full))),
      this.paletteType === PaletteType.Default && (this.paletteType = ObjectArt.getDefaultPalette(this.type)),
      this.lightingType === LightingType.Default && (this.lightingType = ObjectArt.getDefaultLighting(this.type)));
  }

  private readRemapability(): void {
    ((this.remapable = ObjectArt.getDefaultRemapability(this.type)),
      this.art.getBool('TerrainPalette') || this.art.getBool('AnimPalette')
        ? (this.remapable = false)
        : this.rules instanceof ProjectileRules && this.rules.firersPalette && (this.remapable = true));
  }

  private readFlatness(): void {
    let flat = false;
    (this.type === ObjectType.Building || this.type === ObjectType.Animation
      ? (flat = this.art.getBool('Flat'))
      : this.type === ObjectType.Smudge && (flat = true),
      this.rules instanceof OverlayRules && (this.rules.wall || this.rules.crate || this.rules.isARock || (flat = true)),
      (this.flat = flat));
  }

  private readRotors(): void {
    const rotorNames = this.art.getArray('Rotors');
    if (rotorNames.length) {
      const rotors: RotorArt[] = [];
      for (let index = 0; index < rotorNames.length; ++index) {
        const axis = this.art.getNumberArray(`Rotor${index + 1}Axis`, undefined, [0, 1, 0]);
        rotors.push({
          name: rotorNames[index],
          axis: new Vector3(-axis[2], -axis[0], axis[1]).normalize() as Vector3,
          speed: this.art.getNumber(`Rotor${index + 1}Rate`) || undefined,
          idleSpeed: this.art.getNumber(`Rotor${index + 1}IdleRate`) || undefined,
        });
      }
      rotors.length && (this.rotors = rotors);
    }
  }

  private readMuzzleFlash(): void {
    let index = 0;
    let key = 'MuzzleFlash' + index;
    const muzzleFlash: MuzzleFlashArt[] = [];
    while (this.art.has(key)) {
      const [x, y] = this.art.getNumberArray(key);
      (muzzleFlash.push({ x, y }), index++, (key = 'MuzzleFlash' + index));
    }
    this.muzzleFlash = muzzleFlash.length ? muzzleFlash : undefined;
  }

  private readDockingOffsets(): void {
    if (this.type === ObjectType.Building) {
      const numberOfDocks = (this.rules as TechnoObjectRules).numberOfDocks;
      for (let index = 0; index < numberOfDocks; index++) {
        const [x, y, z] = this.art.getNumberArray('DockingOffset' + index, /,\s*/, [0, 0, 0]);
        this.dockingOffsets.push(new Vector3(x, z, y));
      }
    }
  }

  private readAddRemoveOccupy(key: string): Vector2[] {
    let index = 0;
    const cells: Vector2[] = [];
    for (;;) {
      const values = this.art.getNumberArray(key + ++index);
      if (!values.length) break;
      cells.push(new Vector2(values[0], values[1]));
    }
    return cells;
  }

  get bibShape(): string {
    return this.art.getString('BibShape');
  }

  get foundation(): { width: number; height: number } {
    const [width, height] = this.art.getString('Foundation', '1x1').split(/x/i);
    return { width: parseInt(width, 10), height: parseInt(height, 10) };
  }

  get foundationCenter(): Vector2 {
    return new Vector2(Math.floor(this.foundation.width / 2 - 0.5), Math.floor(this.foundation.height / 2 - 0.5));
  }

  getDrawOffset(): Vector2 {
    if (this.rules instanceof TerrainRules && this.rules.spawnsTiberium) return new Vector2(0, 0);
    const offset = ObjectArt.getDefaultDrawOffset(this.type);
    return (
      this.rules instanceof OverlayRules && this.rules.isARock && (offset.y += (Coords.ISO_TILE_SIZE + 1) / 2),
      offset
    );
  }

  get hasShadow(): boolean {
    return this.art.getBool('Shadow', ObjectArt.getDefaultShadow(this.type)) && !this.rules.noShadow;
  }

  get turretOffset(): number {
    return this.art.getNumber('TurretOffset');
  }

  get facings(): number {
    return this.art.getNumber('Facings', 8);
  }

  get walkFrames(): number {
    return this.art.getNumber('WalkFrames');
  }

  get firingFrames(): number {
    return this.art.getNumber('FiringFrames');
  }

  get standingFrames(): number {
    return this.art.getNumber('StandingFrames', 1);
  }

  get startWalkFrame(): number {
    return this.art.getNumber('StartWalkFrame', 0);
  }

  get startStandFrame(): number {
    return this.art.getNumber('StartStandFrame', this.walkFrames * this.facings);
  }

  get startFiringFrame(): number {
    return this.art.getNumber('StartFiringFrame', (this.walkFrames + this.standingFrames) * this.facings);
  }

  get isFlamingGuy(): boolean {
    return this.art.getBool('IsFlamingGuy');
  }

  get runningFrames(): number {
    return this.art.getNumber('RunningFrames');
  }

  get crawls(): boolean {
    return this.art.getBool('Crawls', true);
  }

  get primaryFireFlh(): FlhCoordinates {
    return new FlhCoords(this.art.getNumberArray('PrimaryFireFLH'));
  }

  get elitePrimaryFireFlh(): FlhCoordinates {
    const values = this.art.getNumberArray('ElitePrimaryFireFLH');
    return values.length ? new FlhCoords(values) : this.primaryFireFlh;
  }

  get primaryFirePixelOffset(): number[] {
    return this.art.getNumberArray('PrimaryFirePixelOffset');
  }

  get secondaryFirePixelOffset(): number[] {
    return this.art.getNumberArray('SecondaryFirePixelOffset');
  }

  get secondaryFireFlh(): FlhCoordinates {
    return new FlhCoords(this.art.getNumberArray('SecondaryFireFLH'));
  }

  get secondSpawnOffset(): FlhCoordinates {
    return new FlhCoords(this.art.getNumberArray('SecondSpawnOffset'));
  }

  get eliteSecondaryFireFlh(): FlhCoordinates {
    const values = this.art.getNumberArray('EliteSecondaryFireFLH');
    return values.length ? new FlhCoords(values) : this.secondaryFireFlh;
  }

  getAlternateFireFlh(index: number): FlhCoordinates | undefined {
    const coordinates = this.art.getNumberArray(`AlternateFLH${index}`);
    if (coordinates.length) return new FlhCoords(coordinates);
  }

  getSpecialWeaponFlh(index: number): FlhCoordinates {
    return new FlhCoords(this.art.getNumberArray(`Weapon${index + 1}FLH`));
  }

  get fireUp(): number {
    return this.art.getNumber('FireUp') || this.art.getNumber('DelayedFireDelay');
  }

  get isAnimDelayedFire(): boolean {
    return this.art.getBool('IsAnimDelayedFire');
  }

  get zShapePointMove(): number[] {
    return this.art.getNumberArray('ZShapePointMove');
  }

  get zAdjust(): number {
    return this.art.getNumber('ZAdjust');
  }

  get trailer(): string {
    return this.art.getString('Trailer');
  }

  get spawnDelay(): number {
    return this.art.getNumber('SpawnDelay', 1);
  }

  get translucent(): boolean {
    return this.art.getBool('Translucent');
  }

  get translucency(): number {
    let value = (this.art.getNumber('Translucency', 0) / 25) * 25;
    return (value /= 100);
  }
}
__export_ObjectArt = ObjectArt;
export { __export_ObjectArt as ObjectArt };
