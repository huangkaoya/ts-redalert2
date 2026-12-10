import type { AggregatedShp } from './renderable/builder/ShpAggregator';
import type { ShpRenderSource } from '../data/ShpFrameSource';
import { Engine } from './Engine';
import { ImageFinder, type ImageFinderTheater, type ImageLookup } from './ImageFinder';
import { ObjectType } from './type/ObjectType';
import { ShpFile } from '../data/ShpFile';
import { TmpFile } from '../data/TmpFile';
import { VxlFile } from '../data/VxlFile';
import { HvaFile } from '../data/HvaFile';
import { Palette } from '../data/Palette';
import { BuildingAnimArtProps } from './renderable/entity/building/BuildingAnimArtProps';
import { collectBuildingAnimationResources } from './renderable/entity/building/BuildingShpHelper';
import { memoryCompressionResourceBudget as budget, type MemoryResourceLease } from '../util/MemoryResourceBudget';
import type { ArchiveFileLease } from '../data/vfs/Archive';
import type { Rules } from '../game/rules/Rules';
import type { Art } from '../game/art/Art';
import type { RenderableViewportGameObject } from './RenderableManagerTypes';
import type { VxlGeometryPool } from './renderable/builder/vxlGeometry/VxlGeometryPool';
import type { workerHostApi } from '../worker/workerHost';
import type { MapTmpFile } from './renderable/entity/map/MapTileLayerTypes';
import { LocomotorType } from '../game/type/LocomotorType';
import { BridgeOverlayTypes, OverlayBridgeType } from '../game/map/BridgeOverlayTypes';
import { DebrisRules } from '../game/rules/DebrisRules';
import { IniSection } from '../data/IniSection';
import { LeasedShpFile } from '../data/LeasedShpFile';
import { isShpFrameSource, type ShpFrameSource, type ShpSourceUsage, type ShpAllFramesLease } from '../data/ShpFrameSource';
import { ResourceNotResidentError } from '../data/vfs/ResourceNotResidentError';
import { TOY_DIAGNOSTIC_BUILD, isToyDiagnosticBuild } from '../diagnostics/ToyDiagnosticBuild';

export interface BattleResourceLease { finishMount(): void; release(): void; }
type ResidentEntry =
  | { kind: 'legacy'; references: number; source: ArchiveFileLease; allocation: MemoryResourceLease; allocationKey: object; unload(): void }
  | { kind: 'shp'; references: number; file: LeasedShpFile; allPins: Set<ShpAllFramesLease> };
type HeldFile = { name: string; allFrames?: ShpAllFramesLease; fullFile?: ShpFile };
export interface BattleResourceGame {
  rules: Pick<InstanceType<typeof Rules>, 'getObject' | 'getProjectile' | 'hasObject' | 'getOverlayId' | 'getOverlayName' | 'voxelAnimRules' | 'audioVisual'>;
  art: Pick<InstanceType<typeof Art>, 'getObject' | 'getAnimation' | 'getProjectile' | 'hasObject' | 'getIni'>;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Resource preparation canceled', 'AbortError');
}

/** Every synchronous renderer read is preceded by an explicit asynchronous lease. */
export class BattleResourceResidency {
  private readonly entries = new Map<string, ResidentEntry>();
  private readonly tiles = new Map<MapTmpFile, { references: number; lease: Pick<BattleResourceLease, 'release'> }>();
  private readonly pins: BattleResourceLease[] = [];
  private readonly buildings = new Map<string, number>();
  private readonly admissions = new Set<BattleResourceLease>();
  private queue: Promise<void> = Promise.resolve();
  private disposed = false;
  private readonly lifetime = new AbortController();
  private game?: BattleResourceGame;
  private finder?: InstanceType<typeof ImageFinder<ShpFile>>;
  private forcedDisguiseName?: string;
  readonly shpFrameSources: ImageLookup<ShpFrameSource> = {
    has: name => this.vfs().fileExists(name),
    get: name => {
      const entry = this.entries.get(name);
      if (entry?.kind === 'shp') return entry.file;
      if (this.vfs().fileExists(name)) throw new ResourceNotResidentError(name, 'world SHP sources');
      return undefined;
    },
  };

