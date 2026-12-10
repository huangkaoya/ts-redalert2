#!/usr/bin/env node
// Real-game regression for Mastermind overload (gamemd CaptureManagerClass
// 0x471A50). A Mastermind captures stock vehicles through the player's own
// attack order until it is past its safe count. Each overload hit is a
// C4Warhead ReceiveDamage: the bar drops by the [CombatDamage] Overload* row
// for the captive count, and the hit that empties it destroys the unit and
// frees its captives. Under an Iron Curtain the hit does no damage. The
// overload sound plays once per run of hits, every hit throws five spark
// bursts, and from the second row of the table on the hull is knocked sideways.
//
//   node tools/test-mastermind-overload.mjs [--map xmp22s8.map] [--seed n] [--report file.json]
import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import * as THREE from 'three';

import { copyRuntimeFixtures, requireFixtureDirectory } from './stock-fixtures.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const assets = requireFixtureDirectory('YURI_SCENARIO_RES');
const argument = (name, fallback) => {
  const index = process.argv.indexOf('--' + name);
  return index === -1 ? fallback : process.argv[index + 1];
};
const mapName = argument('map', 'xmp22s8.map');
const seed = Number(argument('seed', '1720000000000'));
const reportFile = argument('report', undefined);
const maxTicks = 6000;
const CAPTIVE = 'TRUCKA'; // unarmed, so nothing but the overload touches the Mastermind

const work = await mkdtemp(path.join(tmpdir(), 'mastermind-overload-'));
const server = createServer(async (request, response) => {
  const match = /^\/(map|v2)\/([\w.-]+)$/.exec(new URL(request.url, 'http://localhost').pathname);
  if (match) {
    const file = path.join(assets, match[1], match[2]);
    const info = await stat(file).catch(() => undefined);
    if (info?.isFile()) {
      response.writeHead(200, { 'Content-Length': info.size });
      createReadStream(file).pipe(response);
      return;
    }
  }
  response.writeHead(404).end();
});

const exports = {
  'game/Game': 'Game',
  'game/gameopts/constants': 'NO_TEAM_ID, LOCAL_SKIRMISH_GAME_ID',
  'game/gameopts/GameOpts': 'AiDifficulty',
  'game/action/ActionType': 'ActionType',
  'game/order/OrderType': 'OrderType',
  'game/event/EventType': 'EventType',
  'engine/type/ObjectType': 'ObjectType',
  'network/gamestate/Replay': 'Replay',
  'headless/HeadlessGameFacade': 'ActionFactory, ActionFactoryReg',
  'headless/HeadlessEngineGameRunner': 'traceReplayGameHashes',
  'headless/DefaultGameOptions': 'createHeadlessGameOptions, defaultHeadlessRoomOptions',
  'headless/NodeRuntime': 'installHeadlessNodeRuntime',
  'headless/HeadlessLogger': 'HeadlessLogger',
};

const report = { mapName, seed, phases: [], table: undefined, hits: [], overloads: [], rolls: [], zombieTicks: [],
  curtain: undefined, destroyedAt: undefined, captivesFreed: undefined, crash: undefined, lastTick: 0 };
