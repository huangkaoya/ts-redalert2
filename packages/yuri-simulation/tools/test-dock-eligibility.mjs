#!/usr/bin/env node
// Real-game regression for the production crash
//   "No matching trait found"  (DockTrait.reserveDockAt <- MoveToDockTask.onStart)
// A Floating Disc ordered into an own Tank Bunker was accepted by the dock
// and then had nothing to hold the reservation with. Stock units are sent to
// a Tank Bunker and a Service Depot through the same player order the UI
// issues; who gets in follows gamemd BuildingClass QueryCanEnter (0x43C2F8),
// the bunker test at 0x70FB50 and UnitClass::MouseOverObject (0x740130).
// One project decision departs from that: a Landable MovementZone=Fly
// vehicle (NightHawk) may enter where YR shows NoEnter.
//
//   node tools/test-dock-eligibility.mjs [--map xmp22s8.map] [--seed n] [--report file.json]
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
const maxTicks = 9000;

// Who a stock Tank Bunker takes: Bunkerable, a turret with a weapon on it,
// not SpeedType=Hover, not BalloonHover.
const BUNKER_ROSTER = {
  LTNK: true, HTNK: true, MTNK: true, HTK: true,
  SREF: true, // no Primary: the turret weapon is Weapon1
  FV: true, YTNK: true, // WeaponCount types
  DISK: false, // BalloonHover, SpeedType=Hover
  ZEP: false, // BalloonHover, Bunkerable=no
  ROBO: false, // SpeedType=Hover
  MGTK: false, TNKD: false, MIND: false, BFRT: false, // Turret=no
  HIND: false, // Turret=no, SpeedType=Hover
  SCHP: false, // Bunkerable=no
  LCRF: false, // Bunkerable=no
};
// A Service Depot takes any vehicle that is not BalloonHover; an Amphibious
// MovementZone is exempt from the Naval match.
const DEPOT_ROSTER = {
  LTNK: true, HTNK: true, MTNK: true, SREF: true, FV: true, ROBO: true, MGTK: true, TNKD: true,
  HIND: true, // MovementZone=Fly, Landable: let in by project decision
  SCHP: true, // accepted by the depot, refused on the unit side (MovementZone=Fly, not Landable)
  LCRF: true,
  DISK: false, ZEP: false,
};

const work = await mkdtemp(path.join(tmpdir(), 'dock-eligibility-'));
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
  'game/gameobject/BuildStatus': 'BuildStatus',
  'game/gameobject/task/MoveToDockTask': 'MoveToDockTask',
  'game/gameobject/task/AttackTask': 'AttackTask',
  'game/gameobject/trait/DockableTrait': 'DockableTrait',
  'game/action/ActionType': 'ActionType',
  'game/order/OrderType': 'OrderType',
  'engine/type/ObjectType': 'ObjectType',
  'network/gamestate/Replay': 'Replay',
  'headless/HeadlessGameFacade': 'ActionFactory, ActionFactoryReg',
  'headless/HeadlessEngineGameRunner': 'traceReplayGameHashes',
  'headless/DefaultGameOptions': 'createHeadlessGameOptions, defaultHeadlessRoomOptions',
  'headless/NodeRuntime': 'installHeadlessNodeRuntime',
  'headless/HeadlessLogger': 'HeadlessLogger',
};

const report = { mapName, seed, phases: [], roster: {}, orders: [], docked: [], crash: undefined, lastTick: 0 };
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
    define: { __RA2WEB_HEADLESS_BUILD_ID__: '"dock-eligibility"' },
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
  mapName, phases: report.phases, lastTick: report.lastTick, orders: report.orders.length,
  docked: report.docked, crash: report.crash?.message,
}));
if (failure) {
  console.error(failure.stack ?? failure);
  process.exit(1);
}
console.log('dock eligibility: ok');
process.exit(0);