  constructor(
    private readonly geometryPool: Pick<InstanceType<typeof VxlGeometryPool>, 'prepareVisibleFile' | 'removeFile'>,
    private readonly workers: typeof workerHostApi,
    private readonly buildingImages?: Map<string, AggregatedShp<ShpRenderSource>>,
  ) {}

  bind(game: BattleResourceGame, theater: ImageFinderTheater): void {
    this.game = game;
    this.finder = new ImageFinder(Engine.getImages(), theater);
  }

  setForcedDisguiseName(name: string | undefined): void { this.forcedDisguiseName = name; }

  /** Essential small HUD artwork stays until the HUD is destroyed. */
  async pinFiles(names: Iterable<string>): Promise<void> {
    this.pins.push(await this.prepareFiles(names));
  }

  prepareResource(entity: RenderableViewportGameObject, signal?: AbortSignal): Promise<BattleResourceLease> {
    const game = this.requireGame();
    const debris = entity.type === ObjectType.Debris ? game.rules.voxelAnimRules.get(entity.name) : undefined;
    const art = entity.type === ObjectType.Projectile ? game.art.getProjectile(entity.name)
      : entity.type === ObjectType.Debris ? debris ? game.art.getObject(entity.name, ObjectType.VoxelAnim) : game.art.getAnimation(entity.name)
      : game.art.getObject(entity.name, entity.type);
    const rule = entity.type === ObjectType.Projectile ? game.rules.getProjectile(entity.name)
      : entity.type === ObjectType.Debris ? debris ?? new DebrisRules(ObjectType.Debris, game.art.getIni().getSection(entity.name) ?? new IniSection(entity.name))
      : game.rules.getObject(entity.name, entity.type);
    const names = new Set<string>();
    const usages = new Map<string, ShpSourceUsage>();
    const addImage = (filename: string, usage: ShpSourceUsage): void => {
      names.add(filename);
      if (usage === 'all-frames' || !usages.has(filename)) usages.set(filename, usage);
    };
    const image = (name: string, extension = art.useTheaterExtension, usage: ShpSourceUsage = 'all-frames'): void => {
      if (name) addImage(this.requireFinder().getFilename(name, extension), usage);
    };
    const voxel = (name: string): void => {
      name = name.toLowerCase();
      names.add(name + '.vxl');
      if (!art.noHva && Engine.voxelAnims.has(name + '.hva')) names.add(name + '.hva');
    };
    const animation = (name: string | undefined): void => {
      if (!name) return;
      const value = game.art.getAnimation(name);
      image(value.imageName, value.useTheaterExtension);
      if (value.customPaletteName && value.customPaletteName !== 'lib') names.add(value.customPaletteName + '.pal');
    };
    const baseName = entity.art.imageName.toLowerCase();
    const invisible = entity.type === ObjectType.Projectile ? game.rules.getProjectile(entity.name).inviso : rule.ini.getBool('Invisible');
    const proceduralSonic = entity.type === ObjectType.Projectile && entity.fromWeapon?.rules.isSonic === true;
    if (debris) {
      const source = debris.shareSource ? debris.shareSource + (debris.shareTurretData ? 'tur' : debris.shareBarrelData ? 'barl' : '') : baseName;
      names.add(source.toLowerCase() + '.vxl');
    } else if (!proceduralSonic && !invisible && baseName !== 'none' && baseName !== 'null') {
      if (art.isVoxel) voxel(baseName);
      else image(entity.art.imageName, entity.art.useTheaterExtension,
        entity.type === ObjectType.Building || entity.type === ObjectType.Infantry ? 'world-paged' : 'all-frames');
    }
    if (art.customPaletteName && art.customPaletteName !== 'lib') names.add(art.customPaletteName + '.pal');
    const alphaName = rule.alphaImage;
    if (alphaName && !['none', 'null'].includes(alphaName.toLowerCase())) image(alphaName, false);
    if ([ObjectType.Building, ObjectType.Infantry, ObjectType.Vehicle, ObjectType.Aircraft].includes(entity.type)) animation('BOMBCURS');
    if (entity.type === ObjectType.Vehicle || entity.type === ObjectType.Aircraft) {
      const techno = game.rules.getObject(entity.name, entity.type);
      if (techno.damageParticleSystems.length || entity.type === ObjectType.Aircraft) animation('SGRYSMK1');
      if (techno.locomotor === LocomotorType.Ship || techno.locomotor === LocomotorType.Hover) animation(game.rules.audioVisual.wake);
      if (entity.type === ObjectType.Aircraft && techno.missileSpawn) animation('V3TRAIL');
    }
    if (entity.type === ObjectType.Projectile) animation(art.trailer);
    if (entity.type === ObjectType.Debris) animation(rule.ini.getString('TrailerAnim'));
    const disguise = entity.disguiseTrait?.getDisguise();
    if (disguise) {
      const value = game.art.getObject(disguise.rules.name, disguise.rules.type);
      image(value.imageName, value.useTheaterExtension, entity.type === ObjectType.Infantry ? 'world-paged' : 'all-frames');
      if (value.customPaletteName && value.customPaletteName !== 'lib') names.add(value.customPaletteName + '.pal');
    }
    if (this.forcedDisguiseName && entity.type === ObjectType.Infantry && game.rules.getObject(entity.name, ObjectType.Infantry).isHuman) {
      const value = game.art.getObject(this.forcedDisguiseName, ObjectType.Infantry);
      image(value.imageName, value.useTheaterExtension, 'world-paged');
      if (value.customPaletteName && value.customPaletteName !== 'lib') names.add(value.customPaletteName + '.pal');
    }
    if (entity.type === ObjectType.Overlay) {
      const id = game.rules.getOverlayId(entity.name);
      if (BridgeOverlayTypes.isLowBridge(id)) {
        const concrete = BridgeOverlayTypes.getOverlayBridgeType(id) === OverlayBridgeType.Concrete;
        const first = concrete ? BridgeOverlayTypes.minLowBridgeConcreteId : BridgeOverlayTypes.minLowBridgeWoodId;
        const last = concrete ? BridgeOverlayTypes.maxLowBridgeConcreteId : BridgeOverlayTypes.maxLowBridgeWoodId;
        for (let index = first; index <= last; index++) {
          const value = game.art.getObject(game.rules.getOverlayName(index), ObjectType.Overlay);
          image(value.imageName, value.useTheaterExtension);
        }
      }
    }
    if (entity.type === ObjectType.Building) {
      if (art.bibShape) image(art.bibShape, art.useTheaterExtension, 'world-paged');
      if (art.art.getString('DamageFireOffset0')) {
        const fireNames = game.rules.audioVisual.fireNames;
        if (!fireNames?.length) throw new Error(`Building "${entity.name}" has fire offsets but no FireNames`);
        for (const name of fireNames) image(name, art.useTheaterExtension, 'world-paged');
      }
      const animations = new BuildingAnimArtProps();
      animations.read(art.art, game.art);
      const animationFiles = collectBuildingAnimationResources(
        animations,
        art,
        (name, extension) => this.requireFinder().getExistingFilename(name, extension),
        // The mounted renderer reports missing optional animation artwork, as before.
        () => {},
      );
      for (const filename of animationFiles.values()) addImage(filename, 'world-paged');
      const turret = rule.ini.getString('TurretAnim');
      if (turret) {
        if (rule.ini.getBool('TurretAnimIsVoxel')) {
          voxel(turret);
          const barrel = turret.toLowerCase().replace('tur', 'barl');
          if (barrel !== turret.toLowerCase() && Engine.voxels.has(barrel + '.vxl')) voxel(barrel);
        } else image(turret, art.useTheaterExtension, 'world-paged');
      }
    }
    if (entity.type === ObjectType.Vehicle && art.isVoxel) {
      if (baseName === 'trucka') voxel('truckb');
      if (baseName === 'truckb') voxel('trucka');
      if (rule.ini.getString('Spawns') && rule.ini.getBool('NoSpawnAlt')) voxel(baseName + 'wo');
      const unloading = rule.ini.getString('UnloadingClass');
      const unloadingImage = unloading && game.rules.hasObject(unloading, ObjectType.Vehicle)
        ? game.rules.getObject(unloading, ObjectType.Vehicle).imageName.toLowerCase() : undefined;
      if (unloadingImage) voxel(unloadingImage);
      if (rule.ini.getBool('Turret')) {
        const turretBase = rule.ini.getBool('IsSimpleDeployer') && rule.ini.getBool('DeployToLand') && unloadingImage
          ? unloadingImage : baseName;
        const count = rule.ini.getNumber('TurretCount', 1);
        const active = entity.turretNo;
        if (!Number.isInteger(count) || count < 1)
          throw new RangeError(`Vehicle "${entity.name}" TurretCount must be a positive integer, received ${count}`);
        if (typeof active !== 'number' || !Number.isInteger(active) || active < 0 || active >= count)
          throw new RangeError(`Vehicle "${entity.name}" active turret index must be an integer in 0..${count - 1}, received ${String(active)}`);
        const useMissingTurretPlaceholder = TOY_DIAGNOSTIC_BUILD && isToyDiagnosticBuild();
        for (let index = 0; index < count; index++) {
          const name = turretBase + `tur${index || ''}`;
          const filename = name + '.vxl';
          // Toy can display the missing-art placeholder for an absent turret.
          // Any turret listed in the VFS still has to pass normal preparation.
          const required = useMissingTurretPlaceholder ? this.vfs().fileExists(filename)
            : index === active || Engine.voxels.has(filename);
          if (required) voxel(name);
        }
        if (Engine.voxels.has(turretBase + 'barl.vxl')) voxel(turretBase + 'barl');
      }
    }
    return this.prepareRequests([...names].map(name => ({ name, usage: usages.get(name) ?? 'all-frames' })), signal, true).then((lease) => {
      if (entity.type !== ObjectType.Building) return lease;
      const name = entity.name;
      this.buildings.set(name, (this.buildings.get(name) ?? 0) + 1);
      return this.lease(() => {
        const remaining = (this.buildings.get(name) ?? 1) - 1;
        if (remaining) this.buildings.set(name, remaining);
        else { this.buildings.delete(name); this.releaseBuildingImage(name); }
        lease.release();
      }, () => lease.finishMount());
    });
  }

