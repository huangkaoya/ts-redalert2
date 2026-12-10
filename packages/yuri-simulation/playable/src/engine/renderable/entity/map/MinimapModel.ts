import { ShroudFlag, ShroudType } from '../../../../game/map/MapShroud';
import type { MinimapTile, MinimapTileCollection, MinimapSize } from './MinimapTypes';

interface MinimapColor {
  getHex(): number;
  getHexString(): string;
  multiplyScalar(value: number): MinimapColor;
}

interface MinimapPlayer {
  /** Observer / combatant facades may only expose `color: unknown`. */
  color: { asHex(): number } | unknown;
  /** Optional so ObserverPlayer (no combatant API) assigns to minimap local player. */
  isCombatant?(): boolean;
  sharedDetectDisguiseTrait?: { has(object: MinimapGameObject): boolean };
}

interface MinimapDisguise {
  owner: MinimapPlayer | undefined;
}

interface MinimapGameObject {
  cloakableTrait?: { isCloaked(): boolean; isDetectedBy?(viewer: unknown): boolean | undefined };
  disguiseTrait?: { getDisguise(): MinimapDisguise | undefined };
  isAircraft(): boolean;
  isBridge(): boolean;
  isBuilding(): boolean;
  isDestroyed: boolean;
  isInfantry(): boolean;
  isOverlay(): boolean;
  isTechno(): boolean;
  isTerrain(): boolean;
  isTiberium(): boolean;
  isVehicle(): boolean;
  name: string;
  owner: MinimapPlayer;
  radarInvisible: boolean | undefined;
  rules: { canBeOccupied?: boolean; invisibleInGame?: boolean; leaveRubble?: boolean; wall?: boolean };
}

export interface MinimapModelTiles<Tile extends MinimapTile> extends Pick<MinimapTileCollection<Tile>, 'getAll'> {
  getMapSize(): MinimapSize;
  getTileRadarColor(tile: Tile): MinimapColor;
}

export interface MinimapModelTileOccupation<Tile extends MinimapTile> {
  getObjectsOnTile(tile: Tile): Iterable<MinimapGameObject>;
}

export interface MinimapModelShroud<Tile extends MinimapTile> {
  getShroudType(tile: Tile): number;
  isFlagged(tile: Tile, flag: number): boolean;
}

export interface MinimapModelAlliances {
  haveSharedIntel(first: MinimapPlayer, second: MinimapPlayer): boolean;
}

export interface MinimapModelParadropRules { paradropPlane: string | undefined; }

export type { MinimapPlayer as MinimapModelPlayer };

interface MinimapThreeRuntime { Color: new (value: number | string) => MinimapColor; }

const ThreeRuntime = THREE as never as MinimapThreeRuntime;

const TERRAIN_COLOR = new ThreeRuntime.Color('rgb(173, 170, 132)');
const WALL_COLORS = new Map<string, MinimapColor>([
  ['CAKRMW', new ThreeRuntime.Color('rgb(107, 69, 49)')],
  ['CAFNCW', new ThreeRuntime.Color(16777215)],
  ['CAFNCB', new ThreeRuntime.Color(0)],
  ['GASAND', new ThreeRuntime.Color('rgb(82, 77, 57)')],
]);
const DEFAULT_WALL_COLOR = new ThreeRuntime.Color('rgb(90, 89, 82)');
const RUBBLE_COLOR = new ThreeRuntime.Color(0);
const TIBERIUM_COLOR = new ThreeRuntime.Color('rgb(173, 170, 132)');
const OVERLAY_COLOR = new ThreeRuntime.Color(0);

export class MinimapModel<Tile extends MinimapTile> {
  private readonly stride: number;
  private readonly tileColors: Uint32Array;
  private readonly aboveShroudTiles: Uint8Array;
  private readonly tileWithTechnos: Uint8Array;

