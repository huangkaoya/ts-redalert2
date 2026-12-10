import * as __dep0 from '../data/IniFile';
import * as __dep1 from '../data/ShpFile';
import * as __dep2 from '../data/VxlFile';
import * as __dep3 from '../data/TmpFile';
import * as __dep4 from '../data/Palette';
import * as __dep5 from './Theater';
import * as __dep6 from './TheaterType';
import * as __dep7 from '../version';
import * as __dep8 from '../data/vfs/VirtualFileSystem';
import * as __dep9 from '../data/vfs/RealFileSystem';
import * as __dep10 from './LazyResourceCollection';
import * as __dep11 from '../data/WavFile';
import * as __dep12 from './LazyAsyncResourceCollection';
import * as __dep13 from '../data/Mp3File';
import * as __dep14 from './mixDatabase';
import * as __dep15 from './gameRes/GameResSource';
import * as __dep16 from '../data/Crc32';
import * as __dep17 from '../game/ini/GameModes';
import * as __dep18 from '../util/string';
import * as __dep19 from './MapList';
import * as __dep20 from '../data/HvaFile';
import * as __dep21 from '../game/ini/MixinRulesType';
import * as __dep22 from './EngineType';
import type { EngineResourceRegistry, EngineRfsSettings, EngineRuntimeState, EngineTheaterSettings } from './EngineTypes';
import { applyWerhdOverlayIniFallback } from './gameRes/CurrentGenResources';
import { applyModCountryPresentation } from '../game/rules/CountryPresentation';
import { installRaceMaps } from '../game/race/RaceMapRegistry';
import { describeMapSource, reportMapIncident } from './MapIncident';
import type { EngineType } from './EngineType';
import type { GameResSource } from './gameRes/GameResSource';
import type { TheaterType } from './TheaterType';
import { LazyAudioResourceCollection } from './LazyAudioResourceCollection';
import type { RealFileSystemDir } from '../data/vfs/RealFileSystemDir';

const h = __dep0;
const i = __dep1;
const r = __dep2;
const s = __dep3;
const a = __dep4;
const n = __dep5;
const o = __dep6;
const l = __dep7;
const u = __dep8;
const d = __dep9;
const g = __dep10;
const p = __dep11;
const m = __dep12;
const f = __dep13;
const y = __dep14;
const T = __dep15;
const v = __dep16;
const b = __dep17;
const S = __dep18;
const w = __dep19;
const E = __dep20;
const C = __dep21;
const x = __dep22;