let failure;
try {
  await copyRuntimeFixtures(work);
  const bundle = path.join(work, 'runtime.mjs');
  await build({
    tsconfig: path.join(root, 'tsconfig.json'),
    stdin: { resolveDir: root, loader: 'ts', contents: Object.entries(exports).map(([module, names]) =>
      `export { ${names} } from './src/${module}';`).join('\n') },
    outfile: bundle, bundle: true, platform: 'node', format: 'esm', target: 'es2022',
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
    define: { __RA2WEB_HEADLESS_BUILD_ID__: '"mastermind-overload"' },
    alias: { '@ra2web/game-api': path.join(root, 'src/game/api/index.ts') },
    logLevel: 'error',
  });
  globalThis.THREE = THREE;
  const rt = await import(pathToFileURL(bundle).href);
  rt.installHeadlessNodeRuntime();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const siteUrl = `http://127.0.0.1:${server.address().port}/`;
  const runtime = {
    siteUrl, resourceRoot: work, gameResBaseUrl: siteUrl + 'v2/', mapsBaseUrl: siteUrl + 'map/',
    region: {}, wolConfig: {}, engineVersion: '0.88', gameRunner: 'engine',
  };
  await exercise(rt, runtime);
} catch (error) {
  failure = error;
} finally {
  if (server.listening) await new Promise(resolve => server.close(resolve));
  await rm(work, { recursive: true, force: true });
}
if (reportFile) await writeFile(reportFile, JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  mapName, phases: report.phases, lastTick: report.lastTick,
  hits: report.hits.map(hit => `${hit.tick}:${hit.captives}c-${hit.damage}>${hit.hitPoints}`),
  zombieTicks: report.zombieTicks.length, destroyedAt: report.destroyedAt, crash: report.crash?.message,
}));
if (failure) {
  console.error(failure.stack ?? failure);
  process.exit(1);
}
console.log('mastermind overload: ok');
process.exit(0);

