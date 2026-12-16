import { expect, test } from 'bun:test';
import { DataStream } from '@/data/DataStream';
import { GameOptRandomGen } from '@/game/gameopts/GameOptRandomGen';
import { AiDifficulty, type GameOpts } from '@/game/gameopts/GameOpts';
import { OBS_COUNTRY_ID } from '@/game/gameopts/constants';
import { applyPlyWater } from '@/game/gameopts/PlySkirmish';
import { Terrain } from '@/game/map/Terrain';
import { PLY_FORD_SPEED } from '@/game/map/PlyWater';
import { LandType } from '@/game/type/LandType';
import { SpeedType } from '@/game/type/SpeedType';
import { ReplayManager } from '@/gui/ReplayManager';
import { ReplayStorageMemStorage } from '@/gui/replay/ReplayStorageMemStorage';
import { Parser } from '@/network/gameopt/Parser';
import { Serializer } from '@/network/gameopt/Serializer';
import { Replay } from '@/network/gamestate/Replay';
import { ReplayRecorder } from '@/network/gamestate/ReplayRecorder';
import { uint8ArrayToBase64String } from '@/util/string';

const seed = 1799999999123;
const commander = 'Commander';
const options: GameOpts = {
    gameMode: 1, gameSpeed: 4, credits: 10000, unitCount: 5, shortGame: true,
    superWeapons: false, buildOffAlly: true, mcvRepacks: true, cratesAppear: false,
    destroyableBridges: true, multiEngineer: false, noDogEngiKills: false,
    mapName: 'river.map', mapTitle: 'River', mapDigest: 'abc', mapSizeBytes: 256,
    maxSlots: 2, mapOfficial: true, unknown: '17,9',
    humanPlayers: [{ name: commander, countryId: -2, colorId: -2, startPos: -2, teamId: -2 }],
    aiPlayers: [{ difficulty: AiDifficulty.Easy, countryId: -2, colorId: -2, startPos: -2, teamId: -2 }],
};

function map(wet = true) {
    const tiles = [LandType.Clear, wet ? LandType.Water : LandType.Clear, LandType.Clear]
        .map((landType, rx) => ({ rx, ry: 0, z: 0, landType }));
    const change = { subscribe() {}, unsubscribe() {} };
    const terrain = new Terrain(
        { forEach: tiles.forEach.bind(tiles), getByMapCoords: (x: number, y: number) => y === 0 ? tiles[x] : undefined } as any,
        0, { isWithinBounds: () => true, onLocalResize: change } as any,
        { onChange: change, getObjectsOnTile: () => [] } as any,
        { getLandRules: (land: LandType) => ({ getSpeedModifier: () => land === LandType.Water ? 0 : 1 }) } as any,
    );
    return { terrain, speed: () => terrain.getPassableSpeed(tiles[1] as any, SpeedType.Track, false, false) };
}

function recording(water: boolean, opts = options) {
    const replay = new Replay();
    replay.startRecording('0', seed, opts, water);
    replay.name = 'River battle';
    replay.engineVersion = '0.85';
    replay.modHash = '0';
    replay.finish(200);
    return replay;
}

test('only the local skirmish commander can activate fords in a live match', () => {
    const blocked = { enablePlyWater(): boolean { throw new Error('Touched excluded terrain'); } };
    const observer = { ...options.humanPlayers[0], countryId: OBS_COUNTRY_ID };
    for (const opts of [
        { ...options, humanPlayers: [observer] },
        { ...options, humanPlayers: [...options.humanPlayers, observer] },
        { ...options, mapName: 'Campaign/Sov08u.map' },
        { ...options, campaignId: 'soviet-08' },
        { ...options, ranked: true },
    ]) expect(applyPlyWater(blocked, '0', opts, commander, true, true)).toBe(false);
    expect(applyPlyWater(blocked, 'lan-42', options, commander, false, true)).toBe(false);
    expect(applyPlyWater(blocked, '0', options, commander, false, true)).toBe(false);
    expect(applyPlyWater(blocked, 'stream', options, undefined, true, true)).toBe(false);
    expect(applyPlyWater(blocked, '0', options, 'Another', true, true)).toBe(false);
    expect(applyPlyWater(blocked, '0', { ...options, plyWaterRule: 1 }, commander, true, false)).toBe(false);
    const dry = map(false);
    expect(applyPlyWater(dry.terrain, '0', options, commander, true, true)).toBe(false);
});

