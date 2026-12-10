import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import * as THREE from 'three';

import { copyRuntimeFixtures, requireFixtureDirectory } from './stock-fixtures.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const assets = requireFixtureDirectory('YURI_SCENARIO_RES');
const output = process.env.YURI_REPEAT_CAPTURE_OUTPUT;
const testModeOnly = process.argv.includes('--test-mode');
const work = await mkdtemp(path.join(tmpdir(), 'yuri-repeat-capture-'));
const mapName = 'xmp03t4.map';
const campaignMapName = 'sov07tmd.map';
let campaignMap;
const originalMap = await readFile(path.join(assets, 'map', mapName));
assert.equal(createHash('sha256').update(originalMap).digest('hex'),
  '7a390de363f79743dd54897a49302869a795f839f3387ff03e8c0b70a519e17e');
const server = createServer(async (request, response) => {
  const match = /^\/(map|v2)\/([\w.-]+)$/.exec(new URL(request.url, 'http://localhost').pathname);
  if (match) {
    if (match[1] === 'map' && match[2] === campaignMapName && campaignMap) {
      response.writeHead(200, { 'Content-Length': campaignMap.length }).end(campaignMap);
      return;
    }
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
  'game/action/ActionFactory': 'ActionFactory',
  'game/action/ActionFactoryReg': 'ActionFactoryReg',
  ...(testModeOnly ? {
    'game/action/LocalSkirmishActionQueue': 'LocalSkirmishActionQueue',
    'network/gameopt/Parser': 'Parser',
    'network/gameopt/Serializer': 'Serializer',
    'network/gamestate/SoloPlayTurnManager': 'SoloPlayTurnManager',
  } : {}),
  'game/action/ActionType': 'ActionType',
  'game/action/SelectUnitsAction': 'SelectUnitsAction',
  'game/action/OrderUnitsAction': 'OrderUnitsAction',
  'game/order/OrderType': 'OrderType',
  'game/order/OrderFactory': 'OrderFactory',
  'game/event/EventType': 'EventType',
  'game/gameobject/BuildStatus': 'BuildStatus',
  'game/gameopts/constants': 'NO_TEAM_ID, LOCAL_SKIRMISH_GAME_ID',
  'game/gameopts/GameOpts': 'AiDifficulty',
  'game/ai/NativeSkirmishHouseAi': 'NativeSkirmishHouseAi',
  'engine/type/ObjectType': 'ObjectType',
  'data/DataStream': 'DataStream',
  'data/MixFile': 'MixFile',
  'network/gamestate/Replay': 'Replay',
  'network/gamestate/ReplayRecorder': 'ReplayRecorder',
  'network/gamestate/ActionSerializer': 'ActionSerializer',
  'headless/HeadlessEngineGameRunner': 'traceReplayGameHashes, diagnoseBot3ReplayHeader',
  'headless/DefaultGameOptions': 'createHeadlessGameOptions, defaultHeadlessRoomOptions',
  'headless/NodeRuntime': 'installHeadlessNodeRuntime',
  'headless/HeadlessLogger': 'HeadlessLogger',
};

try {
  if (output) await mkdir(output, { recursive: true });
  await copyRuntimeFixtures(work);
  const bundle = path.join(work, 'runtime.mjs');
  await build({
    tsconfig: path.join(root, 'tsconfig.json'),
    stdin: { resolveDir: root, loader: 'ts', contents: Object.entries(exports).map(([module, names]) =>
      `export { ${names} } from './src/${module}';`).join('\n') },
    outfile: bundle, bundle: true, platform: 'node', format: 'esm', target: 'es2022',
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
    define: { __RA2WEB_HEADLESS_BUILD_ID__: '"yuri-repeat-capture"' },
    alias: { '@ra2web/game-api': path.join(root, 'src/game/api/index.ts') },
  });
  globalThis.THREE = THREE;
  const rt = await import(pathToFileURL(bundle).href);
  rt.installHeadlessNodeRuntime();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const siteUrl = `http://127.0.0.1:${server.address().port}/`;
  const runtime = {
    siteUrl, resourceRoot: work, gameResBaseUrl: siteUrl + 'v2/', mapsBaseUrl: siteUrl + 'map/',
    region: {}, wolConfig: {}, engineVersion: '0.87', gameRunner: 'engine',
  };
  if (!process.argv.includes('--campaign-only')) await exercise(rt, runtime);
  if (!testModeOnly && !process.argv.includes('--baseline') && !process.argv.includes('--skirmish-only') && !process.env.YURI_REPEAT_CAPTURE_MODE) {
    const retail = requireFixtureDirectory('WERHD_RETAIL_ROOT');
    const archive = new rt.MixFile(new rt.DataStream(await readFile(path.join(retail, 'mapsmd03.mix'))));
    campaignMap = Buffer.from(archive.openFile(campaignMapName).getBytes());
    assert.equal(createHash('sha256').update(campaignMap).digest('hex'),
      'eacf89952cb6e8eacd762f97895a062e0b6bfa16c8f916b901c1e667def266d4');
    await checkCampaign(rt, runtime);
  }
} finally {
  if (server.listening) await new Promise(resolve => server.close(resolve));
  await rm(work, { recursive: true, force: true });
}

async function exercise(rt, runtime) {
  const { Game, ActionFactory, ActionFactoryReg, ActionType, SelectUnitsAction, OrderUnitsAction, OrderFactory,
    OrderType, EventType, BuildStatus, NO_TEAM_ID, LOCAL_SKIRMISH_GAME_ID, AiDifficulty, NativeSkirmishHouseAi,
    ObjectType, Replay, ReplayRecorder, ActionSerializer } = rt;
  const baseline = process.argv.includes('--baseline');
  if (!baseline) assert.equal(Number.isInteger(OrderType.RepeatCapture), true, 'RepeatCapture has a real wire order');
  const title = 'repeat-capture-stock';
  const timestamp = 1720000000000;
  const deadline = 760;
  const logger = new rt.HeadlessLogger(title, 'error');
  const originalStart = Game.prototype.start;
  const originalUpdate = Game.prototype.update;
  const coordinates = ({ rx, ry }) => [rx, ry];
  const reports = [];
  const modes = testModeOnly ? [
    { name: 'manual-disabled', testMode: true, enabled: false },
    { name: 'manual-enabled', testMode: true, enabled: true, checkFullMap: true },
    { name: 'manual-allied-depot', testMode: true, enabled: true, depotName: 'GADEPT' },
  ] : baseline ? [{ name: 'baseline' }] : [
    { name: 'default' },
    { name: 'disabled', enabled: false },
    { name: 'enabled', enabled: true },
    { name: 'departed-target', enabled: true, departure: true },
  ];

  function prepare(game, mode) {
    const { map } = game;
    const [home, enemy, controllerOwner] = game.getCombatants();
    const ai = game.traits.getAll().find(trait => trait instanceof NativeSkirmishHouseAi);
    if (mode.testMode) {
      assert.deepEqual(game.getSkirmishTestCommandHouses(), [home, enemy, controllerOwner]);
      for (const player of [enemy, controllerOwner]) {
        assert.ok(!player.isAi && player.production, 'Manual side has its own human production and no AI');
        assert.equal(game.alliances.areAllied(home, player), false, 'Manual control preserves diplomacy');
      }
    } else {
      assert.ok(home && enemy?.isAi && controllerOwner?.isAi, 'Local human and two rival AI Houses');
      for (const player of [enemy, controllerOwner]) {
        game.scenarioTeamRuntime.setAiTriggers(player.scenarioHouseName, false);
      }
    }
    const depotName = mode.depotName ?? 'NADEPT';
    const vehicleRules = game.rules.getObject('BFRT', ObjectType.Vehicle);
    const worker = game.getConstructionWorker(home);
    const startingUnits = mode.testMode ? game.getCombatants().flatMap(player => player.getOwnedObjects()) : [];
    const origin = map.tiles.getAll().find(tile => {
      const point = (dx, dy) => map.tiles.getByMapCoords(tile.rx + dx, tile.ry + dy);
      return startingUnits.every(unit => Math.max(Math.abs(unit.tile.rx - tile.rx), Math.abs(unit.tile.ry - tile.ry)) > 24) &&
        worker.canPlaceAt(depotName, tile, { normalizedTile: true, ignoreAdjacent: true, ignoreShroud: true }) &&
        [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].every(dx =>
          [-2, -1, 0, 1, 2, 3, 4].every(dy => {
            const at = point(dx, dy);
            return at && at.z === tile.z && at.rampType === 0 &&
              map.terrain.getPassableSpeed(at, vehicleRules.speedType, false, false) > 0 &&
              map.tileOccupation.getGroundObjectsOnTile(at).length === 0;
          }));
    });
    assert.ok(origin, 'Clear stock service-depot site and approach');
    const at = (dx, dy) => map.tiles.getByMapCoords(origin.rx + dx, origin.ry + dy);
    const depot = game.createObject(ObjectType.Building, depotName);
    game.changeObjectOwner(depot, home);
    depot.setInitialBuildStatus(BuildStatus.Ready);
    game.spawnObject(depot, origin);
    const dock = depot.dockTrait.getDockTile(0);
    assert.deepEqual([dock.rx - origin.rx, dock.ry - origin.ry], [depotName === 'GADEPT' ? 1 : 2, 1]);
    const east = depot.getFoundation().width - 1;
    const parking = mode.testMode ? at(east, 2) : dock;
    const escortParking = mode.testMode ? at(east, 0) : undefined;
    if (mode.testMode) {
      for (const cell of [parking, escortParking]) {
        assert.notEqual(cell, dock, 'The fixture parks on the platform away from the service dock');
        assert.ok(map.tileOccupation.isTileOccupiedBy(cell, depot));
        assert.ok(map.terrain.getPassableSpeed(cell, vehicleRules.speedType, false, false));
      }
      assert.equal(map.terrain.getPassableSpeed(at(0, 1), vehicleRules.speedType, false, false), 0,
        'The western depot column still blocks tank movement');
    }

    function vehicle(name, owner, tile) {
      const unit = game.createUnitForPlayer(game.rules.getObject(name, ObjectType.Vehicle), owner);
      game.spawnObject(unit, tile);
      return unit;
    }
    function infantry(name, owner, tile) {
      const unit = game.createUnitForPlayer(game.rules.getObject(name, ObjectType.Infantry), owner);
      game.spawnObject(unit, tile);
      return unit;
    }

    const carrier = vehicle('BFRT', enemy, at(7, 1));
    const escort = mode.testMode ? vehicle('HTNK', enemy, at(5, 0)) : undefined;
    const carrierSelection = game.getUnitSelection().getOrCreateSelectionModel(carrier);
    const riders = [[6, 0], [7, 0], [8, 0], [8, 2], [7, 2]].map(([x, y]) => infantry('E1', enemy, at(x, y)));
    const master = vehicle('MIND', controllerOwner, at(10, 2));
    const otherVictim = vehicle('HTNK', enemy, at(10, 3));
    game.getUnitSelection().addUnitsToGroup(3, riders);
    const engineer = infantry('ENGINEER', home, mode.departure ? at(-5, 1) : at(-1, 1));
    // In the manual scenario use a stationary quarry beside the depot. A miner
    // can depart on its own before the other two sides finish their orders.
    const enemyTarget = mode.testMode ? vehicle('HTNK', enemy, at(east + 1, 2)) : vehicle('CMIN', enemy, at(3, 4));
    if (mode.testMode) {
      enemyTarget.attackTrait.setDisabled(true);
      escort.attackTrait.setDisabled(true);
      assert.equal(map.tileOccupation.isTileOccupiedBy(enemyTarget.tile, depot), false,
        'The negative tank is adjacent to the platform, outside its footprint');
    }
    // Keep the fixture combat quiet until owner change. Only the passengers
    // may fire afterward, so damage to the quarry proves the open-topped path.
    for (const unit of [carrier, master, otherVictim, ...riders]) unit.attackTrait.setDisabled(true);
    assert.equal(riders.reduce((total, rider) => total + rider.rules.size, 0), carrier.rules.passengers);
    const exit = at(5, 4);
    const state = { ai, home, enemy, controllerOwner, depot, parking, escort, escortParking, exit, carrier, riders, master, otherVictim,
      engineer, enemyTarget, boardIndex: 0, stage: 'board', stages: {}, carrierOwnership: [], hits: [], frameStates: [] };
    if (mode.checkFullMap) {
      const shroud = game.mapShroudTrait.getPlayerShroud(enemy);
      const garrison = game.world.getAllObjects().find(building => building.name === 'CAGAS01' &&
        building.garrisonTrait?.canBeOccupied() && building.owner.country?.rules.multiplayPassive &&
        Math.max(Math.abs(building.tile.rx - origin.rx), Math.abs(building.tile.ry - origin.ry)) > 20 &&
        map.tileOccupation.calculateTilesForGameObject(building.tile, building).every(tile => shroud.isShrouded(tile, building.tileElevation)));
      assert.ok(garrison, 'Stock map contains an unseen neutral civilian building');
      const infantrySpeed = game.rules.getObject('E1', ObjectType.Infantry).speedType;
      const candidates = map.tiles.getAll().filter(tile => {
        const distance = Math.hypot(tile.rx - garrison.tile.rx, tile.ry - garrison.tile.ry);
        return distance >= 9 && distance < 11 && tile.z === garrison.tile.z &&
          map.terrain.getPassableSpeed(tile, infantrySpeed, true, false) > 0 &&
          !map.getGroundObjectsOnTile(tile).length;
      });
      assert.ok(candidates.length >= 3);
      const units = candidates.slice(0, 3).map(tile => infantry('E1', enemy, tile));
      const cells = map.tileOccupation.calculateTilesForGameObject(garrison.tile, garrison);
      assert.ok(cells.every(tile => shroud.isShrouded(tile, garrison.tileElevation)));
      state.fullMap = { garrison, units, cells };
    }
    game.events.subscribe(EventType.ObjectOwnerChange, event => {
      if (event.target === carrier) {
        assert.equal(game.getUnitSelection().getOrCreateSelectionModel(carrier), carrierSelection,
          'The live carrier renderable keeps its selection model through ownership changes');
        state.carrierOwnership.push([game.currentTick, event.prevOwner.name, carrier.owner.name]);
      }
      if (riders.includes(event.target) && event.target.owner === home) event.target.attackTrait.setDisabled(false);
    });
    game.events.subscribe(EventType.InflictDamage, event => {
      if (riders.includes(event.attacker?.obj)) state.hits.push([game.currentTick, event.target.id, event.attacker.obj.owner.name, event.target.owner.name]);
    });
    return state;
  }

  function drive(game, state, issue, mode) {
    const { carrier, riders, master, otherVictim, enemy, controllerOwner, home, depot, engineer, parking, escort, escortParking, exit, enemyTarget } = state;
    const remember = label => { state.stages[label] = game.currentTick; };
    switch (state.stage) {
      case 'board': {
        const previous = riders[state.boardIndex - 1];
        if (previous && !carrier.transportTrait.units.includes(previous)) return;
        if (state.boardIndex < riders.length) {
          issue(enemy, riders[state.boardIndex++], OrderType.EnterTransport, carrier);
          return;
        }
        for (const rider of riders) assert.equal(rider.limboData?.boardedTransport, carrier);
        remember('allBoarded');
        state.stage = 'park';
        return;
      }
      case 'park':
        if (carrier.owner !== controllerOwner) return;
        assert.deepEqual(master.mindControllerTrait.getTargets().map(unit => unit.id), [otherVictim.id, carrier.id]);
        assert.ok(riders.every(rider => rider.owner === enemy && !rider.isSpawned && rider.limboData?.controlGroup === 3),
          'Mind control alone preserves rider ownership and embarkation bookkeeping');
        remember('mindControlled');
        issue(controllerOwner, carrier, OrderType.Move, parking);
        if (escort) issue(enemy, escort, OrderType.Move, escortParking);
        state.stage = 'capture';
        return;
      case 'capture':
        if (carrier.tile !== parking || !carrier.unitOrderTrait.isIdle() ||
            (escort && (escort.tile !== escortParking || !escort.unitOrderTrait.isIdle()))) return;
        remember('parked');
        assert.equal(game.map.tileOccupation.isTileOccupiedBy(carrier.tile, depot), true);
        const target = mode.departure ? carrier : depot;
        if (!baseline) {
          const order = new OrderFactory(game, game.map).create(OrderType.RepeatCapture)
            .set(engineer, game.createTarget(target, target.tile));
          assert.equal(order.isValid(), mode.enabled === true);
          if (escort) {
            for (const unit of [carrier, escort]) {
              order.set(engineer, game.createTarget(unit, unit.tile));
              assert.equal(order.getFacility(), mode.enabled ? depot : undefined);
            }
            order.set(engineer, game.createTarget(enemyTarget, enemyTarget.tile));
            assert.equal(order.isValid(), false, 'An adjacent tank outside the service footprint is ineligible');
          }
        }
        // Actual click on the vehicle resolves to the same building before encoding.
        issue(home, engineer, baseline ? OrderType.Capture : OrderType.RepeatCapture, depot);
        state.stage = mode.departure ? 'depart' : mode.enabled ? 'attack' : 'observeDisabled';
        return;
      case 'depart':
        if (!engineer.unitOrderTrait.getCurrentTask()) return;
        remember('approaching');
        issue(controllerOwner, carrier, OrderType.Move, exit);
        state.stage = 'observeDeparture';
        return;
      case 'observeDeparture':
        if (!state.stages.departed && carrier.tile !== parking) remember('departed');
        return;
      case 'attack':
        if (carrier.owner !== home) return;
        remember('captured');
        assert.equal(depot.owner, home);
        if (escort) {
          assert.equal(escort.owner, home, 'One capture transfers both parked vehicles');
          assert.equal(enemyTarget.owner, enemy, 'The adjacent vehicle stays with its previous owner');
        }
        assert.equal(engineer.isSpawned, false);
        assert.equal(carrier.mindControllableTrait.isActive(), false);
        assert.deepEqual(master.mindControllerTrait.getTargets().map(unit => unit.id), [otherVictim.id]);
        assert.equal(otherVictim.owner, controllerOwner);
        assert.ok(riders.every(rider => rider.owner === home && !rider.isSpawned &&
          rider.limboData?.boardedTransport === carrier && rider.limboData.controlGroup === undefined &&
          home.getOwnedObjectById(rider.id) === rider));
        issue(home, carrier, OrderType.Attack, enemyTarget);
        state.stage = 'unload';
        return;
      case 'unload':
        if (!state.hits.some(([, targetId, owner]) => targetId === enemyTarget.id && owner === home.name)) return;
        remember('fired');
        issue(home, carrier, OrderType.Move, exit);
        state.stage = 'driveOut';
        return;
      case 'driveOut':
        if (game.map.tileOccupation.isTileOccupiedBy(carrier.tile, depot) || !carrier.unitOrderTrait.isIdle()) return;
        remember('clearForUnload');
        issue(home, carrier, OrderType.DeploySelected);
        state.stage = 'done';
    }
  }

  // Apply the stock mind-control transition after boarding in setup, in both
  // runs. Player move, boarding, capture, attack and unload all use the real
  // action encoding, and the second run gets them only from the Replay.
  function prepareLink(game, state) {
    if (state.linked || state.carrier.transportTrait.units.length !== state.riders.length) return;
    state.linked = true;
    state.master.mindControllerTrait.control(state.otherVictim, game);
    state.master.mindControllerTrait.control(state.carrier, game);
  }

  function snapshot(game, state) {
    const objects = [state.depot, state.engineer, state.carrier, ...state.riders,
      ...(state.escort ? [state.escort, state.enemyTarget] : [])];
    return {
      tick: game.currentTick, random: game.prng.getLastRandom() ?? null,
      objects: objects.map(unit => ({
        id: unit.id, owner: unit.owner.name, spawned: unit.isSpawned, destroyed: unit.isDestroyed,
        tile: coordinates(unit.tile), transport: unit.limboData?.boardedTransport?.id ?? null,
      })),
      links: state.master.mindControllerTrait.getTargets().map(unit => unit.id),
      hits: state.hits.slice(),
      ...(state.fullMap ? {
        fullMap: {
          garrison: state.fullMap.garrison.garrisonTrait.units.map(unit => unit.id),
          owner: state.fullMap.garrison.owner.name,
          units: state.fullMap.units.map(unit => [coordinates(unit.tile), unit.isSpawned, unit.unitOrderTrait.isIdle()]),
        },
      } : {}),
    };
  }

  for (const mode of modes.filter(mode => !process.env.YURI_REPEAT_CAPTURE_MODE || mode.name === process.env.YURI_REPEAT_CAPTURE_MODE)) {
    const options = rt.createHeadlessGameOptions(['EngineerHouse'], {
      ...rt.defaultHeadlessRoomOptions, mapName, maxSlots: 4, aiPlayerCount: 2, aiDifficulty: AiDifficulty.NativeMedium,
    });
    Object.assign(options, { unitCount: 0, cratesAppear: false, shortGame: false, credits: 10000 });
    Object.assign(options.humanPlayers[0], { countryId: 4, colorId: 0, startPos: 0, teamId: NO_TEAM_ID });
    Object.assign(options.aiPlayers[1], { countryId: 0, colorId: 1, startPos: 1, teamId: NO_TEAM_ID });
    Object.assign(options.aiPlayers[2], { countryId: 9, colorId: 2, startPos: 2, teamId: NO_TEAM_ID });
    if (mode.testMode) {
      options.testMode = { normalSettlement: false, manualPlayers: options.aiPlayers.map(player => {
        if (!player) return undefined;
        const { countryId, colorId, startPos, teamId } = player;
        return { countryId, colorId, startPos, teamId };
      }) };
      options.aiPlayers = options.aiPlayers.map(() => undefined);
      const serializer = new rt.Serializer();
      const parser = new rt.Parser();
      const roomWire = serializer.serializeOptions(options, false);
      assert.equal(roomWire.includes('RA2WEB_SKIRMISH_TEST='), false);
      const testReplayWire = serializer.serializeOptions(options, false, true);
      assert.ok(testReplayWire.includes('RA2WEB_SKIRMISH_TEST='));
      assert.equal(parser.parseOptions(testReplayWire).testMode, undefined);
    }
    if (mode.enabled !== undefined) options.repeatCapture = mode.enabled;
    const empty = new Replay();
    empty.init(LOCAL_SKIRMISH_GAME_ID, timestamp, options, '0.87', 0);
    empty.finish(deadline);

    let live;
    let playback;
    let stage = 'live';
    const recording = new Replay();
    recording.init(LOCAL_SKIRMISH_GAME_ID, timestamp, options, '0.87', 0);
    try {
      Game.prototype.start = function (...args) {
        const result = originalStart.apply(this, args);
        const state = prepare(this, mode);
        if (stage === 'live') live = state;
        else playback = state;
        if (mode.enabled) assert.equal(this.gameOpts.repeatCapture, true);
        else assert.notEqual(this.gameOpts.repeatCapture, true);
        state.actions = new ActionFactory();
        new ActionFactoryReg().register(state.actions, this, undefined);
        state.recorder = new ReplayRecorder(recording, this.getPlayerNumber(state.home), options.humanPlayers, new ActionSerializer());
        if (mode.testMode && stage === 'live') {
          state.queue = new rt.LocalSkirmishActionQueue(state.home);
          state.turn = new rt.SoloPlayTurnManager(this, state.home, state.queue, undefined, state.recorder);
          state.turn.init();
        }
        return result;
      };
      Game.prototype.update = function (...args) {
        const state = stage === 'live' ? live : playback;
        if (!state || state.runningSoloTurn) return originalUpdate.apply(this, args);
        const createAction = ({ id, params }) => {
          const action = state.actions.create(id);
          action.unserialize(params);
          return action;
        };
        const enqueue = (player, payload) => {
          state.queue.setActor(player);
          state.queue.push(...payload.map(createAction));
        };
        if (state.turn && this.currentTick === 0) {
          // Multiple switches in one tick exercise the recorded sender order.
          for (const [player, unitIds] of [[state.home, [state.engineer.id]], [state.enemy, []], [state.home, []]]) {
            enqueue(player, [{ id: ActionType.SelectUnits, params: SelectUnitsAction.encodePayload({ unitIds }) }]);
          }
          if (state.fullMap) {
            const { garrison, units, cells } = state.fullMap;
            const commands = units.map(unit => [
              { id: ActionType.SelectUnits, params: SelectUnitsAction.encodePayload({ unitIds: [unit.id] }) },
              { id: ActionType.OrderUnits, params: OrderUnitsAction.encodePayload({
                orderType: OrderType.Occupy, target: { tile: garrison.tile, objectId: garrison.id },
              }) },
            ]);
            enqueue(state.enemy, commands[0]);
            enqueue(state.home, [{ id: ActionType.SetTestFullMap, params: Uint8Array.of(1) }]);
            this.previewSkirmishTestFullMap(true);
            assert.ok(cells.every(tile => !this.mapShroudTrait.getCommandShroud(state.enemy).isShrouded(tile, garrison.tileElevation)));
            assert.ok(cells.every(tile => this.mapShroudTrait.getPlayerShroud(state.enemy).isShrouded(tile, garrison.tileElevation)));
            assert.equal(this.setSkirmishTestFullMap(garrison.owner, true), false, 'A non-manual neutral House has no authority');
            enqueue(state.enemy, commands[1]);
            enqueue(state.home, [{ id: ActionType.SetTestFullMap, params: Uint8Array.of(0) }]);
            this.previewSkirmishTestFullMap(false);
            enqueue(state.enemy, commands[2]);
          }
        }
        if (stage === 'live' && (!state.turn || this.currentTick >= 2)) {
          drive(this, state, (player, source, orderType, target) => {
            const targetTile = target?.tile ?? target;
            const payload = [
              { id: ActionType.SelectUnits, params: SelectUnitsAction.encodePayload({ unitIds: [source.id] }) },
              { id: ActionType.OrderUnits, params: OrderUnitsAction.encodePayload({
                orderType, target: targetTile && { tile: targetTile, objectId: target?.tile ? target.id : undefined },
              }) },
            ];
            if (state.turn) {
              enqueue(player, payload);
              return;
            }
            state.recorder.recordActions(this.currentTick, new Map([[this.getPlayerNumber(player), payload]]));
            for (const command of payload) {
              const action = createAction(command);
              action.player = player;
              action.process();
            }
          }, mode);
        }
        let result;
        if (state.turn) {
          state.runningSoloTurn = true;
          try {
            if (this.currentTick === 0) {
              state.turn.setTestPaused(true);
              assert.equal(state.turn.doGameTurn(0), false);
              assert.equal(this.currentTick, 0);
              assert.equal(state.turn.stepTestTick(), true);
              assert.equal(state.turn.stepTestTick(), false, 'Only one tick may be pending');
              state.turn.doGameTurn(0);
              assert.equal(this.currentTick, 1);
              assert.equal(state.turn.doGameTurn(0), false);
              state.turn.setTestPaused(false);
            } else state.turn.doGameTurn(0);
          } finally {
            state.runningSoloTurn = false;
          }
        } else result = originalUpdate.apply(this, args);
        if (this.currentTick === 1 && state.ai) {
          for (const player of [state.enemy, state.controllerOwner]) {
            const house = state.ai.houses.get(player);
            if (house) house.plan = [];
          }
        }
        prepareLink(this, state);
        state.latest = snapshot(this, state);
        state.frameStates.push(state.latest);
        return result;
      };
      const first = await rt.traceReplayGameHashes(runtime, empty.serialize(), deadline, logger);
      assert.ok(live.stages.parked, JSON.stringify({ mode: mode.name, stages: live.stages, final: live.latest }));
      if (live.fullMap) {
        const { garrison, units } = live.fullMap;
        assert.deepEqual(garrison.garrisonTrait.units.map(unit => unit.id), [units[1].id],
          'Only the command between the two full-map transitions enters');
        assert.equal(garrison.owner, live.enemy);
        assert.ok(units[0].isSpawned && units[2].isSpawned);
      }
      assert.equal(live.depot.owner, live.home);
      if (mode.enabled && !mode.departure) {
        assert.ok(live.stages.fired, JSON.stringify({ mode: mode.name, stages: live.stages, final: live.latest }));
        assert.equal(live.carrier.owner, live.home);
        assert.equal(live.carrier.transportTrait.units.length, 0, JSON.stringify({ stages: live.stages, final: live.latest }));
        assert.ok(live.riders.every(rider => rider.isSpawned && rider.owner === live.home && !rider.limboData));
        assert.deepEqual(live.carrierOwnership.map(([, before, after]) => [before, after]),
          [[live.enemy.name, live.controllerOwner.name], [live.controllerOwner.name, live.home.name]]);
        const firstCapturedTick = live.stages.captured - 1;
        const capturedHits = mode.testMode
          ? live.hits.filter(([tick, target]) => tick >= firstCapturedTick && target === live.enemyTarget.id)
          : live.hits;
        assert.ok(capturedHits.length > 0 && capturedHits.every(([, , owner, targetOwner]) =>
          owner === live.home.name && targetOwner !== live.home.name));
      } else {
        assert.equal(live.carrier.owner, live.controllerOwner);
        if (live.escort) assert.equal(live.escort.owner, live.enemy);
        assert.equal(live.engineer.isSpawned, true);
        assert.equal(live.carrier.transportTrait.units.length, live.riders.length);
        if (mode.departure) assert.ok(live.stages.departed > live.stages.approaching,
          JSON.stringify({ stages: live.stages, stage: live.stage, final: live.latest }));
      }
      recording.finish(deadline);
      const data = recording.serialize();
      if (output) await writeFile(path.join(output, `${mode.name}.rpl`), data);
      const reloaded = new Replay();
      reloaded.unserialize(data, { name: mode.name, timestamp });
      assert.equal(reloaded.gameOpts.repeatCapture === true, mode.enabled === true);
      if (mode.testMode) {
        const entriesBySlot = mode => mode.manualPlayers.flatMap((slot, index) => slot ? [[index, slot]] : []);
        assert.equal(reloaded.gameOpts.testMode.normalSettlement, options.testMode.normalSettlement);
        assert.deepEqual(entriesBySlot(reloaded.gameOpts.testMode), entriesBySlot(options.testMode));
        const sendersInFirstTick = reloaded.getEvents().filter(event => event.tickNo === 0)
          .flatMap(event => event.payload.flatMap(([playerId, actions]) => actions.map(() => playerId)));
        assert.deepEqual(sendersInFirstTick, live.fullMap ? [0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1] : [0, 1, 0]);
      }
      const playerOrders = reloaded.getEvents().flatMap(event => event.payload).flatMap(([, actions]) =>
        actions.filter(action => action.id === ActionType.OrderUnits).map(action => OrderUnitsAction.decodePayload(action.params).orderType));
      assert.ok(playerOrders.includes(baseline ? OrderType.Capture : OrderType.RepeatCapture));

      stage = 'playback';
      const second = await rt.traceReplayGameHashes(runtime, data, deadline, logger);
      assert.deepEqual(second.hashes, first.hashes, 'Replay produces the same hash each tick');
      assert.deepEqual(playback.frameStates, live.frameStates, 'Replay preserves cargo, ownership, damage and random draws');
      reports.push({ mode: mode.name, stages: live.stages, hashes: first.hashes.length,
        ...(live.escort ? {
          depot: live.depot.name, parking: [coordinates(live.parking), coordinates(live.escortParking)],
          vehicleOwners: [live.carrier.owner.name, live.escort.owner.name, live.enemyTarget.owner.name],
        } : {}),
        carrierOwnership: live.carrierOwnership, hits: live.hits, final: live.latest });
      console.log(`PASS ${mode.name}: ${JSON.stringify(live.stages)}, ${first.hashes.length} matching replay ticks`);
    } finally {
      live?.turn?.dispose();
      Game.prototype.start = originalStart;
      Game.prototype.update = originalUpdate;
    }
  }
  if (output) await writeFile(path.join(output, 'repeat-capture.json'), JSON.stringify(reports, null, 2));
}

async function checkCampaign(rt, runtime) {
  const { Game, ActionFactory, ActionFactoryReg, ActionType, SelectUnitsAction, OrderUnitsAction,
    OrderFactory, OrderType, ObjectType, BuildStatus, LOCAL_SKIRMISH_GAME_ID } = rt;
  const options = rt.createHeadlessGameOptions(['Human'], {
    ...rt.defaultHeadlessRoomOptions, mapName: campaignMapName, maxSlots: 4, aiPlayerCount: 0,
  });
  Object.assign(options, { unitCount: 0, cratesAppear: false, shortGame: false, repeatCapture: true,
    campaignId: 'campaign-yuri-soviet-07', campaignDifficulty: 'easy' });
  Object.assign(options.humanPlayers[0], { countryId: 4, colorId: 0, startPos: 0 });
  const start = Game.prototype.start;
  let tested;
  Game.prototype.start = function (...args) {
    const result = start.apply(this, args);
    const { map, localPlayer } = this;
    const enemy = this.getCombatants().find(player => player !== localPlayer &&
      !this.alliances.areAllied(player, localPlayer));
    assert.ok(enemy, 'Stock mission has an opposing combatant');
    const worker = this.getConstructionWorker(localPlayer);
    const tankRules = this.rules.getObject('HTNK', ObjectType.Vehicle);
    const site = map.tiles.getAll().find(tile => worker.canPlaceAt('NADEPT', tile, {
      normalizedTile: true, ignoreAdjacent: true, ignoreShroud: true,
    }) && map.tiles.getByMapCoords(tile.rx - 1, tile.ry + 1) &&
      map.terrain.getPassableSpeed(map.tiles.getByMapCoords(tile.rx - 1, tile.ry + 1), tankRules.speedType, false, false));
    assert.ok(site);
    const depot = this.createObject(ObjectType.Building, 'NADEPT');
    this.changeObjectOwner(depot, localPlayer);
    depot.setInitialBuildStatus(BuildStatus.Ready);
    this.spawnObject(depot, site);
    const target = depot.dockTrait.getDockTile(0);
    assert.ok(map.isWithinBounds(target) && map.tileOccupation.isTileOccupiedBy(target, depot));
    const enemyUnit = this.createUnitForPlayer(tankRules, enemy);
    this.spawnObject(enemyUnit, target);
    enemyUnit.attackTrait.setDisabled(true);
    const engineer = this.createUnitForPlayer(this.rules.getObject('SENGINEER', ObjectType.Infantry), localPlayer);
    this.spawnObject(engineer, map.tiles.getByMapCoords(site.rx - 1, site.ry + 1));

    const repeatOrder = new OrderFactory(this, map).create(OrderType.RepeatCapture)
      .set(engineer, this.createTarget(depot, depot.tile));
    assert.equal(repeatOrder.isValid(), false, 'Actual campaign rejects repeat capture with a genuine parked enemy tank');
    const actions = new ActionFactory();
    new ActionFactoryReg().register(actions, this, undefined);
    for (const command of [
      { id: ActionType.SelectUnits, payload: SelectUnitsAction.encodePayload({ unitIds: [engineer.id] }) },
      { id: ActionType.OrderUnits, payload: OrderUnitsAction.encodePayload({
        orderType: OrderType.RepeatCapture, target: { tile: depot.tile, objectId: depot.id },
      }) },
    ]) {
      const action = actions.create(command.id);
      action.player = localPlayer;
      action.unserialize(command.payload);
      action.process();
    }
    tested = { engineer, enemyUnit, enemy, depot, localPlayer };
    return result;
  };
  try {
    const result = await rt.diagnoseBot3ReplayHeader(runtime, LOCAL_SKIRMISH_GAME_ID, 1720000000000,
      options, 5, new rt.HeadlessLogger('repeat-capture-campaign', 'error'));
    assert.equal(result.startError, null);
    assert.ok(tested);
    assert.equal(tested.enemyUnit.owner, tested.enemy);
    assert.equal(tested.depot.owner, tested.localPlayer);
    assert.equal(tested.engineer.isSpawned, true);
    console.log('PASS campaign: official Soviet 07 rejects repeat capture even with an enabled option and an enemy tank on an owned service depot');
  } finally {
    Game.prototype.start = start;
  }
}