  prepareAnimation(name: string, signal?: AbortSignal, usage: ShpSourceUsage = 'all-frames'): Promise<BattleResourceLease> {
    const art = this.requireGame().art.getAnimation(name);
    const names = [this.requireFinder().getFilename(art.imageName, art.useTheaterExtension)];
    if (art.customPaletteName && art.customPaletteName !== 'lib') names.push(art.customPaletteName + '.pal');
    return this.prepareRequests(names.map(name => ({ name, usage })), signal, true);
  }

  prepareTiles(files: ReadonlySet<MapTmpFile>, signal?: AbortSignal): Promise<BattleResourceLease> {
    return this.enqueuePreparation(() => this.loadTiles(files, signal), true, signal);
  }

  private async loadTiles(files: ReadonlySet<MapTmpFile>, signal?: AbortSignal): Promise<BattleResourceLease> {
    const held: MapTmpFile[] = [];
    try {
      for (const file of files) {
        throwIfAborted(signal);
        if (this.disposed) throw new Error('Battle resources were disposed');
        const old = this.tiles.get(file);
        if (old) { old.references++; held.push(file); continue; }
        if (!(file instanceof TmpFile) || !file.filename) throw new Error('Viewport TMP requires indexed metadata');
        const source = await this.vfs().leaseFile(file.filename);
        try {
          throwIfAborted(signal);
          file.attachPixels(source.file);
          this.tiles.set(file, { references: 1, lease: source });
          held.push(file);
        } catch (error) { source.release(); throw error; }
      }
      throwIfAborted(signal);
      if (this.disposed) throw new Error('Battle resources were disposed');
      return this.lease(() => this.releaseTiles(held));
    } catch (error) { this.releaseTiles(held); throw error; }
  }