  constructor(
    private tiles: MinimapModelTiles<Tile>,
    private tileOccupation: MinimapModelTileOccupation<Tile>,
    private shroud: MinimapModelShroud<Tile> | undefined,
    private localPlayer: MinimapPlayer | undefined,
    private alliances: MinimapModelAlliances,
    private paradropRules: MinimapModelParadropRules,
  ) {
    const size = this.tiles.getMapSize();
    this.stride = size.width;
    this.tileColors = new Uint32Array(size.width * size.height);
    this.aboveShroudTiles = new Uint8Array(size.width * size.height);
    this.tileWithTechnos = new Uint8Array(size.width * size.height);
  }

  computeAllColors(): void { this.updateColors(this.tiles.getAll()); }

  updateColors(tiles: Iterable<Tile>): void {
    for (const tile of tiles) {
      let priority = -1;
      let topObject: MinimapGameObject | undefined;
      for (const object of this.tileOccupation.getObjectsOnTile(tile)) {
        const isVisibleObject =
          ((object.isTechno() || object.isOverlay() || object.isTerrain()) && !object.radarInvisible) ||
          (object.isOverlay() && object.isBridge()) ||
          (object.isBuilding() &&
            !object.rules.invisibleInGame &&
            (!object.radarInvisible || (object.rules.canBeOccupied && !!object.owner.isCombatant?.())));
        const objectPriority =
          4 * Number(object.isTechno()) +
          2 * Number(object.isAircraft()) +
          Number(object.name !== this.paradropRules.paradropPlane);
        if (isVisibleObject && objectPriority > priority) {
          priority = objectPriority;
          topObject = object;
        }
      }
      let color: MinimapColor | undefined;
      if (topObject) {
        if ((topObject.isTechno() || topObject.isOverlay()) && topObject.rules.wall) {
          color = WALL_COLORS.get(topObject.name) ?? DEFAULT_WALL_COLOR;
        } else if (topObject.isBuilding() && topObject.isDestroyed && topObject.rules.leaveRubble) {
          color = RUBBLE_COLOR;
        } else if (topObject.isTechno()) {
          if (
            topObject.cloakableTrait?.isCloaked() &&
            this.localPlayer &&
            !topObject.cloakableTrait.isDetectedBy?.(this.localPlayer) &&
            !this.alliances.haveSharedIntel(this.localPlayer, topObject.owner)
          ) {
            color = undefined;
          } else {
            const disguise = (topObject.isInfantry() || topObject.isVehicle()) && topObject.disguiseTrait?.getDisguise();
            color =
              this.localPlayer &&
              disguise &&
              !this.alliances.haveSharedIntel(this.localPlayer, topObject.owner) &&
              !this.localPlayer.sharedDetectDisguiseTrait?.has(topObject)
                ? disguise.owner
                  ? new ThreeRuntime.Color((disguise.owner.color as { asHex(): number }).asHex())
                  : TERRAIN_COLOR
                : new ThreeRuntime.Color((topObject.owner.color as { asHex(): number }).asHex());
          }
        } else if (topObject.isTerrain()) {
          color = TERRAIN_COLOR;
        } else {
          if (!topObject.isOverlay()) return;
          color = topObject.isTiberium() ? TIBERIUM_COLOR : OVERLAY_COLOR;
        }
      }
      color = color || this.tiles.getTileRadarColor(tile);
      const index = tile.rx + tile.ry * this.stride;
      this.tileColors[index] = color.getHex();
      this.aboveShroudTiles[index] = topObject?.name === this.paradropRules.paradropPlane ? 1 : 0;
      this.tileWithTechnos[index] = topObject?.isTechno() ? 1 : 0;
    }
  }

  getTileColor(tile: Tile): string | undefined {
    const index = tile.rx + tile.ry * this.stride;
    if (this.shroud?.getShroudType(tile) === ShroudType.Unexplored && !this.aboveShroudTiles[index]) return '#000000';
    const color = new ThreeRuntime.Color(this.tileColors[index]);
    if (this.shroud?.isFlagged(tile, ShroudFlag.Darken) && !this.tileWithTechnos[index]) color.multiplyScalar(0.35);
    return '#' + color.getHexString();
  }
}
