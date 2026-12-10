import { TheaterType } from '../engine/TheaterType';
import { base64StringToUint8Array } from '../util/string';
import { RgbBitmap } from './Bitmap';
import { DataStream } from './DataStream';
import { Format5 } from './encoding/Format5';
import { IniFile } from './IniFile';
import type { IniJsonObject, IniSection } from './IniSection';
import { MapLighting } from './map/MapLighting';
import { SpecialFlags } from './map/SpecialFlags';
import { ScenarioScriptActionType } from './map/team/ScenarioScriptActionType';
import { ScenarioMissionType } from './map/team/ScenarioMissionType';
import type { ScenarioUnloadPolicy } from './map/team/ScenarioUnloadPolicy';
import type { ScenarioAiTriggerType } from './map/team/ScenarioAiTriggerType';
import { readScenarioTeamCatalog } from './map/team/ScenarioTeamCatalog';
import { CellTagsReader } from './map/tag/CellTagsReader';
import type { CellTag } from './map/tag/CellTag';
import type { Tag } from './map/tag/Tag';
import { TagsReader } from './map/tag/TagsReader';
import type { Trigger } from './map/trigger/Trigger';
import { TriggerReader } from './map/trigger/TriggerReader';
import { Variable } from './map/Variable';
import { Aircraft, Infantry, Overlay, Smudge, Structure, Terrain, Vehicle } from './mapObjects';
import { VirtualFile } from './vfs/VirtualFile';


export interface MapRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Tile {
  dx: number;
  dy: number;
  rx: number;
  ry: number;
  z: number;
  tileNum: number;
  subTile: number;
}

export interface Waypoint {
  number: number;
  rx: number;
  ry: number;
}

export interface StartingLocation {
  x: number;
  y: number;
}

type ScenarioScriptActionWithNumericParameter = {
  type: Exclude<ScenarioScriptActionType, ScenarioScriptActionType.AssignMission | ScenarioScriptActionType.Unload>;
  parameter: number;
};

/** Script actions are discriminated where vanilla assigns a closed parameter enum. */
export type ScenarioScriptAction = ScenarioScriptActionWithNumericParameter | {
  type: ScenarioScriptActionType.AssignMission;
  parameter: ScenarioMissionType;
} | {
  type: ScenarioScriptActionType.Unload;
  parameter: ScenarioUnloadPolicy;
};

export interface ScenarioScriptType {
  id: string;
  index: number;
  actions: ScenarioScriptAction[];
}

export interface ScenarioTaskForceEntry {
  count: number;
  objectName: string;
}

export interface ScenarioTaskForce {
  id: string;
  index: number;
  group?: number;
  entries: ScenarioTaskForceEntry[];
}

export interface ScenarioTeamType {
  id: string;
  index: number;
  /** Unbound templates acquire an owner from the AI House that selects them. */
  houseName?: string;
  scriptId: string;
  taskForceId: string;
  /** Optional scenario Tag applied to eligible members while this TeamType owns it. */
  tagId?: string;
  waypoint?: number;
  transportWaypoint?: number;
  veteranLevel: number;
  aggressive: boolean;
  annoyance: boolean;
  autocreate: boolean;
  avoidThreats?: boolean;
  droppod: boolean;
  full: boolean;
  group: number;
  guardSlower: boolean;
  isBaseDefense: boolean;
  loadable: boolean;
  looseRecruit: boolean;
  max: number;
  onTransOnly: boolean;
  prebuild: boolean;
  priority: number;
  recruiter: boolean;
  reinforce: boolean;
  suicide: boolean;
  techLevel: number;
  transportsReturnOnUnload: boolean;
  useTransportOrigin: boolean;
  areTeamMembersRecruitable: boolean;
  onlyTargetHouseEnemy: boolean;
}

type MapFileSource = ConstructorParameters<typeof IniFile>[0];

export class MapFile extends IniFile {
  static artSectionPrefix = 'ART';

