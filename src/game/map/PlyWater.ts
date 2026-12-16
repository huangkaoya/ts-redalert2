import type { Tile } from './Tile';
import { LandType } from '../type/LandType';

export const PLY_FORD_SPEED = 0.45;
type WaterTile = Pick<Tile, 'rx' | 'ry' | 'z' | 'landType'>;
const cardinal = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const wet = (tile: WaterTile) => tile.landType === LandType.Water || tile.landType === LandType.Beach;

export interface PlyWater {
    readonly hasFords: boolean;
    // 0 = dry, 1 = shallow, 2 = deep. A bridge deck is a separate path node.
    depth(tile: object): 0 | 1 | 2;
}

// Build one read-only depth field per map. Never change tile types or land rules:
// ships, targeting, construction and other matches keep their original terrain.
export function buildPlyWater<T extends WaterTile>(
    tiles: { forEach(visit: (tile: T) => void): void; getByMapCoords(x: number, y: number): T | undefined },
    within: (tile: T) => boolean,
    passableBank: (land: LandType) => boolean,
): PlyWater {
    const depths = new WeakMap<object, 1 | 2>();
    const coast: T[] = [];
    tiles.forEach(tile => {
        if (!wet(tile) || !within(tile)) return;
        depths.set(tile, 2);
        for (const [dx, dy] of cardinal) {
            const bank = tiles.getByMapCoords(tile.rx + dx, tile.ry + dy);
            if (!bank || wet(bank) || !within(bank) || Math.abs(bank.z - tile.z) > 1 ||
                bank.landType === LandType.Rock || bank.landType === LandType.Cliff || !passableBank(bank.landType)) continue;
            coast.push(tile);
            break;
        }
    });

    // Grow from both banks at once. A beach is the approach, while an open
    // water tile touching dry ground already counts as the first of two steps.
    for (const tile of coast) depths.set(tile, 1);
    function advance(front: T[]): T[] {
        const next: T[] = [];
        for (const tile of front) {
            for (const [dx, dy] of cardinal) {
                const other = tiles.getByMapCoords(tile.rx + dx, tile.ry + dy);
                if (!other || depths.get(other) !== 2 || other.z !== tile.z) continue;
                depths.set(other, 1);
                next.push(other);
            }
        }
        return next;
    }
    const first = advance(coast.filter(tile => tile.landType === LandType.Beach));
    advance(first.concat(coast.filter(tile => tile.landType === LandType.Water)));
    return { hasFords: coast.length > 0, depth: tile => depths.get(tile) ?? 0 };
}
