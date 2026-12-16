import { buildPlyWater, type PlyWater } from '../../game/map/PlyWater';
import type { Tile } from '../../game/map/Tile';

type WaterTile = Pick<Tile, 'rx' | 'ry' | 'z' | 'landType'>;
const fields = new WeakMap<object, PlyWater>();

export function getPlyWaterDepth(tile: object | undefined): 0 | 1 | 2 {
    return tile ? fields.get(tile)?.depth(tile) ?? 0 : 0;
}

// Live skirmishes share the simulation's read-only field. Standalone maps and
// classic recordings can draw shallow water without enabling vehicle passage.
export function prepareWaterDepth(tiles: Iterable<WaterTile>, water?: PlyWater): void {
    if (!water) {
        const grid = new Map<number, WaterTile>();
        const key = (x: number, y: number) => y * 65536 + x;
        for (const tile of tiles) grid.set(key(tile.rx, tile.ry), tile);
        tiles = grid.values();
        water = buildPlyWater<WaterTile>({
            forEach: visit => grid.forEach(visit),
            getByMapCoords: (x, y) => grid.get(key(x, y)),
        }, () => true, () => true);
    }
    for (const tile of tiles) fields.set(tile, water);
}