  fullSize!: MapRect;
  localSize!: MapRect;
  theaterType!: TheaterType;
  iniFormat = 0;
  waypoints: Waypoint[] = [];
  structures: Structure[] = [];
  vehicles: Vehicle[] = [];
  infantries: Infantry[] = [];
  aircrafts: Aircraft[] = [];
  terrains: Terrain[] = [];
  overlays: Overlay[] = [];
  smudges: Smudge[] = [];
  tiles: Tile[] = [];
  maxTileNum = 0;
  maxOverlayId = 0;
  homeCell: number | undefined;
  tiberiumGrowthEnabled = false;
  veinGrowthEnabled = false;
  startingLocations: StartingLocation[] = [];
  lighting!: MapLighting;
  ionLighting!: MapLighting;
  dominatorLighting!: MapLighting;
  dominatorAmbientChangeRate = 1;
  tags: Tag[] = [];
  triggers: Trigger[] = [];
  cellTags: CellTag[] = [];
  variables = new Map<number, Variable>();
  specialFlags!: SpecialFlags;
  artOverrides?: IniFile;
  unknownEventTypes = new Set<number>();
  unknownActionTypes = new Set<number>();
  scenarioScripts = new Map<string, ScenarioScriptType>();
  scenarioTaskForces = new Map<string, ScenarioTaskForce>();
  scenarioTeams = new Map<string, ScenarioTeamType>();
  scenarioAiTriggers = new Map<string, ScenarioAiTriggerType>();

  constructor(source?: MapFileSource) {
    super();
    if (source instanceof VirtualFile) this.fromVirtualFile(source);
    else if (typeof source === 'object') this.fromJson(source as IniJsonObject);
    else if (typeof source === 'string') this.fromString(source);
  }

  override fromString(text: string): this {
    super.fromString(text);
    const mapSection = this.getSection('Map');
    if (!mapSection) throw new Error('[Map] section not found');

    let size = mapSection.getNumberArray('Size');
    this.fullSize = {
      x: size[0],
      y: size[1],
      width: size[2],
      height: size[3],
    };

    size = mapSection.getNumberArray('LocalSize');
    this.localSize = {
      x: size[0],
      y: size[1],
      width: size[2],
      height: size[3],
    };

    this.theaterType = mapSection.getEnum('Theater', TheaterType, TheaterType.None, true);
    if (this.theaterType === TheaterType.None) throw new Error(`Unsupported theater type "${mapSection.getString('Theater')}"`);

    const basicSection = this.getSection('Basic');
    const iniFormat = (this.iniFormat = basicSection?.getNumber('NewINIFormat') ?? 0);
    this.homeCell = basicSection?.has('HomeCell') ? basicSection.getNumber('HomeCell') : undefined;
    this.tiberiumGrowthEnabled = basicSection?.getBool('TiberiumGrowthEnabled') ?? false;
    this.veinGrowthEnabled = basicSection?.getBool('VeinGrowthEnabled') ?? false;
    this.readTiles();
    this.readWaypoints(this.getOrCreateSection('Waypoints'));
    this.readStructures(this.getOrCreateSection('Structures'));
    this.readVehicles();
    this.readInfantries();
    this.readAircrafts();
    this.readTerrains(this.getOrCreateSection('Terrain'));
    this.readOverlays();
    this.readSmudges();
    this.readLighting();
    this.readTagsAndTriggers();
    this.readScenarioTeams();
    this.readCellTags(iniFormat);
    this.readVariableNames();
    this.startingLocations = this.readStartingLocations(this.waypoints);
    this.specialFlags = new SpecialFlags().read(this.getOrCreateSection('SpecialFlags'));
    return this;
  }

  override fromJson(json: IniJsonObject): this {
    if (json[MapFile.artSectionPrefix]) {
      const { [MapFile.artSectionPrefix]: artSection, ...remainingJson } = json;
      this.artOverrides = new IniFile(artSection as IniJsonObject);
      json = remainingJson as IniJsonObject;
    }
    return super.fromJson(json);
  }

  readStartingLocations(waypoints: Waypoint[]): StartingLocation[] {
    const startingLocations: StartingLocation[] = [];
    for (const waypoint of waypoints.filter((waypoint) => waypoint.number < 8).sort((a, b) => (a.number < b.number ? -1 : 1))) {
      startingLocations.push({
        x: waypoint.rx,
        y: waypoint.ry,
      });
    }
    return startingLocations;
  }

