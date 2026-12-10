import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import * as THREE from 'three';

import { requireFixtureDirectory } from './stock-fixtures.mjs';

const root = path.resolve(import.meta.dirname, '..');
const retail = requireFixtureDirectory('WERHD_RETAIL_ROOT');
const temporary = await mkdtemp(path.join(tmpdir(), 'werhd-campaign-bridge-'));

try {
  const bundle = path.join(temporary, 'engine.mjs');
  await build({
    tsconfig: path.join(root, 'tsconfig.json'),
    stdin: {
      resolveDir: root,
      contents: [
        'data/DataStream', 'data/IniFile', 'data/MapFile', 'data/MixFile', 'data/TmpFile',
        'engine/Engine', 'engine/EngineType', 'engine/LazyResourceCollection', 'engine/type/ObjectType',
        'game/GameFactory', 'game/action/ActionFactory', 'game/action/ActionFactoryReg', 'game/action/ActionQueue',
        'game/api/ActionsApi', 'game/event/EventType', 'game/order/OrderType',
        'game/theater/TileSets', 'util/BoxedVar', 'headless/DefaultGameOptions',
      ].map(module => `export * from './src/${module}';`).join('\n'),
    },
    outfile: bundle, bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
  });
  globalThis.THREE = THREE;
  const e = await import(pathToFileURL(bundle));
  e.Engine.activeEngine = e.EngineType.YurisRevenge;
  const archive = async name => new e.MixFile(new e.DataStream(await readFile(path.join(retail, name))), name);
  const [ra2md, patch, maps, multiplayerMaps, ra2] = await Promise.all(
    ['ra2md.mix', 'expandmd01.mix', 'mapsmd03.mix', 'multimd.mix', 'ra2.mix'].map(archive),
  );
  const nested = (container, name) => new e.MixFile(container.openFile(name).stream, name);
  const local = nested(ra2md, 'localmd.mix');
  const ini = (container, name) => new e.IniFile(container.openFile(name).readAsString('latin1'));
  const rules = e.Engine.patchAudioVisualRules(ini(patch, 'rulesmd.ini'));
  const art = ini(local, 'artmd.ini');
  const ai = ini(local, 'aimd.ini');
  const theaters = new Map();
  function tileSetsFor(map) {
    if (theaters.has(map.theaterType)) return theaters.get(map.theaterType);
    const { theaterIni, mixes, extension } = e.Engine.getTheaterSettings(e.Engine.activeEngine, map.theaterType);
    const tileArchives = mixes.flatMap(name => {
      const source = [ra2md, ra2].find(container => container.containsFile(name));
      return source ? [nested(source, name)] : [];
    });
    const tileData = new e.LazyResourceCollection(file => new e.TmpFile(file));
    tileData.setVfs({
      fileExists: name => tileArchives.some(container => container.containsFile(name)),
      openFile: name => tileArchives.find(container => container.containsFile(name)).openFile(name),
    });
    const tileSets = new e.TileSets(ini(local, theaterIni));
    tileSets.loadTileData(tileData, extension);
    theaters.set(map.theaterType, tileSets);
    return tileSets;
  }

  const logger = { debug() {}, info() {}, warn() {} };
  const makeGame = (map, options) => e.GameFactory.create(map, tileSetsFor(map), rules, art, ai, new e.IniFile(), [], 845, 1,
    options, { getById: () => ({ type: 0 }) }, true, {}, logger, new e.BoxedVar(false), new e.BoxedVar(-1), logger);
  const roomOptions = { ...e.defaultHeadlessRoomOptions, aiPlayerCount: 0, maxSlots: 1 };
  const checks = [];
  for (const [name, campaignId, expectedDestruction] of [
    ['all06umd.map', 'yuri-allied-06', false],
    ['sov03umd.map', 'yuri-soviet-03', true],
  ]) {
    const map = new e.MapFile(maps.openFile(name));
    assert.equal(map.getSection('SpecialFlags').getBool('DestroyableBridges', true), expectedDestruction);
    const options = e.createHeadlessGameOptions(['Player 1'], {
      ...roomOptions, mapName: name,
    });
    Object.assign(options, { campaignId, shortGame: false, credits: 0, unitCount: 0, cratesAppear: false });
    const game = makeGame(map, options);
    const player = game.getPlayerByName('Player 1');
    game.init(player);
    game.start();
    try {
      const check = exerciseShelling(e, game, player);
      checks.push({ name, expectedDestruction, effectiveFlag: game.gameOpts.destroyableBridges, ...check });
    } finally {
      game.dispose();
    }
  }
  console.log(JSON.stringify(checks));
  for (const check of checks) {
    assert.equal(check.effectiveFlag, check.expectedDestruction, `${check.name} must propagate the authored flag`);
    assert.equal(check.destroyed, check.expectedDestruction, `${check.name} bridge result from ordinary attack orders`);
    if (!check.expectedDestruction) assert.equal(check.endHealth, check.startHealth);
  }
  assert.ok(checks[0].detonations >= checks[1].detonations, 'Protection must outlast enough hits to collapse the control deck');

  const lobbyMapName = 'xmp29u2.map';
  const lobbyChecks = [];
  for (const lobbySetting of [false, true]) {
    const map = new e.MapFile(multiplayerMaps.openFile(lobbyMapName));
    assert.equal(map.getSection('SpecialFlags').getBool('DestroyableBridges', true), false);
    const options = e.createHeadlessGameOptions(['Player 1'], { ...roomOptions, mapName: lobbyMapName });
    options.destroyableBridges = lobbySetting;
    options.humanPlayers[0].startPos = 0;
    const game = makeGame(map, options);
    try {
      assert.equal(game.gameOpts.destroyableBridges, lobbySetting, 'Lobby bridge option must take precedence');
      lobbyChecks.push({ lobbySetting, effectiveFlag: game.gameOpts.destroyableBridges });
    } finally {
      game.dispose();
    }
  }
  console.log(JSON.stringify({ map: lobbyMapName, lobbyChecks }));
} finally {
  await rm(temporary, { recursive: true, force: true });
}