test('a ford recording restores the exact seed, actions and track speed with classic graphics', async () => {
    const live = map();
    expect(live.speed()).toBe(0);
    const water = applyPlyWater(live.terrain, '0', options, commander, true, true);
    expect(live.speed()).toBe(PLY_FORD_SPEED);
    const replay = recording(water);
    new ReplayRecorder({}, replay).recordActions(100, [
        { actionType: 3, player: { index: 0 }, serialize: () => new Uint8Array([2, 4, 7]) },
    ]);
    const manager = new ReplayManager(new ReplayStorageMemStorage());
    await manager.saveReplay(replay);
    const [entry] = await manager.loadList();
    const serialized = await manager.loadSerializedReplay(entry) as string;
    expect(serialized.split('\n')[0]).toBe('RA2TSREPL_v6_plywater1');
    expect(serialized.split('\n')[0]).not.toMatch(/^RA2TSREPL_v(\d+)$/);
    const header = await new Replay().parseHeader(new Blob([serialized]));
    expect(header.plyWaterRule).toBe(1);
    expect(header.gameOptsSerialized).toBe(new Serializer().serializeOptions(options));
    expect(new Parser().parseOptions(header.gameOptsSerialized)).not.toHaveProperty('plyWaterRule');
    expect(options).not.toHaveProperty('plyWaterRule');
    const loaded = await manager.loadReplay(entry);
    expect(loaded.gameTimestamp).toBe(seed);
    const colors = GameOptRandomGen.factory('0', seed).generateColors(options);
    const restored = GameOptRandomGen.factory(loaded.gameId, loaded.gameTimestamp).generateColors(loaded.gameOpts);
    expect([...restored.values()]).toEqual([...colors.values()]);
    expect(loaded.actionRecords).toEqual(replay.actionRecords);
    expect(loaded.serialize()).toBe(serialized);
    const playback = map();
    expect(applyPlyWater(playback.terrain, loaded.gameId, loaded.gameOpts, undefined, true, false)).toBe(true);
    expect(playback.speed()).toBe(live.speed());
    expect(() => applyPlyWater(map(false).terrain, '0', loaded.gameOpts, undefined, true, false)).toThrow(/ford rule/);
    expect(() => new Replay().unserialize(serialized.replace('\n0 ', '\nlan-id '))).toThrow(/local skirmish/);
    expect(() => new Replay().unserialize(serialized.replace('plywater1', 'plywater2'))).toThrow(/Unknown replay/);
    expect(recording(false, loaded.gameOpts).serialize()).toBe(recording(false).serialize());
});

test('native v5, v6 and legacy binary recordings stay dry with pixel graphics enabled', () => {
    const wire = new Serializer().serializeOptions(options);
    const v6 = 'RA2TSREPL_v6\nENGINE 0.85 0\n0 1799999999 ' + wire + '\nEND 200\n';
    const v5 = v6.replace('_v6', '_v5').replace(wire, btoa(wire));
    expect(recording(false).serialize()).toBe(v6);

    const binary = new DataStream();
    binary.writeUint32(0x52324152);
    binary.writeUint16(1);
    binary.writeUtf8WithLen('0.85').writeUtf8WithLen('0').writeUtf8WithLen('0');
    binary.writeUint32(1799999999);
    binary.writeUint32(200);
    binary.writeFloat64(seed);
    binary.writeUtf8WithLen(JSON.stringify({ ...options, plyWaterRule: 1 })).writeUtf8WithLen('Legacy');
    for (let i = 0; i < 3; i++) binary.writeUint32(0);
    for (const original of [v5, v6, uint8ArrayToBase64String(binary.toUint8Array())]) {
        const replay = new Replay();
        replay.unserialize(original);
        expect(replay.serialize()).toBe(v6);
        expect(replay.gameOpts).not.toHaveProperty('plyWaterRule');
        const playback = map();
        expect(applyPlyWater(playback.terrain, replay.gameId, replay.gameOpts, undefined, true, true)).toBe(false);
        expect(playback.speed()).toBe(0);
    }
});