  readLighting(): void {
    const section = this.getOrCreateSection('Lighting');
    this.lighting = new MapLighting().read(section);
    this.ionLighting = new MapLighting().read(section, 'Ion');
    this.ionLighting.forceTint = true;
    this.dominatorLighting = new MapLighting();
    this.dominatorLighting.ambient = section.getNumber('DominatorAmbient', 1.5);
    this.dominatorLighting.red = section.getNumber('DominatorRed', 0.85);
    this.dominatorLighting.green = section.getNumber('DominatorGreen', 0.2);
    this.dominatorLighting.blue = section.getNumber('DominatorBlue', 0.3);
    this.dominatorLighting.ground = section.getNumber('DominatorGround', 0);
    this.dominatorLighting.level = section.getNumber('DominatorLevel', 0);
    this.dominatorLighting.forceTint = true;
    this.dominatorAmbientChangeRate = Math.max(1, Math.trunc(1000 * section.getNumber('DominatorAmbientChangeRate', 0.001)));
  }

  readTagsAndTriggers(): void {
    this.tags = new TagsReader().read(this.getOrCreateSection('Tags'));
    const triggerReaderResult = new TriggerReader().read(
      this.getOrCreateSection('Triggers'),
      this.getOrCreateSection('Events'),
      this.getOrCreateSection('Actions'),
      this.tags,
    );
    this.triggers = triggerReaderResult.triggers;
    this.unknownEventTypes = triggerReaderResult.unknownEventTypes;
    this.unknownActionTypes = triggerReaderResult.unknownActionTypes;
  }

  readCellTags(iniFormat: number): void {
    this.cellTags = new CellTagsReader().read(this.getOrCreateSection('CellTags'), iniFormat);
  }

  readVariableNames(): void {
    const section = this.getOrCreateSection('VariableNames');
    const variables = new Map<number, Variable>();
    for (const [key, value] of section.entries) {
      const index = Number(key);
      if (Number.isNaN(index)) {
        console.warn(`Map [VariableNames] contains non-numeric index "${key}". Skipping.`);
      } else {
        const [name, rawValue] = (value as string).split(',');
        variables.set(index, new Variable(name, Boolean(Number(rawValue))));
      }
    }
    this.variables = variables;
  }

  readScenarioTeams(): void {
    const catalog = readScenarioTeamCatalog(this);
    this.scenarioScripts = catalog.scripts;
    this.scenarioTaskForces = catalog.taskForces;
    this.scenarioTeams = catalog.teams;
    this.scenarioAiTriggers = catalog.aiTriggers;
  }

  readTiles(): void {
    const isoMapPackSection = this.getSection('IsoMapPack5');
    if (!isoMapPackSection) throw new Error('[IsoMapPack5] section not found');

    const compressedData = base64StringToUint8Array(isoMapPackSection.getConcatenatedValues());
    const tileCount = (2 * this.fullSize.width - 1) * this.fullSize.height;
    const decompressedData = new Uint8Array(11 * tileCount + 4);
    Format5.decodeInto(compressedData, decompressedData);

    const stream = new DataStream(decompressedData.buffer);
    const gridWidth = 2 * this.fullSize.width - 1;
    const gridHeight = this.fullSize.height;
    const indexOf = (x: number, y: number): number => y * gridWidth + x;
    this.tiles = new Array(gridWidth * gridHeight);

    this.maxTileNum = 0;
    for (let index = 0; index < tileCount; index++) {
      const rx = stream.readUint16();
      const ry = stream.readUint16();
      const tileNum = Math.max(0, stream.readInt16());
      this.maxTileNum = Math.max(this.maxTileNum, tileNum);
      stream.readInt16();
      const subTile = stream.readUint8();
      const z = stream.readUint8();
      stream.readUint8();

      const dx = rx - ry + this.fullSize.width - 1;
      const dy = rx + ry - this.fullSize.width - 1;
      if (0 <= dx && dx < 2 * this.fullSize.width && 0 <= dy && dy < 2 * this.fullSize.height) {
        this.tiles[indexOf(dx, Math.floor(dy / 2))] = {
          dx,
          dy,
          rx,
          ry,
          z,
          tileNum,
          subTile,
        };
      }
    }

    for (let y = 0; y < this.fullSize.height; y++) {
      for (let x = 0; x <= 2 * this.fullSize.width - 2; x++) {
        if (this.tiles[indexOf(x, y)]) continue;

        const dy = 2 * y + (x % 2);
        const rx = (x + dy) / 2 + 1;
        const ry = dy - rx + this.fullSize.width + 1;
        this.tiles[indexOf(x, y)] = {
          dx: x,
          dy,
          rx,
          ry,
          z: 0,
          tileNum: 0,
          subTile: 0,
        };
      }
    }
  }