function exerciseShelling(e, game, player) {
  const unit = game.createUnitForPlayer(game.rules.getObject('MTNK', e.ObjectType.Vehicle), player);
  const hostileArmedUnits = game.getWorld().getAllObjects().filter(object => object.isTechno() &&
    object.primaryWeapon && object.owner !== player && !object.owner.isNeutral &&
    !game.alliances.areAllied(player, object.owner));
  const pieces = [...game.map.bridges.pieces].filter(({ obj, prev, next }) =>
    obj.isHighBridge() && prev && next && game.map.mapBounds.isWithinBounds(obj.tile));
  const setup = pieces.flatMap(({ obj }) => {
    const tile = obj.tile;
    const end = game.map.bridges.getPieceTiles(game.map.bridges.getPieceAtTile(tile)).at(-1);
    const forbidden = new Set([tile, end]);
    const spawns = [];
    for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) {
      const range = Math.hypot(dx, dy);
      if (range < 2 || range > 4) continue;
      const candidate = game.map.tiles.getByMapCoords(tile.rx + dx, tile.ry + dy);
      if (!candidate || forbidden.has(candidate) || !game.map.mapBounds.isWithinBounds(candidate) ||
          candidate.z !== tile.z + obj.tileElevation ||
          game.map.terrain.getPassableSpeed(candidate, unit.rules.speedType, false, false) <= 0 ||
          game.map.tileOccupation.getObjectsOnTile(candidate).length) continue;
      const threatDistance = hostileArmedUnits.reduce((nearest, hostile) => Math.min(nearest,
        Math.hypot(hostile.tile.rx - candidate.rx, hostile.tile.ry - candidate.ry)), Infinity);
      spawns.push({ obj, candidate, range, threatDistance });
    }
    return spawns;
  }).sort((a, b) => b.threatDistance - a.threatDistance || a.range - b.range)[0];
  assert.ok(setup, 'An authenticated stock map supplies a shellable span and accessible bank');
  const { obj: bridge, candidate: firingTile } = setup;
  const deck = bridge.tile;
  game.spawnObject(unit, firingTile);
  const orderFactory = new e.ActionFactory();
  new e.ActionFactoryReg().register(orderFactory, game, undefined);
  const queue = new e.ActionQueue();
  const actions = new e.ActionsApi(game, orderFactory, queue, { name: player.name, getDebugMode: () => false });
  const explosions = [];
  const shellWarhead = unit.primaryWeapon.warhead;
  game.events.subscribe(event => {
    if (event.type === e.EventType.WarheadDetonate && event.target === shellWarhead) explosions.push(event);
  });
  const startHealth = bridge.healthTrait.getHitPoints();
  for (let i = 0; i < 8; i++) game.update();
  actions.orderUnits([unit.id], e.OrderType.ForceAttack, deck.rx, deck.ry, true);
  for (const action of queue.dequeueAll()) action.process();
  for (let i = 0; i < 2500 && !bridge.isDestroyed; i++) game.update();
  assert.ok(explosions.length > 0, 'A real weapon must detonate during the attack');
  return { deck: [deck.rx, deck.ry], bank: [firingTile.rx, firingTile.ry],
    startHealth, endHealth: bridge.healthTrait.getHitPoints(), destroyed: bridge.isDestroyed, detonations: explosions.length };
}