async function exercise(rt, runtime) {
  const { Game, BuildStatus, MoveToDockTask, AttackTask, DockableTrait, ActionType, OrderType, ObjectType, Replay,
    ActionFactory, ActionFactoryReg, NO_TEAM_ID, LOCAL_SKIRMISH_GAME_ID, AiDifficulty } = rt;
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
    const find = (center, admit, radius = 30) => {
      for (let ring = 1; ring <= radius; ring++) {
        for (let dy = -ring; dy <= ring; dy++) for (let dx = -ring; dx <= ring; dx++) {
          if (Math.abs(dx) !== ring && Math.abs(dy) !== ring) continue;
          const tile = map.tiles.getByMapCoords(center.rx + dx, center.ry + dy);
          if (tile && map.isWithinBounds(tile) && admit(tile)) return tile;
        }
      }
    };
    const ground = game.rules.getObject('MTNK', ObjectType.Vehicle);
    const clear = (tile, rules) => !!tile && map.isWithinBounds(tile) && tile.z === origin.z &&
      !map.tileOccupation.getBridgeOnTile(tile) && !map.getGroundObjectsOnTile(tile).length &&
      map.terrain.getPassableSpeed(tile, rules.speedType, false, false) > 0;
    // Keep a lane of open ground around every footprint so tanks can drive up.
    const open = (tile, building) => {
      const cells = map.tileOccupation.calculateTilesForGameObject(tile, building);
      const xs = cells.map(cell => cell.rx);
      const ys = cells.map(cell => cell.ry);
      for (let rx = Math.min(...xs) - 2; rx <= Math.max(...xs) + 2; rx++) {
        for (let ry = Math.min(...ys) - 2; ry <= Math.max(...ys) + 2; ry++) {
          if (!clear(map.tiles.getByMapCoords(rx, ry), ground)) return false;
        }
      }
      return true;
    };
    const spawnBuilding = (name, center = origin) => {
      const building = game.createObject(ObjectType.Building, name);
      game.changeObjectOwner(building, home);
      const tile = find(center, candidate => open(candidate, building));
      assert.ok(tile, `Open ground for ${name}`);
      building.setInitialBuildStatus(BuildStatus.Ready);
      game.spawnObject(building, tile);
      return building;
    };
    const spawnUnit = (name, center, owner = home) => {
      const rules = game.rules.getObject(name, ObjectType.Vehicle);
      const unit = game.createUnitForPlayer(rules, owner);
      // Fliers spawn on the same ground cells as everyone else.
      const tile = find(center, candidate => clear(candidate, ground) && clear(candidate, rules));
      assert.ok(tile, `Open ground for ${name}`);
      game.spawnObject(unit, tile);
      return unit;
    };

    game.mapShroudTrait.getPlayerShroud(home).revealAll();
    for (let count = 0; count < 3; count++) spawnBuilding('NAPOWR');
    const bunkers = [spawnBuilding('NATBNK'), spawnBuilding('NATBNK'), spawnBuilding('NATBNK')];
    const depot = spawnBuilding('GADEPT');
    for (const bunker of bunkers) assert.ok(bunker.dockTrait && bunker.tankBunkerTrait, 'NATBNK is a Tank Bunker');
    assert.ok(depot.dockTrait && depot.unitRepairTrait, 'GADEPT is a Service Depot');

    const units = {};
    for (const name of new Set([...Object.keys(BUNKER_ROSTER), ...Object.keys(DEPOT_ROSTER)])) {
      units[name] = spawnUnit(name, name in { LTNK: 1, SREF: 1, HTNK: 1 } ? bunkers[0].tile : depot.tile);
    }
    const patient = spawnUnit('MTNK', depot.tile);

    const factory = new ActionFactory();
    new ActionFactoryReg().register(factory, game, undefined);
    return { game, home, rival, factory, bunkers, depot, units, patient, spawnUnit, phase: 'disk', phaseTick: 0, fresh: true };
  }

  const dockTask = unit => unit.unitOrderTrait.getTasks().find(task => task instanceof MoveToDockTask);
  // The same two actions a click on the building sends.
  function orderDock(state, unit, building) {
    const { game, home, factory } = state;
    const select = factory.create(ActionType.SelectUnits);
    select.player = home;
    select.unitIds = [unit.id];
    select.process();
    const order = factory.create(ActionType.OrderUnits);
    order.player = home;
    order.orderType = OrderType.Dock;
    order.target = game.createTarget(building, building.tile);
    order.process();
    report.orders.push({ tick: game.currentTick, unit: unit.name, building: building.name });
  }
  const phase = (state, name) => {
    report.phases.push({ name, tick: state.game.currentTick });
    state.phase = name;
    state.phaseTick = state.game.currentTick;
    state.fresh = true;
  };
  const hurt = unit => { unit.healthTrait.health = 50; };

  function advance(state) {
    const { game, bunkers, depot, units, patient } = state;
    const waited = game.currentTick - state.phaseTick;
    // First tick of the phase.
    const fresh = state.fresh;
    state.fresh = false;
    const within = (limit, what) => assert.ok(waited <= limit, `${what} within ${limit} ticks (phase ${state.phase})`);
    if (state.phase === 'disk') {
      // The production crash: the order is accepted and the task dies in onStart.
      if (fresh) {
        state.phaseTick = game.currentTick;
        orderDock(state, units.DISK, bunkers[0]);
      }
      if (waited < 5) return;
      assert.equal(dockTask(units.DISK), undefined, 'A Floating Disc gets no dock task for a Tank Bunker');
      assert.equal(bunkers[0].dockTrait.getAvailableDockCount(), 1, 'The bunker dock stays unreserved');
      phase(state, 'roster');
    } else if (state.phase === 'roster') {
      if (fresh) {
        const admitted = (building, roster) => Object.fromEntries(Object.keys(roster).map(name =>
          [name, building.dockTrait.isValidUnitForDock(units[name])]));
        report.roster = { bunker: admitted(bunkers[0], BUNKER_ROSTER), depot: admitted(depot, DEPOT_ROSTER) };
        assert.deepEqual(report.roster.bunker, BUNKER_ROSTER, 'Tank Bunker roster');
        assert.deepEqual(report.roster.depot, DEPOT_ROSTER, 'Service Depot roster');
        for (const building of [bunkers[0], depot]) {
          for (const unit of Object.values(units)) {
            if (building.dockTrait.isValidUnitForDock(unit)) {
              assert.ok(unit.traits.find(DockableTrait), `${unit.name} can hold a reservation at ${building.name}`);
            }
          }
        }
        // Everyone the bunker turns away is ordered in anyway.
        for (const [name, admit] of Object.entries(BUNKER_ROSTER)) {
          if (!admit) orderDock(state, units[name], bunkers[0]);
        }
        return;
      }
      if (waited < 5) return;
      for (const [name, admit] of Object.entries(BUNKER_ROSTER)) {
        if (!admit) assert.equal(dockTask(units[name]), undefined, `${name} gets no dock task for a Tank Bunker`);
      }
      assert.equal(bunkers[0].dockTrait.getAvailableDockCount(), 1, 'The bunker dock stays unreserved');
      orderDock(state, units.LTNK, bunkers[0]);
      orderDock(state, units.SREF, bunkers[1]);
      phase(state, 'bunker');
    } else if (state.phase === 'bunker') {
      within(1500, 'The Lasher and the Prism Tank drive into their bunkers');
      if (bunkers[0].dockTrait.isDocked(units.LTNK) && bunkers[1].dockTrait.isDocked(units.SREF)) {
        assert.ok(bunkers[0].tankBunkerTrait.isOccupied() && bunkers[1].tankBunkerTrait.isOccupied());
        report.docked.push('LTNK>NATBNK', 'SREF>NATBNK');
        orderDock(state, units.HTNK, bunkers[2]);
        phase(state, 'parasite');
      }
    } else if (state.phase === 'parasite') {
      // A Terror Drone gets in while the Rhino is on its way: the bunker asks
      // again when the tank reaches the pit (DOCKING, 0x43C86A).
      const rhino = units.HTNK;
      const dock = bunkers[2].dockTrait;
      within(1500, 'The Rhino reaches the bunker and is turned away');
      if (!state.infestedAt) {
        assert.ok(!dock.isDocked(rhino), 'The Rhino is still on its way');
        if (waited >= 5) assert.ok(dockTask(rhino), 'The Rhino accepted the order');
        if (rhino.parasiteableTrait.getParasite()) {
          state.infestedAt = game.currentTick;
          assert.equal(dock.isValidUnitForDock(rhino), false, 'A parasited tank is not bunker material');
        } else if (!state.drone) {
          const gap = Math.max(Math.abs(rhino.tile.rx - dock.getDockTile(0).rx), Math.abs(rhino.tile.ry - dock.getDockTile(0).ry));
          if (dock.hasReservedDockForUnit(rhino) && gap <= 8) {
            state.drone = state.spawnUnit('DRON', rhino.tile, state.rival);
            state.drone.unitOrderTrait.addTask(
              new AttackTask(game, game.createTarget(rhino, rhino.tile), state.drone.primaryWeapon, { force: true }));
          }
        }
        return;
      }
      assert.ok(!dock.isDocked(rhino), 'A parasited Rhino never settles into the bunker');
      if (!dockTask(rhino)) {
        assert.equal(dock.getAvailableDockCount(), 1, 'The refused Rhino gave its reservation back');
        assert.ok(!bunkers[2].tankBunkerTrait.isOccupied());
        report.docked.push('HTNK(parasite)!NATBNK');
        for (const unit of [patient, units.HIND, units.SCHP, units.LCRF]) hurt(unit);
        orderDock(state, patient, depot);
        orderDock(state, units.SCHP, depot);
        phase(state, 'depot');
      }
    } else if (state.phase === 'depot') {
      within(2500, 'The damaged Grizzly is repaired at the depot');
      if (waited === 5) {
        assert.ok(dockTask(patient), 'A damaged Grizzly heads for the depot');
        // NoEnter: the depot would take it, the unit side refuses.
        assert.equal(dockTask(units.SCHP), undefined, 'A Siege Chopper (MovementZone=Fly) gets no dock task for a depot');
      }
      if (patient.healthTrait.health === 100 && waited > 5) {
        report.docked.push('MTNK>GADEPT');
        assert.equal(units.SCHP.healthTrait.health, 50, 'The Siege Chopper was not serviced');
        orderDock(state, units.HIND, depot);
        phase(state, 'nighthawk');
      }
    } else if (state.phase === 'nighthawk') {
      // MovementZone=Fly but Landable: flies over, sets down on the pad and is repaired.
      within(2500, 'The damaged NightHawk is repaired at the depot');
      if (waited === 5) assert.ok(dockTask(units.HIND), 'A damaged NightHawk heads for the depot');
      if (units.HIND.healthTrait.health === 100) {
        assert.ok(depot.dockTrait.isDocked(units.HIND), 'The NightHawk is repaired on the pad');
        report.docked.push('HIND>GADEPT');
        orderDock(state, units.LCRF, depot);
        phase(state, 'amphibious');
      }
    } else if (state.phase === 'amphibious') {
      // Naval=yes, MovementZone=Amphibious: welcome at a land depot.
      within(2500, 'The damaged Amphibious Transport is repaired at the depot');
      if (waited === 5) assert.ok(dockTask(units.LCRF), 'A damaged Amphibious Transport heads for the depot');
      if (units.LCRF.healthTrait.health === 100) {
        report.docked.push('LCRF>GADEPT');
        throw done;
      }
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

  const logger = new rt.HeadlessLogger('dock-eligibility', 'error');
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
  if (runError) throw runError;
  assert.equal(report.phases.at(-1)?.name, 'amphibious', 'The scenario reached the last docking');
  assert.deepEqual(report.docked,
    ['LTNK>NATBNK', 'SREF>NATBNK', 'HTNK(parasite)!NATBNK', 'MTNK>GADEPT', 'HIND>GADEPT', 'LCRF>GADEPT']);
}