  readWaypoints(section: IniSection): void {
    this.waypoints = [];
    for (let [number, coords] of section.entries) {
      let waypointNumber: number;
      let cell: number;
      if (
        isNaN((waypointNumber = parseInt(number, 10))) ||
        isNaN((cell = parseInt(coords as string, 10)))
      )
        continue;

      number = Math.floor(cell / 1000).toString();
      coords = String(cell - 1000 * Number(number));
      this.waypoints.push({
        number: waypointNumber,
        rx: Number(coords),
        ry: Number(number),
      });
    }
  }

  readStructures(section: IniSection): void {
    this.structures = [];
    for (const value of section.entries.values()) {
      const fields = (value as string).split(',');
      if (fields.length <= 15) continue;

      const structure = new Structure();
      structure.owner = fields[0];
      structure.name = fields[1];
      structure.health = Number(fields[2]);
      structure.rx = Number(fields[3]);
      structure.ry = Number(fields[4]);
      structure.direction = Number.parseInt(fields[5], 10) & 0xff;
      structure.tag = this.readTagId(fields[6]);
      structure.poweredOn = Boolean(Number(fields[9]));
      this.structures.push(structure);
    }
  }

  readTagId(tagId: string): string | undefined {
    return tagId.toLowerCase() !== 'none' ? tagId : undefined;
  }

  readVehicles(): void {
    this.vehicles = [];
    const section = this.getSection('Units');
    if (!section) return;

    for (const value of section.entries.values()) {
      const fields = (value as string).split(',');
      if (fields.length <= 11) {
        console.warn(`Invalid Vehicle entry: "${value}"`);
      } else {
        const vehicle = new Vehicle();
        vehicle.owner = fields[0];
        vehicle.name = fields[1];
        vehicle.health = Number(fields[2]);
        vehicle.rx = Number(fields[3]);
        vehicle.ry = Number(fields[4]);
        vehicle.direction = Number(fields[5]);
        vehicle.mission = fields[6];
        vehicle.tag = this.readTagId(fields[7]);
        vehicle.veterancy = Number(fields[8]);
        vehicle.group = Number(fields[9]);
        vehicle.onBridge = fields[10] === '1';
        vehicle.recruitable = fields[12] === '1';
        vehicle.aiRecruitable = fields[13] === '1';
        this.vehicles.push(vehicle);
      }
    }
  }

  readInfantries(): void {
    this.infantries = [];
    const section = this.getSection('Infantry');
    if (!section) return;

    for (const value of section.entries.values()) {
      const fields = (value as string).split(',');
      const infantry = new Infantry();
      if (fields.length <= 8) {
        console.warn(`Invalid Infantry entry: "${value}"`);
      } else {
        infantry.owner = fields[0];
        infantry.name = fields[1];
        infantry.health = Number(fields[2]);
        infantry.rx = Number(fields[3]);
        infantry.ry = Number(fields[4]);
        infantry.subCell = Number(fields[5]);
        infantry.mission = fields[6];
        infantry.direction = Number(fields[7]);
        infantry.tag = this.readTagId(fields[8]);
        infantry.veterancy = Number(fields[9]);
        infantry.group = Number(fields[10]);
        infantry.onBridge = fields[11] === '1';
        infantry.recruitable = fields[12] === '1';
        infantry.aiRecruitable = fields[13] === '1';
        this.infantries.push(infantry);
      }
    }
  }