  /** Serial admission prevents simultaneous decode peaks and partial-group waits. */
  prepareFiles(names: Iterable<string>, signal?: AbortSignal, waitForMount = false): Promise<BattleResourceLease> {
    return this.prepareRequests([...names].map(name => ({ name, usage: 'all-frames' })), signal, waitForMount);
  }

  private prepareRequests(requests: Iterable<{ name: string; usage: ShpSourceUsage }>, signal?: AbortSignal, waitForMount = false): Promise<BattleResourceLease> {
    const keys = new Map<string, ShpSourceUsage>();
    for (const { name, usage } of requests) {
      const key = name.toLowerCase();
      if (usage === 'all-frames' || !keys.has(key)) keys.set(key, usage);
    }
    return this.enqueuePreparation(async () => {
      const held: HeldFile[] = [];
      try {
        throwIfAborted(signal);
        if (this.disposed) throw new Error('Battle resources were disposed');
        for (const [name, usage] of keys) {
          throwIfAborted(signal);
          const existing = this.entries.get(name);
          if (existing) existing.references++;
          else await this.load(name, signal);
          const record: HeldFile = { name }; held.push(record);
          const entry = this.entries.get(name)!;
          if (entry.kind === 'shp' && usage === 'all-frames') {
            const all = entry.file.acquireAllFrames();
            record.allFrames = all; record.fullFile = all.file;
            entry.allPins.add(all);
            Engine.images.set(name, all.file);
          }
        }
        throwIfAborted(signal);
        if (this.disposed) throw new Error('Battle resources were disposed');
        return this.lease(() => this.releaseFiles(held));
      } catch (error) { this.releaseFiles(held); throw error; }
    }, waitForMount, signal);
  }

