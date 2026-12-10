// Pure resource bootstrap for the bounded Smudge renderer proof. No Game,
// ObjectFactory, TileCollection, Prng, TS simulation tick or World construction.
import '../runtime/lzo1x';
import { MapFile } from '../data/MapFile';
import { IniFile } from '../data/IniFile';
import { MixFile } from '../data/MixFile';
import { Palette } from '../data/Palette';
import { ShpFile } from '../data/ShpFile';
import { TmpFile } from '../data/TmpFile';
import { Crc32 } from '../data/Crc32';
import { VirtualFile } from '../data/vfs/VirtualFile';
import { VirtualFileSystem } from '../data/vfs/VirtualFileSystem';
import { MemArchive } from '../data/vfs/MemArchive';
import { Engine } from '../engine/Engine';
import { EngineType } from '../engine/EngineType';
import { LazyResourceCollection } from '../engine/LazyResourceCollection';
import { Theater } from '../engine/Theater';
import { TheaterType } from '../engine/TheaterType';
import { ImageFinder } from '../engine/ImageFinder';
import { Lighting } from '../engine/Lighting';
import { Rules } from '../game/rules/Rules';
import { Art } from '../game/art/Art';
import { MapLightingTrait } from '../game/trait/MapLightingTrait';
import { Replay } from '../network/gamestate/Replay';

export interface ActualSmudgeResourceInputs {
  map: Uint8Array;
  baseRules: Uint8Array;
  baseArt: Uint8Array;
  iniMix: Uint8Array;
  uiMix: Uint8Array;
  isotempMix: Uint8Array;
  temperatMix: Uint8Array;
  temMix: Uint8Array;
  // Real source GameFactory rulesOverride, then mixinRules in original order.
  rulesOverrides: readonly { name: string; bytes: Uint8Array }[];
  expected?: { map: number; baseRules: number; baseArt: number; iniMix: number; isotempMix: number; temperatMix?: number | null; temMix?: number | null };
}

/** The first render proof is the original stock Battle mode; all other mode contracts remain explicit gaps. */
export function smudgeRulesOverrides(replayBytes: Uint8Array, files: ReadonlyMap<string, Uint8Array>) {
  const replay = new Replay();
  replay.unserialize(new TextDecoder().decode(replayBytes), { name: 'smudge-render-resources', timestamp: 0 });
  if (replay.gameOpts.gameMode !== 1) throw new Error('Smudge render proof currently requires the original Battle mode');
  const names = ['mpbattle.ini', ...(replay.gameOpts.noDogEngiKills ? ['nodogengikills.ini'] : [])];
  return names.map(name => {
    const bytes = files.get(name);
    if (!bytes) throw new Error(`Missing explicitly attached rules override: ${name}`);
    return { name, bytes };
  });
}

export function createActualSmudgeResources(input: ActualSmudgeResourceInputs) {
  const crc = (bytes: Uint8Array) => Crc32.calculateCrc(bytes);
  const crcs = {
    map: crc(input.map), baseRules: crc(input.baseRules), baseArt: crc(input.baseArt),
    iniMix: crc(input.iniMix), uiMix: crc(input.uiMix),
    isotempMix: crc(input.isotempMix), temperatMix: crc(input.temperatMix), temMix: crc(input.temMix),
  };
  if (input.expected) for (const name of ['map','baseRules','baseArt','iniMix','isotempMix','temperatMix','temMix'] as const) {
    const expected=input.expected[name];
    if (expected !== undefined && expected !== null && expected !== crcs[name]) throw new Error(`Actual Smudge resource checksum differs: ${name}`);
  }
  const logger={info(_message: string) {}};
  // Every open is an explicitly attached resource. RFS is never sampled.
  const rfs={async openFile(name: string): Promise<VirtualFile> { throw new Error(`No implicit Smudge resource file: ${name}`); },async *getEntries(): AsyncIterable<string> {}};
  const vfs=new VirtualFileSystem(rfs,logger),definitions=new MemArchive();
  definitions.addFile(VirtualFile.fromBytes(input.baseRules,'rules.ini'));
  definitions.addFile(VirtualFile.fromBytes(input.baseArt,'art.ini'));
  input.rulesOverrides.forEach(file=>definitions.addFile(VirtualFile.fromBytes(file.bytes,file.name)));
  vfs.addArchive(definitions,'explicit-current-definitions');
  // Same order of these archives in actual HeadlessEngineGameRunner.
  for (const [name,bytes] of [['ini.mix',input.iniMix],['ui.mix',input.uiMix],['temperat.mix',input.temperatMix],['tem.mix',input.temMix],['isotemp.mix',input.isotempMix]] as const) {
    if (!bytes.byteLength) throw new Error(`Missing actual Smudge archive: ${name}`);
    vfs.addArchive(new MixFile(VirtualFile.fromBytes(bytes,name).stream),name);
  }
  const rawMap=new MapFile(VirtualFile.fromBytes(input.map,'source.map'));
  if (rawMap.theaterType !== TheaterType.Temperate) throw new Error('Only actual temperate Smudge resources are verified');
  const rulesIni=new IniFile(vfs.openFile('rules.ini'));
  for (const file of input.rulesOverrides) rulesIni.mergeWith(new IniFile(vfs.openFile(file.name)));
  rulesIni.mergeWith(rawMap);
  const artIni=new IniFile(vfs.openFile('art.ini')).mergeWith(rawMap.artOverrides??new IniFile());
  const rules=new Rules(rulesIni),art=new Art(rules,artIni,rawMap,undefined);
  rules.applySpecialFlags(rawMap.specialFlags);
  const palettes=new LazyResourceCollection(file=>new Palette(file as VirtualFile)),images=new LazyResourceCollection(file=>new ShpFile(file as VirtualFile)),tileData=new LazyResourceCollection(file=>new TmpFile(file as VirtualFile));
  for (const collection of [palettes,images,tileData]) collection.setVfs(vfs);
  const settings=Engine.getTheaterSettings(EngineType.RedAlert2,rawMap.theaterType);
  const theater=Theater.factory(rawMap.theaterType,new IniFile(vfs.openFile(settings.theaterIni)),settings,tileData,palettes);
  const imageFinder=new ImageFinder(images,theater),mapLighting=new MapLightingTrait(rules.audioVisual,rawMap.lighting),lighting=new Lighting(mapLighting);
  const provider=(name: string) => {
    const archives=vfs.archivesByPriority.filter(archive=>archive.containsFile(name));
    const file=vfs.openFile(name);
    return {name,provider:vfs.getArchiveName(archives[0]),containingArchives:archives.map(archive=>vfs.getArchiveName(archive)),bytes:file.getSize(),crc32:crc(file.getBytes())};
  };
  return {rawMap,rules,art,theater,imageFinder,palettes,images,tileData,mapLighting,lighting,providers:provider,crcs,archivePriority:vfs.archivesByPriority.map(archive=>vfs.getArchiveName(archive)),dispose(){lighting.dispose();palettes.clear();images.clear();tileData.clear();}};
}