  readAircrafts(): void {
    this.aircrafts = [];
    const section = this.getSection('Aircraft');
    if (!section) return;

    for (const value of section.entries.values()) {
      const fields = (value as string).split(',');
      const aircraft = new Aircraft();
      aircraft.owner = fields[0];
      aircraft.name = fields[1];
      aircraft.health = Number(fields[2]);
      aircraft.rx = Number(fields[3]);
      aircraft.ry = Number(fields[4]);
      aircraft.direction = Number(fields[5]);
      aircraft.mission = fields[6];
      aircraft.tag = this.readTagId(fields[7]);
      aircraft.veterancy = Number(fields[8]);
      aircraft.group = Number(fields[9]);
      aircraft.recruitable = fields[10] === '1';
      aircraft.aiRecruitable = fields[11] === '1';
      this.aircrafts.push(aircraft);
    }
  }

  readTerrains(section: IniSection): void {
    this.terrains = [];
    for (const [key, value] of section.entries) {
      const cell = Number(key);
      if (!isNaN(cell)) {
        const terrain = new Terrain();
        terrain.name = value as string;
        terrain.rx = cell % 1000;
        terrain.ry = Math.floor(cell / 1000);
        this.terrains.push(terrain);
      }
    }
  }

  readOverlays(): void {
    this.overlays = [];
    this.maxOverlayId = 0;
    const overlayPackSection = this.getSection('OverlayPack');
    if (!overlayPackSection) {
      console.warn('[Overlay] section not found. Skipping.');
      return;
    }

    const compressedOverlay = base64StringToUint8Array(overlayPackSection.getConcatenatedValues());
    const overlayData = new Uint8Array(1 << 18);
    Format5.decodeInto(compressedOverlay, overlayData, 80);

    const overlayDataPackSection = this.getSection('OverlayDataPack');
    if (!overlayDataPackSection) {
      console.warn('[OverlayDataPack] section not found. Skipping.');
      return;
    }

    const compressedOverlayData = base64StringToUint8Array(overlayDataPackSection.getConcatenatedValues());
    const overlayValues = new Uint8Array(1 << 18);
    Format5.decodeInto(compressedOverlayData, overlayValues, 80);

    for (let y = 0; y < this.fullSize.height; y++) {
      for (let x = 2 * this.fullSize.width - 2; x >= 0; x--) {
        const dy = 2 * y + (x % 2);
        const rx = (x + dy) / 2 + 1;
        const ry = dy - rx + this.fullSize.width + 1;
        const overlayIndex = rx + 512 * ry;
        const overlayId = overlayData[overlayIndex];
        if (overlayId !== 255) {
          const overlay = new Overlay();
          overlay.id = overlayId;
          overlay.value = overlayValues[overlayIndex];
          overlay.rx = rx;
          overlay.ry = ry;
          this.overlays.push(overlay);
          this.maxOverlayId = Math.max(this.maxOverlayId, overlayId);
        }
      }
    }
  }

  readSmudges(): void {
    this.smudges = [];
    const section = this.getSection('Smudge');
    if (!section) return;

    for (const value of section.entries.values()) {
      const fields = (value as string).split(',');
      if (fields.length <= 2) {
        console.warn(`Invalid Smudge entry: "${value}"`);
      } else {
        const smudge = new Smudge();
        smudge.name = fields[0];
        smudge.rx = Number(fields[1]);
        smudge.ry = Number(fields[2]);
        this.smudges.push(smudge);
      }
    }
  }

  decodePreviewImage(): RgbBitmap | undefined {
    const previewSection = this.getSection('Preview');
    const previewPackSection = this.getSection('PreviewPack');
    if (previewSection && previewPackSection) {
      const [, , width, height] = previewSection.getArray('Size').map((value) => Number(value));
      const compressedPreview = base64StringToUint8Array(previewPackSection.getConcatenatedValues());
      const image = new RgbBitmap(width, height);
      Format5.decodeInto(compressedPreview, image.data);
      return image;
    }
  }
}