  /** Keep the next decode behind the consumer's initial synchronous GPU allocations. */
  private enqueuePreparation(load: () => Promise<BattleResourceLease>, waitForMount: boolean, signal?: AbortSignal): Promise<BattleResourceLease> {
    let resolve!: (lease: BattleResourceLease) => void;
    let reject!: (error: unknown) => void;
    const result = new Promise<BattleResourceLease>((yes, no) => { resolve = yes; reject = no; });
    const run = async (): Promise<void> => {
      try {
        const source = await load();
        if (!waitForMount) { resolve(source); return; }
        let finish!: () => void;
        const mounted = new Promise<void>((yes) => { finish = yes; });
        const admission = this.lease(() => {
          this.admissions.delete(admission);
          signal?.removeEventListener('abort', abort);
          source.release();
        }, () => {
          signal?.removeEventListener('abort', abort);
          finish();
        });
        const abort = (): void => admission.release();
        this.admissions.add(admission);
        signal?.addEventListener('abort', abort, { once: true });
        if (this.disposed || signal?.aborted) admission.release();
        resolve(admission);
        await mounted;
      } catch (error) { reject(error); }
    };
    this.queue = this.queue.then(run, run);
    return result;
  }

  private async load(name: string, signal?: AbortSignal): Promise<void> {
    const extension = name.split('.').pop();
    const isShp = extension !== 'vxl' && extension !== 'hva' && extension !== 'pal';
    let releaseGuard = isShp ? Engine.images.requireExplicitPreparation(name) : undefined;
    if (isShp) Engine.images.clear(name);
    let source: ArchiveFileLease | undefined;
    let allocation: MemoryResourceLease | undefined;
    let unload: (() => void) | undefined;
    let shp: LeasedShpFile | undefined;
    try {
      source = await this.vfs().leaseFile(name);
      throwIfAborted(signal);
      if (isShp) {
        shp = LeasedShpFile.fromArchiveLease(source, releaseGuard);
        releaseGuard = undefined; // The source now owns the guard through its final raw owner.
        this.entries.set(name, { kind: 'shp', references: 1, file: shp, allPins: new Set() });
        return;
      }
      const bytes = extension === 'vxl' ? source.file.stream.byteLength * 32 : source.file.stream.byteLength;
      const allocationKey = {};
      const reservation = budget.reserveNow(bytes, { label: name, stage: 'decode', signal });
      try {
        if (extension === 'vxl') {
          const vxl = new VxlFile(source.file);
          Engine.voxels.set(name, vxl);
          unload = () => { this.geometryPool.removeFile(vxl); Engine.voxels.clear(name); };
          await this.geometryPool.prepareVisibleFile(vxl, name, this.workers, signal, this.lifetime.signal);
          // Meshes use section bounds/transforms; voxel object graphs are no longer needed.
          for (const section of vxl.sections) section.spans = [];
        } else if (extension === 'hva') {
          Engine.voxelAnims.set(name, new HvaFile(source.file));
          unload = () => Engine.voxelAnims.clear(name);
        } else if (extension === 'pal') {
          Engine.palettes.set(name, new Palette(source.file));
          unload = () => Engine.palettes.clear(name);
        } else throw new Error(`Unsupported resident resource "${name}"`);
        allocation = reservation.commit(allocationKey, unload, extension === 'vxl' ? Math.min(512, bytes) : bytes);
      } finally { reservation.release(); }
      this.entries.set(name, { kind: 'legacy', references: 1, source, allocation, allocationKey, unload });
    } catch (error) {
      if (allocation) { allocation.release(); budget.clearIdle(); }
      else unload?.();
      if (shp) shp.releaseOwner();
      else source?.release();
      throw error;
    } finally { releaseGuard?.(); }
  }