async function exercise(rt, runtime) {
  const { Game, ActionType, OrderType, EventType, ObjectType, Replay, ActionFactory, ActionFactoryReg,
    NO_TEAM_ID, LOCAL_SKIRMISH_GAME_ID, AiDifficulty } = rt;
  const options = rt.createHeadlessGameOptions(['Overseer'], {
    ...rt.defaultHeadlessRoomOptions, mapName, maxSlots: 2, aiPlayerCount: 1, aiDifficulty: AiDifficulty.NativeEasy,
  });
  Object.assign(options, { shortGame: false, superWeapons: false, cratesAppear: false, credits: 10000, unitCount: 0 });
  Object.assign(options.humanPlayers[0], { teamId: NO_TEAM_ID });
  const replay = new Replay();
  replay.init(LOCAL_SKIRMISH_GAME_ID, seed, options, '0.88', 0);
  replay.finish(maxTicks);

  const originalStart = Game.prototype.start;
  const originalUpdate = Game.prototype.update;
  const done = Object.assign(new Error('scenario complete'), { scenarioComplete: true });
  let scenario;
  let scenarioError;

  function prepare(game) {
    const [home, rival] = game.getCombatants();
    assert.ok(home && !home.isAi && rival?.isAi, 'One local human House and one computer House');
    game.scenarioTeamRuntime?.setAiTriggers?.(rival.scenarioHouseName, false);
    const { map } = game;
    const origin = home.getOwnedObjects().find(object => object.tile).tile;
    const ground = game.rules.getObject('MIND', ObjectType.Vehicle);
    const clear = tile => !!tile && map.isWithinBounds(tile) && tile.z === origin.z &&
      !map.tileOccupation.getBridgeOnTile(tile) && !map.getGroundObjectsOnTile(tile).length &&
      map.terrain.getPassableSpeed(tile, ground.speedType, false, false) > 0;
    // A 7x7 patch of open, level ground: the Mastermind in the middle, captives around it.
    let centre;
    search: for (let ring = 4; ring <= 30; ring++) {
      for (let dy = -ring; dy <= ring; dy++) for (let dx = -ring; dx <= ring; dx++) {
        if (Math.abs(dx) !== ring && Math.abs(dy) !== ring) continue;
        const tile = map.tiles.getByMapCoords(origin.rx + dx, origin.ry + dy);
        if (!tile) continue;
        let open = true;
        for (let y = -3; y <= 3 && open; y++) for (let x = -3; x <= 3 && open; x++) {
          open = clear(map.tiles.getByMapCoords(tile.rx + x, tile.ry + y));
        }
        if (open) { centre = tile; break search; }
      }
    }
    assert.ok(centre, 'Open ground for the Mastermind and its captives');
    const spawn = (name, owner, dx, dy) => {
      const unit = game.createUnitForPlayer(game.rules.getObject(name, ObjectType.Vehicle), owner);
      game.spawnObject(unit, map.tiles.getByMapCoords(centre.rx + dx, centre.ry + dy));
      return unit;
    };
    game.mapShroudTrait.getPlayerShroud(home).revealAll();
    const mind = spawn('MIND', home, 0, 0);
    assert.ok(mind.mindControllerTrait?.infinite, 'MIND carries an InfiniteMindControl weapon');
    const ringCells = [[-2, -2], [0, -2], [2, -2], [2, 0], [2, 2], [0, 2], [-2, 2], [-2, 0]];
    const trucks = ringCells.map(([dx, dy]) => spawn(CAPTIVE, rival, dx, dy));

    const { overloadCount, overloadDamage, overloadFrames, c4Warhead } = game.rules.combatDamage;
    report.table = { overloadCount, overloadDamage, overloadFrames, c4Warhead,
      strength: mind.healthTrait.maxHitPoints, safe: mind.mindControllerTrait.maxCapacity };
    assert.deepEqual(report.table, { overloadCount: [3, 6, 10, 50], overloadDamage: [0, 50, 100, 500],
      overloadFrames: [30, 60, 60, 60], c4Warhead: 'Super', strength: 500, safe: 3 }, 'Stock rulesmd overload table');

    game.events.subscribe(EventType.InflictDamage, event => {
      if (event.target !== mind) return;
      report.hits.push({ tick: game.currentTick, captives: mind.mindControllerTrait.getTargets().length,
        damage: event.damageHitPoints, hitPoints: mind.healthTrait.getHitPoints(), attacker: !!event.attacker });
    });
    game.events.subscribe(EventType.MindControlOverload, event => {
      if (event.gameObject !== mind) return;
      report.overloads.push({ tick: game.currentTick, deathSound: event.deathSound,
        centre: { x: event.position.x, y: event.position.y, z: event.position.z },
        sparks: event.sparks.map(({ x, y, z, particleCount, light }) => ({ x, y, z, particleCount, light })) });
    });
    game.events.subscribe(EventType.ObjectDestroy, event => {
      if (event.target !== mind) return;
      report.destroyedAt = game.currentTick;
      report.destroyedBy = event.attackerInfo?.obj?.name ?? null;
    });

    const factory = new ActionFactory();
    new ActionFactoryReg().register(factory, game, undefined);
    return { game, home, rival, factory, mind, trucks, next: 0, phase: 'safe', phaseTick: 0, target: 3 };
  }

  const captives = state => state.mind.mindControllerTrait.getTargets().length;
  // The same two actions a click on an enemy vehicle sends.
  function orderCapture(state, truck) {
    const { game, home, factory, mind } = state;
    const select = factory.create(ActionType.SelectUnits);
    select.player = home;
    select.unitIds = [mind.id];
    select.process();
    const order = factory.create(ActionType.OrderUnits);
    order.player = home;
    order.orderType = OrderType.Attack;
    order.target = game.createTarget(truck, truck.tile);
    order.process();
  }
  const phase = (state, name, target) => {
    report.phases.push({ name, tick: state.game.currentTick, captives: captives(state) });
    Object.assign(state, { phase: name, phaseTick: state.game.currentTick, target, ordered: undefined });
  };
  // Capture one truck after another until the Mastermind holds `state.target`.
  function captureUpTo(state) {
    if (captives(state) >= state.target) return true;
    const truck = state.ordered;
    if (!truck || truck.owner === state.home) {
      state.ordered = state.trucks[state.next++];
      assert.ok(state.ordered, 'A truck left to capture');
      orderCapture(state, state.ordered);
    }
    return false;
  }

  function advance(state) {
    const { game, mind, trucks, rival } = state;
    const waited = game.currentTick - state.phaseTick;
    if (!mind.isDestroyed) {
      if (mind.healthTrait.getHitPoints() <= 0) report.zombieTicks.push(game.currentTick);
      report.rolls.push({ tick: game.currentTick, roll: mind.getRockingRoll(0) });
    }
    assert.ok(waited <= 1500, `Phase ${state.phase} finishes within 1500 ticks`);
    if (state.phase === 'safe') {
      // Three captives: the first row of the table, no damage.
      if (!captureUpTo(state)) { state.phaseTick = game.currentTick; return; }
      if (waited >= 150) phase(state, 'second-row', 4);
    } else if (state.phase === 'second-row') {
      // A fourth: 50 a hit.
      if (!captureUpTo(state)) return;
      state.hitsAtStart ??= report.hits.length;
      if (report.hits.length >= state.hitsAtStart + 2) {
        // One captive dies: back within the safe count.
        const lost = mind.mindControllerTrait.getTargets()[0];
        game.destroyObject(lost, undefined);
        assert.equal(captives(state), 3, 'A destroyed captive leaves the Mastermind');
        state.reliefHits = report.hits.length;
        phase(state, 'relief', 3);
      }
    } else if (state.phase === 'relief') {
      if (waited >= 150) {
        assert.equal(report.hits.length, state.reliefHits, 'No overload damage within the safe count');
        // Past the safe count again, this time under an Iron Curtain.
        mind.invulnerableTrait.setActiveFor(130, game.currentTick);
        report.curtain = { from: game.currentTick, hitPoints: mind.healthTrait.getHitPoints() };
        phase(state, 'iron-curtain', 4);
      }
    } else if (state.phase === 'iron-curtain') {
      if (!captureUpTo(state)) return;
      if (mind.invulnerableTrait.isActive()) return;
      report.curtain.until ??= game.currentTick;
      if (report.hits.length > state.reliefHits) phase(state, 'third-row', 7);
    } else if (state.phase === 'third-row') {
      // Seven captives: 100 a hit until the Mastermind is gone.
      if (mind.isDestroyed) {
        report.captivesFreed = trucks.filter(truck => !truck.isDestroyed)
          .every(truck => truck.owner === rival && !truck.mindControllableTrait.isActive());
        throw done;
      }
      captureUpTo(state);
    }
  }

  Game.prototype.start = function (...args) {
    const result = originalStart.apply(this, args);
    try { scenario = prepare(this); } catch (error) { scenarioError = error; }
    return result;
  };
  Game.prototype.update = function (...args) {
    if (scenarioError) throw scenarioError;
    let result;
    try {
      result = originalUpdate.apply(this, args);
    } catch (error) {
      report.crash = { tick: this.currentTick, phase: scenario?.phase, message: String(error?.message ?? error),
        stack: String(error?.stack ?? '').split('\n').slice(0, 10) };
      throw error;
    }
    report.lastTick = this.currentTick;
    advance(scenario);
    return result;
  };

  const logger = new rt.HeadlessLogger('mastermind-overload', 'error');
  let runError;
  try {
    await rt.traceReplayGameHashes(runtime, replay.serialize(), maxTicks, logger);
  } catch (error) {
    if (!error?.scenarioComplete) runError = error;
  } finally {
    Object.assign(Game.prototype, { start: originalStart, update: originalUpdate });
  }
  if (report.crash) {
    assert.fail(`Game crashed at tick ${report.crash.tick} (${report.crash.phase}): ${report.crash.message}\n` +
      report.crash.stack.join('\n'));
  }
  // The reported bug: the bar ran out and the Mastermind stayed on the map.
  assert.deepEqual(report.zombieTicks, [], 'The Mastermind is never left alive with an empty bar');
  if (runError) throw runError;
  assert.ok(report.destroyedAt, 'The overload destroyed the Mastermind');
  assert.equal(report.destroyedBy, null, 'Nobody is credited with the kill');
  assert.equal(report.captivesFreed, true, 'Every surviving captive went back to its owner');

  // Damage: the row for the captive count, through C4Warhead (100% against every armor).
  const { overloadCount, overloadDamage, overloadFrames } = report.table;
  const row = count => {
    const index = overloadCount.findIndex(limit => count <= limit);
    return index === -1 ? overloadCount.length - 1 : index;
  };
  assert.ok(report.hits.length >= 5, 'Several overload hits');
  for (const hit of report.hits) {
    assert.equal(hit.attacker, false, 'Overload damage has no attacker');
    assert.ok(hit.captives > 3, `A hit only past the safe count (tick ${hit.tick})`);
    assert.equal(hit.damage, overloadDamage[row(hit.captives)], `Row damage for ${hit.captives} captives (tick ${hit.tick})`);
  }
  assert.equal(report.hits.at(-1).hitPoints, 0, 'The last hit emptied the bar');
  assert.equal(report.hits.at(-1).tick, report.destroyedAt, 'and destroyed the Mastermind in the same tick');
  assert.ok(report.hits.some(hit => hit.damage === 50) && report.hits.some(hit => hit.damage === 100), 'Both damaging rows were hit');
  // Cadence: OverloadFrames ticks are counted down between two checks.
  for (let index = 1; index < report.hits.length; index++) {
    const [before, hit] = [report.hits[index - 1], report.hits[index]];
    if (before.captives === 7 && hit.captives === 7) {
      assert.equal(hit.tick - before.tick, overloadFrames[row(7)] + 1, 'Third-row hits are 61 ticks apart');
    }
  }

  // Iron Curtain: the overload goes on, the damage does not land.
  const hitTicks = new Set(report.hits.map(hit => hit.tick));
  const absorbed = report.overloads.filter(overload => !hitTicks.has(overload.tick));
  assert.ok(absorbed.length >= 1, 'The Mastermind overloaded under the Iron Curtain');
  assert.ok(absorbed.every(overload => overload.tick >= report.curtain.from && overload.tick < report.curtain.until),
    'Only the Iron Curtain keeps an overload hit from doing damage');
  assert.ok(!report.hits.some(hit => hit.tick >= report.curtain.from && hit.tick < report.curtain.until),
    'No overload damage under the Iron Curtain');

  // Presentation: one event per overload, in its tick.
  assert.ok(report.hits.every(hit => report.overloads.some(overload => overload.tick === hit.tick)), 'One overload event per hit');
  const relief = report.phases.find(entry => entry.name === 'relief').tick;
  const firstAfterRelief = report.overloads.findIndex(overload => overload.tick > relief);
  report.overloads.forEach((overload, index) => {
    assert.equal(overload.deathSound, index === 0 || index === firstAfterRelief,
      `The overload sound opens each run of hits and is not repeated (tick ${overload.tick})`);
    assert.equal(overload.sparks.length, 5, 'Five spark bursts');
    for (const spark of overload.sparks) {
      assert.ok(Math.abs(spark.x - overload.centre.x) <= 200 && Math.abs(spark.z - overload.centre.z) <= 200, 'within 200 leptons');
      assert.ok(spark.y > overload.centre.y, 'above the hull');
      assert.equal(spark.particleCount, 6, 'SparkSys ParticleCap');
      // LightSize=15, no OneFrameLight, and SparkSpawnFrames=1 always spawns: one flash per burst.
      assert.deepEqual(spark.light, { size: 15, oneFrame: false, chance: 1 }, 'SparkSys light');
    }
  });
  // Rocking: 0.015 a tick in the second row, 0.03 in the third, level again before the next hit.
  // `rolls` holds the hull after each update; an update that ran as tick N is stored under N + 1.
  const rollAfter = tick => report.rolls.find(entry => entry.tick === tick + 1)?.roll;
  for (const hit of report.hits) {
    if (hit.tick === report.destroyedAt) continue;
    const kick = Math.fround(row(hit.captives) === 1 ? 0.015 : 0.03);
    assert.equal(rollAfter(hit.tick), 0, `Level when hit (tick ${hit.tick})`);
    assert.equal(Math.abs(rollAfter(hit.tick + 1)), kick, `Knocked sideways by ${kick} (tick ${hit.tick})`);
    assert.equal(rollAfter(hit.tick + 50), 0, `Level again 50 ticks later (tick ${hit.tick})`);
  }
  assert.ok(report.rolls.every(entry => Math.abs(entry.roll) < Math.PI / 4), 'The hull never tips to the stop');
}
