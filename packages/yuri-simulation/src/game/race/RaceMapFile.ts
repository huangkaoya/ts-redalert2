import { Format5 } from "../../data/encoding/Format5";
import { uint8ArrayToBase64String } from "../../util/string";
import { enumerateIsoCells, type RaceTrackDefinition } from "./RaceTrack";

const HOUSES = [
  "Neutral",
  "Special",
  "Civilian",
  "British",
  "French",
  "Germans",
  "Americans",
  "Alliance",
  "Russians",
  "Confederation",
  "Africans",
  "Arabs",
  "YuriCountry",
] as const;

function encodeIsoMapPack(track: RaceTrackDefinition): string {
  const cells = enumerateIsoCells(track.mapWidth, track.mapHeight);
  const bytes = new Uint8Array(11 * cells.length);
  const view = new DataView(bytes.buffer);
  let offset = 0;
  for (const cell of cells) {
    const source = track.cells.get(`${cell.rx},${cell.ry}`);
    if (!source)
      throw new Error(`Missing original race cell ${cell.rx},${cell.ry}`);
    view.setUint16(offset, cell.rx, true);
    view.setUint16(offset + 2, cell.ry, true);
    view.setInt16(offset + 4, source.tileNum, true);
    view.setInt16(offset + 6, 0, true);
    bytes[offset + 8] = source.subTile;
    bytes[offset + 9] = source.sourceZ;
    bytes[offset + 10] = 0;
    offset += 11;
  }
  const packed = Format5.encode(bytes);
  return splitBase64(uint8ArrayToBase64String(packed));
}

function splitBase64(value: string): string {
  const lines: string[] = [];
  for (let index = 0, line = 1; index < value.length; index += 70, line++) {
    lines.push(`${line}=${value.slice(index, index + 70)}`);
  }
  return lines.join("\r\n");
}

function waypointCell(rx: number, ry: number): number {
  return ry * 1000 + rx;
}

function houseSection(name: string): string {
  const color =
    name === "Neutral"
      ? "Grey"
      : name === "Alliance" || name === "British" || name === "Americans"
        ? "Gold"
        : "DarkRed";
  return [
    `[${name}]`,
    "IQ=0",
    "Edge=North",
    `Color=${color}`,
    `Allies=${name}`,
    `Country=${name}`,
    "Credits=0",
    "NodeCount=0",
    "TechLevel=1",
    "PercentBuilt=0",
    "PlayerControl=no",
  ].join("\r\n");
}

export function encodeRaceMapFile(track: RaceTrackDefinition): string {
  const localWidth = Math.max(8, track.mapWidth - 4);
  const localHeight = Math.max(8, track.mapHeight - 6);
  const waypointLines = [
    ...track.starts.map(
      (start, index) => `${index}=${waypointCell(start.rx, start.ry)}`,
    ),
    ...track.checkpoints.map(
      (checkpoint, index) =>
        `${index + 8}=${waypointCell(checkpoint.rx, checkpoint.ry)}`,
    ),
  ];
  return [
    "[Basic]",
    `Name=${track.title}`,
    "Percent=0",
    "GameMode=race",
    "HomeCell=8",
    "InitTime=10000",
    "Official=yes",
    "EndOfGame=no",
    "FreeRadar=yes",
    `MaxPlayer=${track.maxPlayers}`,
    "MinPlayer=1",
    "SkipScore=no",
    "TrainCrate=no",
    "TruckCrate=no",
    "OneTimeOnly=no",
    "CarryOverCap=0",
    "NewINIFormat=4",
    "MultiplayerOnly=1",
    "IceGrowthEnabled=no",
    "VeinGrowthEnabled=no",
    "TiberiumGrowthEnabled=no",
    "IgnoreGlobalAITriggers=yes",
    "",
    "[Map]",
    `Size=0,0,${track.mapWidth},${track.mapHeight}`,
    `Theater=${track.theater}`,
    `LocalSize=2,4,${localWidth},${localHeight}`,
    "",
    "[Race]",
    `LapsToWin=${track.lapsToWin}`,
    "",
    "[Lighting]",
    "Red=1.000000",
    "Green=1.000000",
    "Blue=1.000000",
    "Ambient=1.000000",
    "Level=0.032000",
    "Ground=0.000000",
    "",
    "[SpecialFlags]",
    "InitialVeteran=no",
    "",
    "[Waypoints]",
    ...waypointLines,
    "",
    "[IsoMapPack5]",
    encodeIsoMapPack(track),
    "",
    ...HOUSES.map((house) => houseSection(house) + "\r\n"),
  ].join("\r\n");
}