  private releaseFiles(files: HeldFile[]): void {
    for (const held of files) {
      const name = held.name;
      const entry = this.entries.get(name);
      held.allFrames?.release();
      if (entry?.kind === 'shp' && held.allFrames) {
        entry.allPins.delete(held.allFrames);
        if (!entry.file.getAllFramePinCount() && Engine.images.peek(name) === held.fullFile) Engine.images.clear(name);
      }
      if (!entry || --entry.references > 0) continue;
      if (entry.kind === 'shp') {
        entry.file.releaseOwner();
      } else {
        entry.allocation.release();
        // No idle source cache: the next viewport explicitly rereads the file.
        budget.remove(entry.allocationKey);
        entry.source.release();
      }
      this.entries.delete(name);
    }
  }

  private releaseBuildingImage(name: string): void {
    const cached = this.buildingImages?.get(name);
    this.buildingImages?.delete(name);
    if (!cached) return;
    if (isShpFrameSource(cached.file)) cached.file.releaseOwner();
    cached.imageIndexes.clear();
  }

  private releaseTiles(files: readonly MapTmpFile[]): void {
    for (const file of files) {
      const entry = this.tiles.get(file);
      if (!entry || --entry.references > 0) continue;
      if (file instanceof TmpFile) file.detachPixels();
      entry.lease.release();
      this.tiles.delete(file);
    }
  }
  private lease(release: () => void, finishMount: () => void = () => {}): BattleResourceLease {
    let done = false;
    let mounted = false;
    const finish = (): void => { if (!mounted) { mounted = true; finishMount(); } };
    return { finishMount: finish, release: () => { if (!done) { done = true; finish(); release(); } } };
  }
  private vfs(): NonNullable<typeof Engine.vfs> {
    if (!Engine.vfs) throw new Error('Battle resources require VFS');
    return Engine.vfs;
  }
  private requireGame(): BattleResourceGame { if (!this.game) throw new Error('Battle resource game not bound'); return this.game; }
  private requireFinder(): InstanceType<typeof ImageFinder<ShpFile>> { if (!this.finder) throw new Error('Battle image finder not bound'); return this.finder; }

  dispose(): void {
    this.lifetime.abort(new DOMException('Battle resource residency disposed', 'AbortError'));
    this.disposed = true;
    for (const admission of this.admissions) admission.release();
    for (const pin of this.pins) pin.release();
    this.pins.length = 0;
    for (const file of [...this.tiles.keys()]) {
      const entry = this.tiles.get(file)!;
      entry.references = 1;
      this.releaseTiles([file]);
    }
    for (const name of this.buildings.keys()) this.releaseBuildingImage(name);
    this.buildings.clear();
    for (const [name, entry] of [...this.entries]) {
      if (entry.kind === 'shp') for (const pin of entry.allPins) {
        const file = pin.file;
        pin.release();
        if (Engine.images.peek(name) === file) Engine.images.clear(name);
      }
      entry.references = 1; this.releaseFiles([{ name }]);
    }
    this.game = undefined; this.finder = undefined;
  }
}