export class Engine {
    static UI_ANIM_SPEED: number;
    static rfsSettings: EngineRfsSettings;
    static supportedMapTypes: Map<EngineType, string[]>;
    static images: EngineResourceRegistry['images'];
    static voxels: EngineResourceRegistry['voxels'];
    static voxelAnims: EngineResourceRegistry['voxelAnims'];
    static sounds: EngineResourceRegistry['sounds'];
    static themes: EngineResourceRegistry['themes'];
    static taunts: EngineResourceRegistry['taunts'];
    static iniFiles: EngineResourceRegistry['iniFiles'];
    static tileData: EngineResourceRegistry['tileData'];
    static palettes: EngineResourceRegistry['palettes'];
    static theaters: EngineResourceRegistry['theaters'];
    static theaterSettings: Map<EngineType, EngineTheaterSettings[]>;
    static mixinRulesFileNames: Map<number, string>;
    static customMpModesFileName: string;
    static shroudFileName: string;
    static activeEngine: EngineRuntimeState['activeEngine'];
    static activeTheater: EngineRuntimeState['activeTheater'];
    static activeMod: EngineRuntimeState['activeMod'];
    static art: EngineRuntimeState['art'];
    static ai: EngineRuntimeState['ai'];
    static gameResSource: EngineRuntimeState['gameResSource'];
    static mapList: EngineRuntimeState['mapList'];
    static modHash: EngineRuntimeState['modHash'];
    static rfs: EngineRuntimeState['rfs'];
    static rules: EngineRuntimeState['rules'];
    static vfs: EngineRuntimeState['vfs'];
    static getVersion() {
      return l.version.split('.').slice(0, 2).join('.');
    }
    static getModHash() {
      if (!this.modHash) throw new Error('Rules must be loaded first');
      return this.modHash;
    }
    static getActiveMod() {
      return this.activeMod;
    }
    static setActiveMod(e: string | undefined): void {
      this.activeMod = e;
    }
    static initGameResSource(e: GameResSource): void {
      this.gameResSource = e;
    }
    static resetGameResources(): void {
      this.vfs = undefined;
      this.mapList = undefined;
      this.art = undefined;
      this.rules = undefined;
      this.ai = undefined;
      this.modHash = undefined;
      this.iniFiles.clear();
      this.images.clear();
      this.palettes.clear();
      this.sounds.clear();
      this.theaters.clear();
      this.tileData.clear();
      this.voxels.clear();
      this.voxelAnims.clear();
    }
    static async initRfs(e: FileSystemDirectoryHandle): Promise<InstanceType<typeof d.RealFileSystem>> {
      let t = (this.rfs = new d.RealFileSystem());
      return (t.addRootDirectoryHandle(e), t);
    }
    static async initVfs(e: InstanceType<typeof d.RealFileSystem>, t: { info(message: string): void }): Promise<InstanceType<typeof u.VirtualFileSystem>> {
      return (
        (this.vfs = new u.VirtualFileSystem(e, t)),
        c.iniFiles.setVfs(this.vfs),
        c.palettes.setVfs(this.vfs),
        c.images.setVfs(this.vfs),
        c.voxels.setVfs(this.vfs),
        c.voxelAnims.setVfs(this.vfs),
        c.tileData.setVfs(this.vfs),
        c.sounds.setVfs(this.vfs),
        c.themes.setDir(await this.rfs?.findDirectory(c.rfsSettings.musicDir)),
        c.taunts.setDir(await this.rfs?.findDirectory(c.rfsSettings.tauntsDir)),
        this.vfs
      );
    }
    static supportsTheater(t: TheaterType): boolean {
      var e = this.getActiveEngine();
      return this.theaterSettings.get(e)?.some((e) => e.type === t) || !1;
    }
    static getTheaterSettings(e: EngineType, t: TheaterType): EngineTheaterSettings {
      if (!this.theaterSettings.has(e)) throw new Error('Unknown engineType "' + e);
      const settings = this.theaterSettings.get(e);
      if (!settings) throw new Error('Unknown engineType "' + e);
      const i = settings.find((setting) => setting.type === t);
      if (!i) throw new Error(`Unsupported theater "${o.TheaterType[t]}"`);
      return i;
    }
    static async loadTheater(e: TheaterType): Promise<NonNullable<EngineRuntimeState['activeTheater']>> {
      if (!c.rules || !c.art) throw new Error('Rules and art should be loaded first');
      if (void 0 === c.gameResSource) throw new Error('No gameResSource is set');
      const engineType = c.getActiveEngine();
      const settings = c.getTheaterSettings(engineType, e);
      if (c.gameResSource !== T.GameResSource.Cdn) for (const mix of settings.mixes) await c.vfs!.addMixFile(mix);
      const cachedTheater = c.theaters.get(e);
      if (cachedTheater) {
        c.activeTheater = cachedTheater;
        return cachedTheater;
      }
      const theaterIni = c.getTheaterIni(engineType, e);
      const tileData = c.getTileData();
      const theater = n.Theater.factory(e, theaterIni, settings, tileData, c.palettes);
      c.theaters.set(e, theater);
      c.activeTheater = theater;
      return theater;
    }
    static unloadTheater(e: TheaterType): void {
      if (c.vfs) {
        var t,
          i = c.getActiveEngine();
        for (t of c.getTheaterSettings(i, e).mixes) c.vfs.removeArchive(t);
      }
    }
    /** Call only between matches, before loading new theater archives. */
    static clearTheaterCache(): void {
      // TMP pixel views keep their original MIX backing buffer alive. Drop
      // both owning roots before a new archive is read, preserving VFS order.
      this.activeTheater = undefined;
      this.theaters.clear();
      this.tileData.clear();
    }
    static unloadSideMixData() {
      for (const mixName of ['sidec01.mix', 'sidec02.mix', 'sidec02md.mix', 'sidec01cd.mix', 'sidec02cd.mix']) {
        const entries = y.mixDatabase.get(mixName);
        if (!entries) {
          console.warn(`Mix "${mixName}" not found in mix database`);
          continue;
        }
        for (const fileName of entries) {
          (fileName.split('.').pop() === 'pal' ? c.palettes : c.images).clear(fileName);
        }
      }
    }
    static getTheaterIni(e: EngineType, t: TheaterType): InstanceType<typeof h.IniFile> {
      var i = c.getTheaterSettings(e, t).theaterIni;
      return c.getIni(i);
    }
    static loadRules() {
      const rulesFileName = this.getFileNameVariant('rules.ini');
      const artFileName = this.getFileNameVariant('art.ini');
      const aiFileName = this.getFileNameVariant('ai.ini');
      const rules = this.iniFiles.get(rulesFileName);
      const art = this.iniFiles.get(artFileName);
      const ai = this.iniFiles.get(aiFileName);
      if (!rules) throw new Error(`Rules "${rulesFileName}" not found`);
      if (!art) throw new Error(`Art "${artFileName}" not found`);
      if (!ai) throw new Error(`AI "${aiFileName}" not found`);
      c.art = art.clone();
      c.rules = c.patchAudioVisualRules(rules.clone());
      if (this.vfs && (this.getActiveMod() || this.activeEngine === x.EngineType.YurisRevenge)) {
        // The shared WERHD overlay carries its UI extensions under the unqualified INI names.
        const rotorSections = this.activeEngine === x.EngineType.YurisRevenge ? ['SHAD', 'SCHP'] : [];
        applyWerhdOverlayIniFallback(this.vfs, c.rules, c.art, 'rules.ini', 'art.ini', rotorSections);
        const modRules = this.vfs.openModFile(rulesFileName);
        if (modRules) applyModCountryPresentation(c.rules, new h.IniFile(modRules));
      }
      c.ai = ai;
      c.modHash = c.computeModHash();
    }
    static patchAudioVisualRules(i: InstanceType<typeof h.IniFile>): InstanceType<typeof h.IniFile> {
      if (this.activeEngine === x.EngineType.YurisRevenge) {
        let t = i.getSection('General');
        if (t) {
          let e = i.getSection('AudioVisual');
          var r;
          for (r of [
            'DamageFireTypes',
            'OreTwinkle',
            'BarrelExplode',
            'BarrelDebris',
            'BarrelParticle',
            'NukeTakeOff',
            'Wake',
            'DropPod',
            'DeadBodies',
            'MetallicDebris',
            'BridgeExplosions',
            'IonBlast',
            'IonBeam',
            'WeatherConClouds',
            'WeatherConBolts',
            'WeatherConBoltExplosion',
            'DominatorWarhead',
            'DominatorDamage',
            'DominatorCaptureRange',
            'DominatorFirstAnim',
            'DominatorSecondAnim',
            'DominatorFireAtPercentage',
            'ChronoPlacement',
            'ChronoBeam',
            'ChronoBlast',
            'ChronoBlastDest',
            'WarpIn',
            'WarpOut',
            'WarpAway',
            'IronCurtainInvokeAnim',
            'ForceShieldInvokeAnim',
            'WeaponNullifyAnim',
            'ChronoSparkle1',
            'InfantryExplode',
            'FlamingInfantry',
            'InfantryHeadPop',
            'InfantryNuked',
            'InfantryVirus',
            'InfantryBrute',
            'InfantryMutate',
            'Behind',
            'MoveFlash',
            'Parachute',
            'BombParachute',
            'DropZoneAnim',
            'EMPulseSparkles',
          ])
            e?.set(r, t.getString(r));
        }
      }
      return i;
    }
    static computeModHash() {
      if (!this.vfs) throw new Error('VFS not initialized');
      let e = [
        this.customMpModesFileName,
        this.shroudFileName,
        this.getFileNameVariant('rules.ini'),
        this.getFileNameVariant('art.ini'),
        this.getFileNameVariant('ai.ini'),
        ...c.mixinRulesFileNames.values(),
      ];
      var t,
        i,
        r,
        s = this.theaterSettings.get(this.getActiveEngine());
      if (!s) throw new Error('Unsupported engineType "' + this.getActiveEngine());
      for (t of s) e.push(t.theaterIni);
      let a = this.getMpModes();
      for (i of a.getAll()) e.push(i.rulesOverride);
      let n = new v.Crc32();
      for (r of e) {
        // Hash the established archive order, including shroud, independently of media overlays.
        var o = this.vfs.openFileFromArchives(r).stream;
        n.append(new Uint8Array(o.buffer, o.byteOffset, o.byteLength));
      }
      return (n.append(S.binaryStringToUint8Array(this.getVersion())), n.get());
    }
    static getRules() {
      if (!c.rules) throw new Error('Rules must be loaded first');
      return c.rules;
    }
    static getArt() {
      if (!c.art) throw new Error('Art must be loaded first');
      return c.art;
    }
    static getAi() {
      if (!c.ai) throw new Error('AI must be loaded first');
      return c.ai;
    }
    static getFileNameVariant(e: string): string {
      var t = this.getActiveEngine();
      let i;
      if (t === x.EngineType.YurisRevenge) i = 'md';
      else {
        if (t !== x.EngineType.RedAlert2) throw new Error('Unsupported engine type ' + x.EngineType[t]);
        i = '';
      }
      return i ? e.replace(/\.([^.]+)$/, i + '.$1') : e;
    }
    static getMpModes() {
      return new b.GameModes(this.getIni(this.customMpModesFileName), (e) => this.getIni(e));
    }
    static getSoundIni() {
      var e = this.getIni('soundcd.ini');
      const t = this.getIni(this.getFileNameVariant('sound.ini'));
      return t.clone().mergeWith(e);
    }
    static getUiIni() {
      var e = this.getFileNameVariant('ui.ini');
      return this.getIni(e);
    }
    static getIni(e: string): InstanceType<typeof h.IniFile> {
      if (!this.iniFiles.has(e)) throw new Error(`INI file ${e} not found.`);
      return this.iniFiles.get(e)!;
    }
    static async loadMapList() {
      if (!this.vfs) throw new Error('File system not initialized');
      var e,
        i,
        r,
        t = this.getMpModes();
      let s = new w.MapList(t);
      s.addFromIni(this.getIni(this.getFileNameVariant('missions.pkt')));
      for (e of this.vfs.listArchives({ includeModNamespace: false })) {
        var a = e.toLowerCase().replace(/\.[^.]+$/, '') + '.pkt';
        if (!this.vfs.fileExists(a)) continue;
        if (this.vfs.isFileAsync(a)) {
          const lease = await this.vfs.leaseFile(a);
          try { s.addFromIni(new h.IniFile(lease.file)); }
          finally { lease.release(); }
        } else s.addFromIni(new h.IniFile(this.vfs.openFile(a)));
      }
      let n = new w.MapList(t),
        o = this.supportedMapTypes.get(this.getActiveEngine());
      if (!o) throw new Error(`No map types defined for engine type "${c.getActiveEngine()}"`);
      if (this.rfs)
        for await (var l of this.rfs.getEntries()) {
          let t = l.toLowerCase();
          try {
            if (t.endsWith('.pkt')) {
              i = new h.IniFile(await this.rfs.openFile(l, !0));
              s.addFromIni(i);
            } else if (o.some((e) => t.endsWith('.' + e))) {
              r = await this.rfs.openFile(l, !0);
              n.addFromMapFile(r);
            }
          } catch (e) {
            // An unreadable local map is silently absent from the list, which players
            // experience as "the map I imported disappeared" rather than as an error.
            reportMapIncident({
              reason: 'map-list-read-failed',
              details: describeMapSource({
                engine: this.getActiveEngine(),
                mapName: l,
                mod: this.getActiveMod(),
              }),
              error: e,
            });
            console.warn(`Couldn't read file "${l}"`, e);
          }
        }
      installRaceMaps(s);
      return (n.sortByName(), s.mergeWith(n), (this.mapList = s), s);
    }
    static getTileData() {
      return c.tileData;
    }
    static getImages() {
      return c.images;
    }
    static getVoxels() {
      return c.voxels;
    }
    static getVoxelAnims() {
      return c.voxelAnims;
    }
    static getPalettes() {
      return c.palettes;
    }
    static getSounds() {
      return c.sounds;
    }
    static getThemes() {
      return c.themes;
    }
    static getTaunts() {
      return c.taunts;
    }
    static getActiveEngine() {
      if (!this.activeEngine) throw new Error('Engine type not initialized');
      return this.activeEngine;
    }
    static setActiveEngine(e: EngineType | undefined): void {
      this.activeEngine = e;
    }
    static getLastTheaterType() {
      return c.activeTheater?.type;
    }
    static getCacheDir(): Promise<RealFileSystemDir | undefined> {
      return this.getOrCreateDir(this.rfsSettings.cacheDir, !0);
    }
    static async getReplayDir() {
      var i = this.getActiveMod();
      if (i) {
        let e = await this.getModDir(),
          t = await e?.getDirectory(i);
        return t?.getOrCreateDirectory(c.rfsSettings.replayDir);
      }
      return this.getOrCreateDir(this.rfsSettings.replayDir);
    }
    static getModDir() {
      return this.getOrCreateDir(c.rfsSettings.modDir);
    }
    static getMapDir() {
      return this.getOrCreateDir(c.rfsSettings.mapDir);
    }
    static async getOrCreateDir(e: string, t = false) {
      let i = this.rfs?.getRootDirectory();
      if (i) return await i.getOrCreateDirectory(e, t);
    }
    static getMapList() {
      return this.mapList;
    }
    static destroy() {
      ((this.activeEngine = void 0),
        (this.activeTheater = void 0),
        (this.activeMod = void 0),
        (this.modHash = void 0),
        (this.mapList = void 0),
        (this.rfs = void 0),
        (this.vfs = void 0),
        (this.art = void 0),
        this.iniFiles.clear(),
        this.images.clear(),
        this.palettes.clear(),
        (this.rules = void 0),
        (this.ai = void 0),
        this.theaters.clear(),
        this.tileData.clear(),
        this.voxels.clear(),
        this.voxelAnims.clear());
    }

