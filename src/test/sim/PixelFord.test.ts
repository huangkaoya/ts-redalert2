import { describe, expect, test } from "bun:test";
import { TerrainType } from "@/engine/type/TerrainType";
import { DriveLocomotor } from "@/game/gameobject/locomotor/DriveLocomotor";
import { Terrain } from "@/game/map/Terrain";
import { TileCollection, type Tile } from "@/game/map/TileCollection";
import { Vector2 } from "@/game/math/Vector2";
import { Vector3 } from "@/game/math/Vector3";
import { LandType } from "@/game/type/LandType";
import { SpeedType } from "@/game/type/SpeedType";
import { EventDispatcher } from "@/util/event";

const surfaces: Record<string, TerrainType> = {
    ".": TerrainType.Clear, "~": TerrainType.Water, "=": TerrainType.Shore,
    "#": TerrainType.Cliff, "x": TerrainType.Rough,
};

// Real passability graphs and locomotor, with a small map and fixed land rules.
function battlefield(...rows: string[]) {
    const data = rows.flatMap((row, y) => [...row].map((cell, x) => ({
        rx: x + 1, ry: y + 1, dx: x + 1, dy: y + 1, z: 0, tileNum: surfaces[cell], subTile: 0,
    })));
    const tiles = new TileCollection(data, {
        getTileImage: tileNum => ({ terrainType: tileNum, rampType: 0, height: 0, radarLeft: undefined! }),
        isCliffTile: () => false, isHighBridgeBoundaryTile: () => false,
    }, { cliffBackImpassability: 0 }, () => 0);
    const at = (x: number, y = 0) => tiles.getByMapCoords(x + 1, y + 1)!;
    const outside = new Set<Tile>();
    const obstacles = new Set<Tile>();
    const bounds = { onLocalResize: new EventDispatcher(), isWithinBounds: (tile: Tile) => !outside.has(tile) };
    const occupancy = {
        onChange: new EventDispatcher(),
        getObjectsOnTile: (tile: Tile) => obstacles.has(tile) ? [{ rules: {}, isTerrain: () => true }] : [],
        getBridgeOnTile: () => undefined,
    };
    const rules = { getLandRules: (land: LandType) => ({
        getSpeedModifier(type: SpeedType) {
            if (land === LandType.Water || land === LandType.Beach) {
                return type === SpeedType.Float || type === SpeedType.Amphibious ? 1 : 0;
            }
            return land === LandType.Cliff || land === LandType.Rough || type === SpeedType.Float ? 0 : 1;
        },
    }) };
    const make = () => new Terrain(tiles, 1, bounds as any, occupancy as any, rules as any);
    const terrain = make();
    const path = (type = SpeedType.Track, infantry = false) =>
        terrain.computePath(type, infantry, at(0), false, at(rows[0].length - 1), false, { bestEffort: false });
    return { terrain, at, make, outside, obstacles, path, resize: () => bounds.onLocalResize.dispatch(bounds) };
}

describe("local pixel skirmish fords", () => {
    test("four-cell channel joins the two banks only for tracked vehicles in this match", () => {
        const { terrain, at, make, path } = battlefield(".=~~~~=.");
        const classic = make();
        const original = at(2).landType;
        expect(path()).toHaveLength(0); // Warm the disconnected graph before turning on the rule.
        expect(terrain.enablePlyWater()).toBe(true);
        expect(path().map(node => node.tile.rx)).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
        expect(path(SpeedType.Wheel)).toHaveLength(0);
        expect(path(SpeedType.Foot, true)).toHaveLength(0);
        expect(path(SpeedType.Track, true)).toHaveLength(0);
        expect(at(2).landType).toBe(original);
        expect(classic.getPassableSpeed(at(2), SpeedType.Track, false, false)).toBe(0);
        expect(classic.computePath(SpeedType.Track, false, at(0), false, at(7), false, { bestEffort: false })).toHaveLength(0);
    });

    test("a fifth water tile leaves an impassable deep center, without changing naval travel", () => {
        const { terrain, at, path } = battlefield(".~~~~~.");
        terrain.enablePlyWater();
        expect([1, 2, 3, 4, 5].map(x => terrain.plyWater!.depth(at(x)))).toEqual([1, 1, 2, 1, 1]);
        expect(path()).toHaveLength(0);
        expect(terrain.getPassableSpeed(at(3), SpeedType.Track, false, false)).toBe(0);
        expect(terrain.getPassableSpeed(at(1), SpeedType.Float, false, false)).toBe(1);
        expect(terrain.getPassableSpeed(at(3), SpeedType.Float, false, false)).toBe(1);
        expect(path(SpeedType.Amphibious)).toHaveLength(7);
    });

    test("a faster dry detour wins, and bridge decks and solid obstacles keep their rules", () => {
        const { terrain, at, obstacles, path } = battlefield(".~~~~.", "......");
        terrain.enablePlyWater();
        const route = path();
        expect(route[0].tile).toBe(at(5));
        expect(route.every(n => n.tile.landType === LandType.Clear)).toBe(true);
        const wet = at(2);
        wet.onBridgeLandType = LandType.Road;
        expect(terrain.getPassableSpeed(wet, SpeedType.Track, false, true)).toBe(1);
        expect(terrain.getPassableSpeed(wet, SpeedType.Track, false, false)).toBe(0.45);
        obstacles.add(wet);
        expect(terrain.getPassableSpeed(wet, SpeedType.Track, false, false)).toBe(0);
    });

    test("off-map, cliff, impassable and elevated banks cannot seed shallow water", () => {
        const { terrain, at, outside, resize } = battlefield(".~#~x~.");
        outside.add(at(0));
        at(6).z = 2;
        expect(terrain.enablePlyWater()).toBe(false);
        for (const x of [1, 3, 5]) expect(terrain.getPassableSpeed(at(x), SpeedType.Track, false, false)).toBe(0);
        outside.clear();
        resize();
        expect(terrain.plyWater).toBeUndefined();
        expect(terrain.getPassableSpeed(at(1), SpeedType.Track, false, false)).toBe(0);
    });

    test("driving slows to 45 percent in water and recovers on the far bank", () => {
        const { terrain, at } = battlefield(".~~.");
        terrain.enablePlyWater();
        const drive = new DriveLocomotor({ map: { terrain } });
        const position = new Vector2(384, 384);
        const unit = {
            tile: at(0), onBridge: false, rules: { speedType: SpeedType.Track },
            moveTrait: { baseSpeed: 20, velocity: new Vector3() },
            isInfantry: () => false, position: { getMapPosition: () => position },
        };
        const target = new Vector2(1152, 384);
        const steps = new Map<number, number>();
        for (let tick = 0; position.x < target.x && tick < 100; tick++) {
            unit.tile = at(Math.floor(position.x / 256) - 1);
            const { distance } = drive.tick(unit, target, target);
            if (!steps.has(unit.tile.rx)) steps.set(unit.tile.rx, distance.x);
            position.x += distance.x;
        }
        expect(steps.size).toBe(4);
        [20, 9, 9, 20].forEach((speed, index) => expect(steps.get(index + 1)).toBeCloseTo(speed, 8));
        expect(position.x).toBe(target.x);
    });
});