    /** Ends a browser edition before another edition mounts its resources. */
    static releaseEdition(): void {
      this.destroy();
      this.gameResSource = undefined;
      this.rfsSettings.cacheDir = defaultCacheDir;
      for (const collection of [this.iniFiles, this.images, this.palettes, this.sounds, this.tileData, this.voxels, this.voxelAnims]) {
        collection.setVfs(undefined);
      }
      for (const collection of [this.themes, this.taunts]) {
        collection.setDir(undefined);
        collection.clear();
      }
    }
  }

const c = Engine;
const defaultCacheDir = 'cache';
Engine.UI_ANIM_SPEED = 2;
Engine.rfsSettings = {
    menuVideoFileName: 'ra2ts_l.webm',
    splashImgFileName: 'glsl.png',
    mapDir: 'maps',
    modDir: 'mods',
    musicDir: 'music',
    tauntsDir: 'Taunts',
    cacheDir: defaultCacheDir,
    replayDir: 'replays',
  };
Engine.supportedMapTypes = new Map([
    [x.EngineType.RedAlert2, ['mpr', 'map']],
    [x.EngineType.YurisRevenge, ['mpr', 'map', 'yrm']],
  ]);
Engine.images = new g.LazyResourceCollection((file) => new i.ShpFile(file));
Engine.voxels = new g.LazyResourceCollection((file) => new r.VxlFile(file));
Engine.voxelAnims = new g.LazyResourceCollection((file) => new E.HvaFile(file));
Engine.sounds = new LazyAudioResourceCollection();
Engine.themes = new m.LazyAsyncResourceCollection((file) => new f.Mp3File(file), false);
Engine.taunts = new m.LazyAsyncResourceCollection(async (file) => new p.WavFile(new Uint8Array(await file.arrayBuffer())));
Engine.iniFiles = new g.LazyResourceCollection((file) => new h.IniFile(file));
Engine.tileData = new g.LazyResourceCollection((file) => new s.TmpFile(file));
Engine.palettes = new g.LazyResourceCollection((file) => new a.Palette(file));
Engine.theaters = new Map();
Engine.theaterSettings = new Map()
    .set(x.EngineType.RedAlert2, [
      {
        type: o.TheaterType.Temperate,
        theaterIni: 'temperat.ini',
        mixes: ['isotemp.mix', 'temperat.mix', 'tem.mix'],
        extension: '.tem',
        newTheaterChar: 'T',
        isoPaletteName: 'isotem.pal',
        unitPaletteName: 'unittem.pal',
        overlayPaletteName: 'temperat.pal',
        libPaletteName: 'libtem.pal',
      },
      {
        type: o.TheaterType.Snow,
        theaterIni: 'snow.ini',
        mixes: ['isosnow.mix', 'snow.mix', 'sno.mix'],
        extension: '.sno',
        newTheaterChar: 'A',
        isoPaletteName: 'isosno.pal',
        unitPaletteName: 'unitsno.pal',
        overlayPaletteName: 'snow.pal',
        libPaletteName: 'libsno.pal',
      },
      {
        type: o.TheaterType.Urban,
        theaterIni: 'urban.ini',
        mixes: ['isourb.mix', 'urb.mix', 'urban.mix'],
        extension: '.urb',
        newTheaterChar: 'U',
        isoPaletteName: 'isourb.pal',
        unitPaletteName: 'uniturb.pal',
        overlayPaletteName: 'urban.pal',
        libPaletteName: 'liburb.pal',
      },
    ])
    .set(x.EngineType.YurisRevenge, [
      {
        type: o.TheaterType.Temperate,
        theaterIni: 'temperatmd.ini',
        mixes: ['isotemp.mix', 'isotemmd.mix', 'temperat.mix', 'tem.mix'],
        extension: '.tem',
        newTheaterChar: 'T',
        isoPaletteName: 'isotem.pal',
        unitPaletteName: 'unittem.pal',
        overlayPaletteName: 'temperat.pal',
        libPaletteName: 'libtem.pal',
      },
      {
        type: o.TheaterType.Snow,
        theaterIni: 'snowmd.ini',
        mixes: ['isosnomd.mix', 'snowmd.mix', 'isosnow.mix', 'snow.mix', 'sno.mix'],
        extension: '.sno',
        newTheaterChar: 'A',
        isoPaletteName: 'isosno.pal',
        unitPaletteName: 'unitsno.pal',
        overlayPaletteName: 'snow.pal',
        libPaletteName: 'libsno.pal',
      },
      {
        type: o.TheaterType.Urban,
        theaterIni: 'urbanmd.ini',
        mixes: ['isourbmd.mix', 'isourb.mix', 'urb.mix', 'urban.mix'],
        extension: '.urb',
        newTheaterChar: 'U',
        isoPaletteName: 'isourb.pal',
        unitPaletteName: 'uniturb.pal',
        overlayPaletteName: 'urban.pal',
        libPaletteName: 'liburb.pal',
      },
      {
        type: o.TheaterType.NewUrban,
        theaterIni: 'urbannmd.ini',
        mixes: ['isoubnmd.mix', 'isoubn.mix', 'ubn.mix', 'urbann.mix'],
        extension: '.ubn',
        newTheaterChar: 'N',
        isoPaletteName: 'isoubn.pal',
        unitPaletteName: 'unitubn.pal',
        overlayPaletteName: 'urbann.pal',
        libPaletteName: 'libubn.pal',
      },
      {
        type: o.TheaterType.Desert,
        theaterIni: 'desertmd.ini',
        mixes: ['isodesmd.mix', 'desert.mix', 'des.mix', 'isodes.mix'],
        extension: '.des',
        newTheaterChar: 'D',
        isoPaletteName: 'isodes.pal',
        unitPaletteName: 'unitdes.pal',
        overlayPaletteName: 'desert.pal',
        libPaletteName: 'libdes.pal',
      },
      {
        type: o.TheaterType.Lunar,
        theaterIni: 'lunarmd.ini',
        mixes: ['isolunmd.mix', 'isolun.mix', 'lun.mix', 'lunar.mix'],
        extension: '.lun',
        newTheaterChar: 'L',
        isoPaletteName: 'isolun.pal',
        unitPaletteName: 'unitlun.pal',
        overlayPaletteName: 'lunar.pal',
        libPaletteName: 'liblun.pal',
      },
    ]);
Engine.customMpModesFileName = 'mpmodes.ini';
Engine.shroudFileName = 'shroud.shp';
Engine.mixinRulesFileNames = new Map().set(C.MixinRulesType.NoDogEngiKills, 'nodogengikills.ini');
