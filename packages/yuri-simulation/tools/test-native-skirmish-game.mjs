import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import * as THREE from 'three';

import { copyRuntimeFixtures, requireFixtureDirectory } from './stock-fixtures.mjs';

const root = path.resolve(import.meta.dirname, '..');
const resourceRoot = requireFixtureDirectory('YURI_SCENARIO_RES');
const mapsRoot = process.env.YURI_SKIRMISH_MAP_ROOT ?? path.join(resourceRoot, 'map');
const mapName = process.env.YURI_SKIRMISH_MAP ?? 'xmp03t4.map';
assert.ok((await stat(path.join(mapsRoot, mapName))).isFile());

const work = await mkdtemp(path.join(tmpdir(), 'native-skirmish-'));
const server = createServer(async (request, response) => {
  const [, scope, name] = new URL(request.url, 'http://localhost').pathname.split('/');
  if (!name || name !== path.basename(name) || scope !== 'map' && scope !== 'v2') {
    response.writeHead(404).end();
    return;
  }
  const file = path.join(scope === 'map' ? mapsRoot : path.join(resourceRoot, 'v2'), name);
  const info = await stat(file).catch(() => undefined);
  if (!info?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'Content-Length': info.size });
  createReadStream(file).pipe(response);
});

try {
  await copyRuntimeFixtures(work);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const siteUrl = `http://127.0.0.1:${server.address().port}/`;
  const bundle = path.join(work, 'game.mjs');
  await build({
    tsconfig: path.join(root, 'tsconfig.json'),
    stdin: { contents: `
      export { Game } from './src/game/Game';
      export { NativeSkirmishHouseAi } from './src/game/ai/NativeSkirmishHouseAi';
      export { encodeAiDifficulty, decodeAiDifficulty } from './src/network/gameopt/AiSlotCodec';
      export { AiDifficulty, isSupportedAiDifficulty } from './src/game/gameopts/GameOpts';
      export { NO_TEAM_ID } from './src/game/gameopts/constants';
      export { EventType } from './src/game/event/EventType';
      export { ObjectType } from './src/engine/type/ObjectType';
      export { getScenarioAiTeamZoneGraph } from './src/data/map/team/ScenarioAiTeamZone';
      export { BuildStatus } from './src/game/gameobject/BuildStatus';
      export { GuardAreaOrder } from './src/game/order/GuardAreaOrder';
      export { ScenarioScriptActionType } from './src/data/map/team/ScenarioScriptActionType';
      export { QueueType } from './src/game/player/production/ProductionQueue';
      export { SuperWeaponStatus } from './src/game/SuperWeapon';
      export { SuperWeaponType } from './src/game/type/SuperWeaponType';
      export { SuperWeaponsTrait } from './src/game/trait/SuperWeaponsTrait';
      export { DeployIntoTask } from './src/game/gameobject/task/morph/DeployIntoTask';
      export { CaptureBuildingTask } from './src/game/gameobject/task/CaptureBuildingTask';
      export { InfiltrateBuildingTask } from './src/game/gameobject/task/InfiltrateBuildingTask';
      export { EnterTransportTask } from './src/game/gameobject/task/EnterTransportTask';
      export { diagnoseBot3ReplayHeader } from './src/headless/HeadlessEngineGameRunner';
      export { createHeadlessGameOptions, defaultHeadlessRoomOptions } from './src/headless/DefaultGameOptions';
      export { installHeadlessNodeRuntime } from './src/headless/NodeRuntime';
      export { HeadlessLogger } from './src/headless/HeadlessLogger';
    `, resolveDir: root, loader: 'ts' },
    outfile: bundle, bundle: true, platform: 'node', format: 'esm', target: 'es2022',
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
    define: { __RA2WEB_HEADLESS_BUILD_ID__: '"native-skirmish-test"' },
    alias: { '@ra2web/game-api': path.join(root, 'src/game/api/index.ts') },
  });
  globalThis.THREE = THREE;
  const gameModule = await import(pathToFileURL(bundle).href);
  gameModule.installHeadlessNodeRuntime();
  const { AiDifficulty, EventType, Game, NO_TEAM_ID, ObjectType } = gameModule;
  const runtime = {
    siteUrl, resourceRoot: work, gameResBaseUrl: siteUrl + 'v2/', mapsBaseUrl: siteUrl + 'map/',
    region: {}, wolConfig: {}, engineVersion: '0.87', gameRunner: 'engine',
  };
  const room = { ...gameModule.defaultHeadlessRoomOptions, mapName, maxSlots: 4, aiPlayerCount: 3 };
  const options = gameModule.createHeadlessGameOptions(['Human'], room);
  Object.assign(options, { unitCount: 0, cratesAppear: false, shortGame: false, superWeapons: true });
  Object.assign(options.humanPlayers[0], { startPos: 0, colorId: 0 });

  const allNative = [AiDifficulty.NativeEasy, AiDifficulty.NativeMedium, AiDifficulty.NativeBrutal];
  const mixed = [AiDifficulty.NativeEasy, AiDifficulty.NativeMedium, AiDifficulty.GameApiTrainingDummy];
  const run = async (difficulties, verifyRetreat = false, ticks = 30000, countryIds = [9, 5, 0]) => {
    const trace = { hashes: [], players: [], selection: [], production: [], scriptSteps: 0, damageEvents: 0, humanYard: false };
    let retreatTeam;
    let casualties;
    let createMembers;
    const start = Game.prototype.start;
    const update = Game.prototype.update;
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      trace.players = this.getCombatants().slice(1).map(player => ({
        player, house: player.scenarioHouseId, family: player.aiFamily, difficulty: player.aiTriggerDifficulty,
        bot: this.botManager.bots.has(player), buildings: new Set(), units: new Set(),
      }));
      const houseIds = difficulties.map((_, index) => 4476 + index);
      assert.deepEqual(trace.players.map(player => player.house), houseIds);
      assert.ok([...this.map.getScenarioAiTriggers()].length >= 165, 'Original AIMD catalog must reach the skirmish map');
      const human = this.getCombatants()[0];
      const baseUnit = human.getOwnedObjects().find(unit => unit.rules.deploysInto);
      assert.ok(baseUnit, 'The human has a normal starting MCV');
      baseUnit.unitOrderTrait.addTask(new gameModule.DeployIntoTask(this));
      this.events.subscribe(event => {
        const attacker = event.attacker?.player;
        const target = event.target?.owner;
        if (event.type === EventType.InflictDamage && event.damageHitPoints > 0 && attacker?.aiTriggerDifficulty &&
          target && !target.isNeutral && attacker !== target && !this.alliances.areAllied(attacker, target)) {
          trace.damageEvents++;
        }
      });
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = update.apply(this, args);
      if (verifyRetreat && this.currentTick <= 8) {
        const teamRuntime = this.scenarioTeamRuntime;
        const owner = this.getCombatants()[3];
        const tick = this.currentTick;
        if (tick === 1) {
          const definition = this.map.getScenarioTeam('08DA30EC-G');
          assert.ok(definition?.reinforce, 'The stock Allied base defense can refill');
          const origin = owner.getOwnedObjects().find(unit => unit.tile)?.tile;
          assert.ok(origin);
          const placements = [];
          for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
            const tile = this.map.tiles.getByMapCoords(origin.rx + dx, origin.ry + dy);
            if (tile && this.map.isWithinBounds(tile) && !this.map.getGroundObjectsOnTile(tile).length &&
                this.map.terrain.getPassableSpeed(tile, this.rules.getObject('E1', ObjectType.Infantry).speedType, true, false)) {
              placements.push(tile);
            }
          }
          assert.ok(placements.length >= 10);
          createMembers = names => names.map(name => {
            const unit = this.createUnitForPlayer(this.rules.getObject(name, ObjectType.Infantry), owner);
            this.spawnObject(unit, placements.shift());
            return unit;
          });
          const units = createMembers(this.map.getScenarioTaskForce(definition.taskForceId).entries
            .flatMap(entry => Array(entry.count).fill(entry.objectName)));
          assert.equal(units.length, 6);
          assert.ok(teamRuntime.createTeamForOwner(definition, owner, units, undefined, true));
          retreatTeam = [...teamRuntime.instances.values()].find(team => team.definition === definition && team.owner === owner);
          assert.ok(retreatTeam);
          casualties = units.slice(0, 4);
        }
        if (tick === 3) {
          for (const casualty of casualties.slice(0, 3)) this.destroyObject(casualty, undefined, true);
        }
        if (tick === 4) {
          assert.equal(retreatTeam.units.size, 3);
          assert.equal(retreatTeam.nativeRetreat, undefined, 'Above one-third strength keeps its script');
          this.destroyObject(casualties[3], undefined, true);
        }
        if (tick === 5) {
          assert.equal(retreatTeam.units.size, 2);
          assert.ok(retreatTeam.nativeRetreat?.destination, 'Two survivors keep a retreat destination');
          const refill = teamRuntime.recruitmentRequests.find(request => request.instanceId === retreatTeam.id);
          assert.equal([...refill.remainingByName.values()].reduce((sum, value) => sum + value, 0), 4);
          createMembers(casualties.map(unit => unit.name));
        }
        if (tick === 7) {
          assert.equal(retreatTeam.units.size, 6);
          assert.equal(retreatTeam.nativeRetreat, undefined, 'The same team restarts its script after refilling');
          assert.equal(retreatTeam.scriptUnits.size, 6);
          trace.retreatVerified = true;
        }
      }
      if (this.currentTick % 200 === 0) {
        trace.hashes.push([this.currentTick, this.getHash()]);
        for (const entry of trace.players) {
          for (const building of entry.player.buildings) entry.buildings.add(building.name);
          for (const unit of entry.player.getOwnedObjects()) {
            if (unit.isUnit() && !unit.rules.deploysInto) entry.units.add(unit.name);
          }
        }
        trace.humanYard ||= [...this.getPlayerByName('Human').buildings].some(building => building.rules.constructionYard);
        const teamRuntime = this.scenarioTeamRuntime;
        if (teamRuntime) {
          if (this.currentTick === 200) {
            trace.firstEnemies = trace.players.map(entry => teamRuntime.getNativeAiEnemy(entry.player)?.name);
          }
          const debug = teamRuntime.getDebugState();
          trace.selection = debug.aiTriggerSelections.slice();
          trace.production = debug.productionHistory.slice();
          trace.scriptSteps += debug.scriptProgress.length;
        }
      }
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      for (const [index, difficulty] of difficulties.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: countryIds[index], colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(
        runtime, 'original-skirmish', 1720000000000, gameOptions, verifyRetreat ? 8 : ticks,
        new gameModule.HeadlessLogger('native-skirmish-test', 'error'),
      );
      assert.equal(result.startError, null);
      return trace;
    } finally {
      Game.prototype.start = start;
      Game.prototype.update = update;
    }
  };

  const createStockSpawner = (game) => {
    const origin = owner => owner.getOwnedObjects().find(unit => unit.tile).tile;
    const near = (point, minRadius, predicate) => {
      for (let radius = minRadius; radius <= minRadius + 14; radius++) {
        for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
          const tile = game.map.tiles.getByMapCoords(point.rx + dx, point.ry + dy);
          if (tile && game.map.isWithinBounds(tile) && predicate(tile)) return tile;
        }
      }
    };
    const clearLand = (tile, rules, isInfantry) =>
      game.map.isWithinBounds(tile) && !game.map.getGroundObjectsOnTile(tile).length &&
      game.map.terrain.getPassableSpeed(tile, rules.speedType, isInfantry, false) > 0;
    const spawnBuilding = (owner, name, point = origin(owner), minRadius = 4) => {
      const obj = game.createObject(ObjectType.Building, name);
      game.changeObjectOwner(obj, owner);
      obj.setInitialBuildStatus(gameModule.BuildStatus.Ready);
      const rules = game.rules.getObject('MTNK', ObjectType.Vehicle);
      const tile = near(point, minRadius, cell => game.map.tileOccupation.calculateTilesForGameObject(cell, obj)
        .every(footprintCell => clearLand(footprintCell, rules, false)));
      assert.ok(tile, `stock placement for ${name}`);
      game.spawnObject(obj, tile);
      return obj;
    };
    const spawnUnit = (owner, name, point = origin(owner), minRadius = 4) => {
      const type = game.rules.hasObject(name, ObjectType.Infantry) ? ObjectType.Infantry : ObjectType.Vehicle;
      const rules = game.rules.getObject(name, type);
      const unit = game.createUnitForPlayer(rules, owner);
      const tile = near(point, minRadius, cell => clearLand(cell, rules, unit.isInfantry()));
      assert.ok(tile, `stock placement for ${name}`);
      game.spawnObject(unit, tile);
      return unit;
    };
    return { origin, spawnBuilding, spawnUnit };
  };

  const verifyStockScriptActions = async () => {
    const { ScenarioScriptActionType: Script, SuperWeaponStatus, SuperWeaponType: SW } = gameModule;
    const triggerIds = new Set(['0C87B45C-G', '0CA1F84C-G', '0CE23AAC-G']);
    const start = Game.prototype.start;
    const update = Game.prototype.update;
    const trace = { launches: [], ivanGateTicks: 0, conditionNegatives: false };
    let chronoSphere;
    let flakTrack;
    let soviet;
    let ally;
    let timeAnchor;
    let allGrizzlies;
    let fillFlakTrack;
    const teamsFor = (game, owner, name) => [...game.scenarioTeamRuntime.instances.values()].find((team) =>
      team.owner === owner && team.definition.id === name);
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const ai = this.scenarioTeamRuntime;
      const [human, yuri, rival, allyAi] = this.getCombatants();
      soviet = rival;
      ally = allyAi;
      const triggers = [...this.map.getScenarioAiTriggers()].filter(({ id }) => triggerIds.has(id));
      assert.equal(triggers.length, triggerIds.size, 'The original trigger rows are loaded by GameMap');
      this.map.getScenarioAiTriggers = () => triggers.values();
      this.rules.ini.getSection('General').set('UseMinDefenseRule', 'no');
      ai.setAiTriggers(yuri.scenarioHouseName, false);
      const { spawnBuilding, spawnUnit } = createStockSpawner(this);
      this.events.subscribe(event => {
        if (event.type === EventType.SuperWeaponActivate && event.owner === ally &&
          (event.target === SW.ChronoSphere || event.target === SW.ChronoWarp)) {
          trace.launches.push({ type: event.target, tile: event.atTile, tick: this.currentTick });
        }
      });
      // Supplying the units and structures isolates ScriptType behavior from
      // build-order randomness while using the untouched stock AI definitions.
      for (const name of ['NAWEAP', 'NAHAND', 'NAPOWR']) spawnBuilding(soviet, name);
      flakTrack = spawnUnit(soviet, 'HTK');
      for (let index = 0; index < 3; index++) spawnUnit(soviet, 'IVAN');
      fillFlakTrack = () => {
        for (let index = 0; index < 2; index++) {
          const ivan = spawnUnit(soviet, 'IVAN');
          ivan.unitOrderTrait.addTask(new gameModule.EnterTransportTask(this, flakTrack));
        }
      };
      for (const name of ['GAPOWR', 'GAPOWR', 'GAPOWR', 'GAWEAP', 'GACSPH']) spawnBuilding(ally, name);
      allGrizzlies = Array.from({ length: 3 }, () => spawnUnit(ally, 'MTNK'));
      const chronoName = [...this.rules.superWeaponRules].find(([, rules]) => rules.type === SW.ChronoSphere)[0];
      chronoSphere = ally.superWeaponsTrait.get(chronoName);
      assert.ok(chronoSphere);
      timeAnchor = spawnBuilding(human, 'GAPOWR');
      trace.enableCondition = () => {
        spawnBuilding(human, 'GACNST');
        chronoSphere.chargeTicks = 0;
        chronoSphere.status = SuperWeaponStatus.Ready;
      };
      ai.nextAiTriggerTickByHouse.set(soviet, 201);
      ai.nextAiTriggerTickByHouse.set(ally, 201);
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = update.apply(this, args);
      const ai = this.scenarioTeamRuntime;
      if (this.currentTick === 205) {
        assert.equal(ai.aiTriggerSelections.length, 0, 'Missing GACNST and a cold Chronosphere fail the retail trigger conditions');
        trace.conditionNegatives = true;
        trace.enableCondition();
        ai.nextAiTriggerTickByHouse.set(soviet, 206);
        ai.nextAiTriggerTickByHouse.set(ally, 206);
      }
      const ivanTeam = teamsFor(this, soviet, '0A42EBFC-G');
      if (ivanTeam && flakTrack.transportTrait.units.length === 3 &&
        ai.scriptProgress.get(flakTrack.id)?.actionType === Script.WaitUntilFullyLoaded) {
        trace.ivanGateTicks++;
      }
      if (trace.ivanGateTicks > 100 && trace.arrived && fillFlakTrack) {
        fillFlakTrack();
        fillFlakTrack = undefined;
      }
      if (flakTrack.transportTrait.units.length === 5) {
        trace.ivanGateOpened ||= ai.scriptProgress.get(flakTrack.id)?.actionType === Script.MoveToEnemyBuilding;
      }
      if (trace.launches.length === 2) {
        trace.arrived ||= allGrizzlies.some(({ tile }) =>
          Math.max(Math.abs(tile.rx - timeAnchor.tile.rx), Math.abs(tile.ry - timeAnchor.tile.ry)) < 5);
      }
      trace.selections = ai.aiTriggerSelections;
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      gameOptions.humanPlayers[0].countryId = 0;
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty: index === 2 ? AiDifficulty.NativeMedium : difficulty,
          countryId: [9, 5, 0][index], colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(
        runtime, 'stock-script-actions', 1720000000000, gameOptions, 4500,
        new gameModule.HeadlessLogger('stock-script-actions', 'error'),
      );
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
      Game.prototype.update = update;
    }
    assert.ok(trace.conditionNegatives);
    assert.ok(trace.selections.some(({ triggerId, source }) => triggerId === '0C87B45C-G' && source === 'automatic'),
      'The native scheduler selects the stock Soviet Ivan trigger');
    assert.ok(trace.selections.some(({ triggerId, source }) => triggerId === '0CE23AAC-G' && source === 'automatic'),
      'The native scheduler selects the stock Allied C-Sphere Medium trigger');
    assert.ok(trace.ivanGateTicks > 100, 'The stock transport boards 3 Ivans and then remains on its 5-seat gate');
    assert.ok(trace.ivanGateOpened, 'Physical boarding of the final two passengers releases the stock gate into action 47');
    assert.deepEqual(trace.launches.map(({ type }) => type), [SW.ChronoSphere, SW.ChronoWarp]);
    assert.ok(trace.arrived, 'The stock Chronosphere team actually arrives at the target region');
    console.log(`Stock AIMD Ivan barrier ${trace.ivanGateTicks} ticks, paired Chronosphere launch, relocation and trigger negatives passed`);
  };

  const verifyStockScriptEffects = async () => {
    const { ScenarioScriptActionType: Script, SuperWeaponStatus, SuperWeaponType: SW } = gameModule;
    const ironTriggerId = '0D2769BC-G';
    const bunkerTeamId = '0610813C-G';
    const trace = { ironLaunches: 0, quarryDamage: 0, shielded: new Set(), neutralOccupants: 0 };
    const start = Game.prototype.start;
    const update = Game.prototype.update;
    let soviet;
    let curtain;
    let rhinos;
    let factory;
    let bunker;
    let neutralBuilding;
    let infantry;
    let spawner;
    let hasCutPower = false;
    let hasRestoredPower = false;
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const ai = this.scenarioTeamRuntime;
      const [human, medium, easy, hard] = this.getCombatants();
      soviet = easy;
      const nativeTriggers = [...this.map.getScenarioAiTriggers()];
      const ironTrigger = nativeTriggers.find(({ id }) => id === ironTriggerId);
      assert.ok(ironTrigger?.difficulties.easy);
      assert.equal(ironTrigger.primaryTeamId, '0D27E06C-G');
      const bunkerTriggers = nativeTriggers.filter(({ primaryTeamId }) => primaryTeamId === bunkerTeamId);
      assert.equal(bunkerTriggers.length, 2);
      assert.ok(bunkerTriggers.every(({ difficulties }) => !Object.values(difficulties).some(Boolean)));
      this.map.getScenarioAiTriggers = () => [ironTrigger];
      this.rules.ini.getSection('General').set('UseMinDefenseRule', 'no');
      ai.setAiTriggers(medium.scenarioHouseName, false);
      ai.setAiTriggers(hard.scenarioHouseName, false);
      spawner = createStockSpawner(this);
      for (const name of ['NAPOWR', 'NAPOWR', 'NAWEAP', 'NAIRON']) spawner.spawnBuilding(easy, name);
      rhinos = Array.from({ length: 2 }, () => spawner.spawnUnit(easy, 'HTNK'));
      const ironName = [...this.rules.superWeaponRules].find(([, rules]) => rules.type === SW.IronCurtain)[0];
      curtain = easy.superWeaponsTrait.get(ironName);
      assert.ok(curtain);
      assert.ok(easy.powerTrait.hasFullPower());
      curtain.chargeTicks = 0;
      curtain.status = SuperWeaponStatus.Ready;
      ai.nextAiTriggerTickByHouse.set(easy, 201);
      spawner.spawnBuilding(human, 'GACNST');
      factory = spawner.spawnBuilding(human, 'GAWEAP');
      const center = spawner.origin(medium);
      const neutral = this.getCivilianPlayer();
      neutralBuilding = spawner.spawnBuilding(neutral, 'CAHSE02', center, 3);
      bunker = spawner.spawnBuilding(medium, 'NABNKR', center, 10);
      const bunkerTeam = this.map.getScenarioTeam(bunkerTeamId);
      const bunkerScript = this.map.getScenarioScript(bunkerTeam.scriptId);
      const taskForce = this.map.getScenarioTaskForce(bunkerTeam.taskForceId);
      assert.deepEqual(bunkerScript.actions.map(({ type }) => type), [Script.EnterBattleBunker, Script.Success]);
      assert.deepEqual(taskForce.entries, [{ count: 5, objectName: 'E2' }]);
      infantry = Array.from({ length: 5 }, () => spawner.spawnUnit(medium, 'E2', neutralBuilding.tile, 1));
      const distance = (left, right) => Math.hypot(left.rx - right.rx, left.ry - right.ry);
      assert.ok(infantry.every(unit => distance(unit.tile, neutralBuilding.tile) < distance(unit.tile, bunker.tile)),
        'A free neutral building is nearer to every stock conscript');
      assert.ok(neutralBuilding.garrisonTrait.canBeOccupied());
      assert.ok(bunker.garrisonTrait.canBeOccupied());
      assert.ok(ai.createTeamForOwner(bunkerTeam, medium, infantry, undefined, true));
      this.events.subscribe(event => {
        if (event.type === EventType.SuperWeaponActivate && event.owner === easy && event.target === SW.IronCurtain) {
          trace.ironLaunches++;
          assert.ok(hasRestoredPower, 'The action must not launch until the House can supply full power');
        }
        if (event.type === EventType.InflictDamage && event.damageHitPoints > 0 && event.target === factory &&
          rhinos.includes(event.attacker?.obj) && ai.scriptProgress.get(event.attacker.obj.id)?.actionType === Script.Attack) {
          trace.quarryDamage += event.damageHitPoints;
        }
      });
      return result;
    };
    Game.prototype.update = function (...args) {
      const ai = this.scenarioTeamRuntime;
      if (!hasRestoredPower && (hasCutPower || ai.aiTriggerSelections.some(({ triggerId }) => triggerId === ironTriggerId))) {
        for (const building of [...soviet.buildings]) {
          if (building.rules.power > 0) this.destroyObject(building, undefined, true);
        }
        hasCutPower = true;
      }
      const result = update.apply(this, args);
      if (!hasRestoredPower && ai.ironCurtainAttempts.some(({ result }) => result === 'waiting')) {
        assert.equal(soviet.powerTrait.hasFullPower(), false);
        assert.equal(trace.ironLaunches, 0);
        assert.ok(rhinos.every(unit => !unit.invulnerableTrait.isActive()), 'Power refusal means there is no shield');
        trace.powerRefused = true;
        for (let index = 0; index < 4; index++) spawner.spawnBuilding(soviet, 'NAPOWR');
        assert.ok(soviet.powerTrait.hasFullPower());
        hasRestoredPower = true;
      }
      for (const unit of rhinos) {
        if (unit.invulnerableTrait.isActive()) trace.shielded.add(unit.id);
      }
      trace.occupants = bunker.garrisonTrait.units.filter(unit => infantry.includes(unit)).length;
      trace.neutralOccupants = Math.max(trace.neutralOccupants,
        neutralBuilding.garrisonTrait.units.filter(unit => infantry.includes(unit)).length);
      trace.automatic = ai.aiTriggerSelections.some(({ triggerId, source }) =>
        triggerId === ironTriggerId && source === 'automatic');
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      gameOptions.humanPlayers[0].countryId = 0;
      const difficulties = [AiDifficulty.NativeMedium, AiDifficulty.NativeEasy, AiDifficulty.NativeBrutal];
      for (const [index, difficulty] of difficulties.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: [6, 5, 0][index],
          colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(
        runtime, 'stock-script-effects', 1720000000000, gameOptions, 5000,
        new gameModule.HeadlessLogger('stock-script-effects', 'error'),
      );
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
      Game.prototype.update = update;
    }
    assert.ok(trace.automatic, 'The stock Iron Curtain trigger starts through the normal House scheduler');
    assert.ok(trace.powerRefused, 'Action 55 waits after losing power');
    assert.equal(trace.ironLaunches, 1, 'Power restoration fires the stock Iron Curtain action exactly once');
    assert.ok(trace.shielded.size, 'Action 55 applies the physical invulnerability effect to its squad');
    assert.ok(trace.quarryDamage > 0, 'The follow-up action 0 damages the target factory through the attack pipeline');
    assert.equal(trace.occupants, 5, 'All five stock Conscripts physically garrison the owned Battle Bunker');
    assert.equal(trace.neutralOccupants, 0, 'The closer neutral garrison never receives the bunker team');
    console.log(`Stock AIMD 0/55/63 effects passed: ${trace.quarryDamage} factory damage, ${trace.shielded.size} shielded Rhinos and ${trace.occupants} Bunker occupants`);
  };

  const verifyStockProduction = async () => {
    const { QueueType, SuperWeaponStatus, SuperWeaponType: SW, SuperWeaponsTrait } = gameModule;
    const start = Game.prototype.start;
    const update = Game.prototype.update;
    const sides = [];
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const spawner = createStockSpawner(this);
      for (const player of this.getCombatants().slice(1)) this.scenarioTeamRuntime.setAiTriggers(player.scenarioHouseName, false);
      const [, , soviet, allied] = this.getCombatants();
      for (const [owner, yardType, powerType, factoryType, lab, unitName, rate, blackoutRate] of [
        [soviet, 'NACNST', 'NAPOWR', 'NAWEAP', 'NATECH', 'HTNK', 10, 21],
        [allied, 'GACNST', 'GAPOWR', 'GAWEAP', 'GATECH', 'MTNK', 9, 19],
      ]) {
        const yards = [spawner.spawnBuilding(owner, yardType), spawner.spawnBuilding(owner, yardType)];
        for (let count = 0; count < 3; count++) spawner.spawnBuilding(owner, powerType);
        const factories = [spawner.spawnBuilding(owner, factoryType), spawner.spawnBuilding(owner, factoryType)];
        const battleLab = spawner.spawnBuilding(owner, lab);
        const rules = this.rules.getObject(unitName, ObjectType.Vehicle);
        const queue = owner.production.getQueueForObject(rules);
        queue.push(rules, 2, owner.production.getObjectCost(rules));
        const forceShield = owner.superWeaponsTrait.get('ForceShieldSpecial');
        assert.ok(forceShield, `${lab} grants stock Force Shield`);
        forceShield.chargeTicks = 0;
        forceShield.status = SuperWeaponStatus.Ready;
        assert.equal(owner.powerTrait.hasFullPower(), true);
        sides.push({ owner, yards, factories, battleLab, unitName, queue, rate, blackoutRate,
          products: new Map(), structures: [] });
      }
      this.events.subscribe(event => {
        if (event.type === EventType.BuildingPlace) {
          const side = sides.find(({ owner }) => event.target.owner === owner);
          if (side) side.structures.push(event.target);
        }
        if (event.type !== EventType.FactoryProduceUnit) return;
        const side = sides.find(({ owner, unitName }) => event.target.owner === owner && event.target.name === unitName);
        if (!side || side.products.size === 2) return;
        const factory = side.factories.find(candidate => this.map.tileOccupation.isTileOccupiedBy(event.target.tile, candidate));
        assert.ok(factory, `${side.unitName} spawned inside one of its physical producers`);
        assert.equal(side.products.has(factory.id), false, `${side.unitName} must exit its own producing factory`);
        side.products.set(factory.id, event.target);
      });
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = update.apply(this, args);
      if (this.currentTick === 3) {
        const superWeapons = this.traits.get(SuperWeaponsTrait);
        for (const side of sides) {
          const lanes = side.queue.getAll().filter(item => item.rules.name === side.unitName);
          assert.deepEqual(lanes.map(item => [item.nativeFactory.factoryId, item.nativeFactory.stage, item.nativeFactory.rate]),
            side.factories.map(factory => [factory.id, 0, side.rate]),
            'Both orders have independent physical timers with the stock multiple-factory factor');
          side.deadlines = lanes.map(({ nativeFactory }) => nativeFactory.nextFrame);
          superWeapons.activateSuperWeapon(SW.ForceShield, side.owner, this, side.battleLab.tile);
        }
      }
      if (this.currentTick === 5) {
        for (const side of sides) {
          assert.ok(side.owner.powerTrait.getBlackoutDuration() > 0);
          assert.equal(side.owner.powerTrait.getEffectivePower().power, 0);
          const lanes = side.queue.getAll().filter(item => item.rules.name === side.unitName);
          assert.deepEqual(lanes.map(({ nativeFactory }) => nativeFactory.nextFrame), side.deadlines,
            'The Force Shield blackout leaves both armed deadlines alone');
          assert.deepEqual(lanes.map(({ nativeFactory }) => nativeFactory.rate), [side.blackoutRate, side.blackoutRate]);
        }
      }
      for (const side of sides) {
        const yardLanes = [QueueType.Structures, QueueType.Armory].flatMap(queueType =>
          side.owner.production.getQueue(queueType).getAll()
            .filter(({ nativeFactory }) => nativeFactory?.factoryId !== undefined));
        if (!side.firstYardWave && side.yards.every(({ id }) => yardLanes.some(item => item.nativeFactory.factoryId === id))) {
          side.firstYardWave = yardLanes.map(item => item.rules.name);
        }
        const armourLanes = side.queue.getAll().filter(item => item.rules.name === side.unitName);
        if (this.currentTick > 10 && !side.owner.powerTrait.getBlackoutDuration() && armourLanes.length === 2) {
          assert.deepEqual(armourLanes.map(({ nativeFactory }) => nativeFactory.rate), [side.rate, side.rate]);
          side.ratesRestored = true;
        }
        if (side.products.size !== 2) continue;
        side.cleared ||= side.factories.every(factory => {
          const unit = side.products.get(factory.id);
          return unit.isSpawned && !this.map.tileOccupation.isTileOccupiedBy(unit.tile, factory);
        });
      }
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: [9, 5, 0][index],
          colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(
        runtime, 'stock-native-production', 1720000000000, gameOptions, 2300,
        new gameModule.HeadlessLogger('stock-native-production', 'error'),
      );
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
      Game.prototype.update = update;
    }
    for (const side of sides) {
      assert.equal(side.products.size, 2, `Both stock ${side.unitName} orders must finish`);
      assert.ok(side.cleared, `Both stock ${side.unitName} units leave their respective factories`);
      assert.ok(side.ratesRestored, 'The same armed vehicle jobs return to their normal rate when the Force Shield blackout ends');
      assert.equal(side.firstYardWave?.length, 2, 'Both physical yards must process the House choice concurrently');
      assert.equal(new Set(side.firstYardWave).size, 1, `First House choice reached both stock construction yards: ${side.firstYardWave}`);
      assert.ok(side.structures.length >= 2, 'The House settles independently built structures through the game placement path');
    }
    console.log('Original Soviet and Allied factories age and exit in parallel, with actual Force Shield blackout rates');
  };

  const verifyStockConstructionFunding = async () => {
    const start = Game.prototype.start;
    const update = Game.prototype.update;
    const houses = [];
    let placement;
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const spawner = createStockSpawner(this);
      const [, ...owners] = this.getCombatants();
      for (let index = 0; index < 2; index++) {
        const owner = owners[index];
        this.scenarioTeamRuntime.setAiTriggers(owner.scenarioHouseName, false);
        const yard = spawner.spawnBuilding(owner, 'NACNST');
        spawner.spawnBuilding(owner, 'NAPOWR');
        owner.credits = index === 0 ? 200 : 10;
        houses.push({ owner, yard });
      }
      const owner = owners[2];
      this.scenarioTeamRuntime.setAiTriggers(owner.scenarioHouseName, false);
      const yard = spawner.spawnBuilding(owner, 'NACNST');
      spawner.spawnBuilding(owner, 'NAPOWR');
      placement = { owner, yard, spawner };
      this.events.subscribe(EventType.BuildingPlace, event => {
        const house = houses.find(({ owner }) => event.target.owner === owner);
        if (house && event.target.name === 'NAHAND') house.finished = true;
        if (event.target.owner === placement.owner && event.target.name === 'NAHAND') placement.finished = true;
      });
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = update.apply(this, args);
      const [funded, waiting] = houses;
      const getJob = ({ owner, yard }) => owner.production.getNativeFactoryJob(yard.id);
      if (this.currentTick === 12) {
        funded.job = getJob(funded);
        assert.equal(funded.job?.rules.name, 'NAHAND', 'Below the full stock cost, a funded Soviet yard starts the selected Barracks');
        assert.ok(funded.job.creditsEach > 200);
        assert.equal(getJob(waiting), undefined, 'Exactly 10 credits cannot start a physical factory job');
        waiting.owner.credits = 200;
      }
      if (this.currentTick === 16) {
        waiting.job = getJob(waiting);
        assert.equal(waiting.job?.rules.name, 'NAHAND', 'A deposit starts the retained House choice');
        assert.ok(waiting.job.nativeFactory.startedFrame < 16, 'The physical yard starts before the next House chooser tick');
      }
      if (this.currentTick === 75) {
        for (const house of houses) {
          assert.equal(getJob(house), house.job);
          assert.ok(house.job.creditsSpent > 0 && house.job.creditsSpent < house.job.creditsEach);
          house.owner.credits += 5000;
        }
      }
      const buildingJob = getJob(placement);
      if (!placement.secondYard && buildingJob?.rules.name === 'NAHAND' && buildingJob.nativeFactory.stage === 53) {
        placement.secondYard = placement.spawner.spawnBuilding(placement.owner, 'NACNST');
      } else if (placement.secondYard && !placement.unassigned) {
        const queue = placement.owner.production.getQueueForObject(this.rules.getObject('NAHAND', ObjectType.Building));
        placement.unassigned = queue.getAll().find(item => item.rules.name === 'NAHAND' && !item.nativeFactory);
        if (placement.unassigned) {
          placement.queue = queue;
          placement.owner.credits = 10;
        }
      }
      if (placement.finished && !placement.checked) {
        assert.ok(placement.unassigned, 'The second yard has had a chance to request the shared choice');
        assert.equal(placement.queue.getAll().includes(placement.unassigned), false, 'Finishing clears the choice for a yard that never started');
        placement.owner.credits = 5000;
        placement.checked = true;
      }
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: 5, colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(
        runtime, 'stock-construction-funding', 1720000000000, gameOptions, 950,
        new gameModule.HeadlessLogger('stock-construction-funding', 'error'),
      );
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
      Game.prototype.update = update;
    }
    for (const { finished } of houses) {
      assert.ok(finished, 'The same stock item finishes after its stage payments');
    }
    assert.ok(placement.checked, 'A completed product retires unissued copies even when another yard appeared during construction');
    console.log('Original Soviet Barracks selected with 200 and 10 credits; both physical jobs finish after funding');
  };

  const verifyStockProductionModes = async () => {
    const { NativeSkirmishHouseAi } = gameModule;
    const start = Game.prototype.start;
    const update = Game.prototype.update;
    const states = [];
    let observed;
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const houseAi = this.traits.get(NativeSkirmishHouseAi);
      const teams = this.scenarioTeamRuntime;
      const spawner = createStockSpawner(this);
      const choose = teams.chooseNativeTeamProduction.bind(teams);
      teams.chooseNativeTeamProduction = (owner, type) => {
        states.find(state => state.owner === owner)?.unitChooserTicks.push(this.currentTick);
        return choose(owner, type);
      };
      for (const [index, owner] of this.getCombatants().slice(1).entries()) {
        teams.setAiTriggers(owner.scenarioHouseName, false);
        const yard = spawner.spawnBuilding(owner, 'GACNST');
        for (let count = 0; count < 3; count++) spawner.spawnBuilding(owner, 'GAPOWR');
        spawner.spawnBuilding(owner, 'GAWEAP');
        spawner.spawnBuilding(owner, 'AMRADR');
        if (index === 2) spawner.spawnBuilding(owner, 'GAPILE');
        const house = houseAi.initializeHouse(owner);
        house.productionMode = index === 0 ? 1 : 2;
        if (index === 0) owner.credits = 10;
        assert.ok(teams.forceAiTrigger('0CAD2C3C-G', owner.scenarioHouseName), 'stock British Sniper IFV team');
        states.push({ owner, yard, house, spawner, unitChooserTicks: [] });
      }
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = update.apply(this, args);
      if (this.currentTick === 9) {
        const [structureFirst, missingBarracks, bothFactories] = states;
        const read = ({ owner, yard, house, unitChooserTicks }) => ({
          building: house.pendingStructure?.rule.name ?? null,
          yardJob: owner.production.getNativeFactoryJob(yard.id)?.rules.name ?? null,
          unit: owner.production.getNativeMobileChoice(ObjectType.Vehicle)?.name ?? null,
          infantry: owner.production.getNativeMobileChoice(ObjectType.Infantry)?.name ?? null,
          consultedUnits: unitChooserTicks.length > 0,
        });
        observed = states.map(read);
        assert.equal(missingBarracks.owner.production.hasOnlineFactoryFor(this.rules.getObject('SNIPE', ObjectType.Infantry)), false);
        assert.equal(bothFactories.owner.production.hasOnlineFactoryFor(this.rules.getObject('SNIPE', ObjectType.Infantry)), true);
        this.destroyObject(structureFirst.yard, undefined);
        structureFirst.owner.credits = 2500;
      }
      if (this.currentTick === 17) {
        const { owner, spawner } = states[2];
        const rules = this.rules.getObject('GACSPH', ObjectType.Building);
        assert.equal(rules.buildLimit, 1);
        owner.production.maxTechLevel = 1;
        assert.equal(owner.production.hasNativeChoiceFactory(rules), true, 'The strict factory test skips technology');
        spawner.spawnBuilding(owner, 'GACSPH');
        assert.equal(owner.production.hasOnlineFactoryFor(rules), true, 'The online-only factory test ignores build limit');
        assert.equal(owner.production.hasNativeChoiceFactory(rules), false, 'At a positive limit the strict factory test rejects a new item');
        const queue = owner.production.getQueueForObject(rules);
        assert.ok(queue.push(rules, 1, owner.production.getObjectCost(rules)));
      }
      if (this.currentTick === 19) {
        const { owner, yard } = states[2];
        const rules = this.rules.getObject('GACSPH', ObjectType.Building);
        assert.equal(owner.production.getNativeFactoryJob(yard.id)?.rules, rules);
        assert.equal(owner.production.hasNativeChoiceFactory(rules), true, 'A held building still qualifies at its positive limit');
      }
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: 4, colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(
        runtime, 'stock-production-modes', 1720000000000, gameOptions, 20,
        new gameModule.HeadlessLogger('stock-production-modes', 'error'),
      );
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
      Game.prototype.update = update;
    }
    console.log(JSON.stringify(observed));
    assert.deepEqual(observed, [
      { building: 'GAPILE', yardJob: null, unit: null, infantry: null, consultedUnits: false },
      { building: 'GAPILE', yardJob: 'GAPILE', unit: 'FV', infantry: 'SNIPE', consultedUnits: true },
      { building: null, yardJob: null, unit: 'FV', infantry: 'SNIPE', consultedUnits: true },
    ]);
    assert.equal(states[0].owner.production.getNativeMobileChoice(ObjectType.Vehicle)?.name, 'FV',
      'Losing the online Construction Yard lets mode 1 choose stock AIMD units again');
  };

  const verifyStockParallelWalls = async () => {
    const { NativeSkirmishHouseAi } = gameModule;
    const start = Game.prototype.start;
    const update = Game.prototype.update;
    const cases = [];
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const spawner = createStockSpawner(this);
      const houseAi = this.traits.get(NativeSkirmishHouseAi);
      const [human, ...owners] = this.getCombatants();
      const wall = this.rules.getObject('GAWALL', ObjectType.Building);
      assert.equal(wall.cost, 100);
      for (const [index, owner] of owners.entries()) {
        this.scenarioTeamRuntime.setAiTriggers(owner.scenarioHouseName, false);
        const yards = Array.from({ length: index === 2 ? 1 : 2 }, () => spawner.spawnBuilding(owner, 'GACNST'));
        spawner.spawnBuilding(owner, 'GAPOWR');
        spawner.spawnBuilding(owner, 'GAPILE');
        const worker = this.getConstructionWorker(owner);
        const origin = yards[0].tile;
        const site = this.map.tiles.getAll().filter(tile => Math.max(Math.abs(tile.rx - origin.rx), Math.abs(tile.ry - origin.ry)) <= 6 &&
          worker.canPlaceAt(wall.name, tile, { normalizedTile: true, ignoreShroud: true, ignoreAdjacent: true }));
        assert.ok(site.length > 1);
        const cells = index === 1 ? [site[0], site.find(tile => tile.rx !== site[0].rx && tile.ry !== site[0].ry)] : [site[0]];
        assert.ok(cells.every(Boolean));
        const house = houseAi.initializeHouse(owner);
        house.plan = cells.map(perimeterCell => ({ rule: wall, perimeterCell, defense: false }));
        cases.push({ owner, yards, wall, cells, house, blockerOwner: index === 2 ? human : owner,
          desiredJobs: yards.length, placed: [], initialRefund: owner.productionCreditsRefunded, initialSpend: owner.productionCreditsSpent });
      }
      this.events.subscribe(EventType.BuildingPlace, event => {
        const state = cases.find(({ owner }) => event.target.owner === owner);
        if (state && event.target.name === 'GAWALL') state.placed.push({ tile: event.target.tile, tick: this.currentTick });
      });
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = update.apply(this, args);
      for (const [index, state] of cases.entries()) {
        const { owner, yards, wall, cells, house } = state;
        if (this.currentTick === 10) {
          state.jobs = yards.map(yard => owner.production.getNativeFactoryJob(yard.id));
          assert.deepEqual(state.jobs.map(job => job?.rules.name), yards.map(() => 'GAWALL'),
            'Each stock yard starts the House wall even when only one plan site exists');
        }
        if (index !== 1 && !state.blocker && state.jobs?.every(job => job.nativeFactory.stage === 53)) {
          state.blocker = this.createUnitForPlayer(this.rules.getObject('E1', ObjectType.Infantry), state.blockerOwner);
          this.spawnObject(state.blocker, cells[0]);
        }
        if (index === 0 && !state.retryAt && state.blocker && state.jobs.every(job => job.nativeFactory.stage === 54)) {
          assert.equal(state.placed.length, 0, 'A friendly occupant postpones placement');
          assert.equal(house.active.length, 2);
          const retries = house.active.map(job => job.retryAt);
          assert.deepEqual(retries, [this.currentTick + 44, this.currentTick + 44]);
          assert.ok(state.blocker.unitOrderTrait.getTasks().length > 0, 'Normal placement scatters the friendly unit');
          state.retryAt = retries[0];
          this.unspawnObject(state.blocker);
        }
        if (index === 0 && this.currentTick === state.retryAt) assert.equal(state.placed.length, 0);
      }
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: 4, colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(
        runtime, 'stock-parallel-walls', 1720000000000, gameOptions, 530,
        new gameModule.HeadlessLogger('stock-parallel-walls', 'error'),
      );
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
      Game.prototype.update = update;
    }
    const [waited, ordered, refused] = cases;
    assert.equal(waited.placed.length, 2);
    assert.equal(waited.placed[0].tile, waited.cells[0]);
    assert.equal(waited.placed[0].tick, waited.retryAt);
    assert.notEqual(waited.placed[1].tile, waited.cells[0], 'Additional paid wall finds an ordinary site after consuming the lone node');
    assert.deepEqual(ordered.placed.map(({ tile }) => tile), ordered.cells, 'Both paid walls consume matching plan nodes in placement order');
    assert.equal(refused.placed.length, 0, 'An enemy occupant refuses placement instead of scattering');
    assert.equal(refused.owner.productionCreditsRefunded - refused.initialRefund, refused.jobs[0].creditsEach);
    assert.equal(refused.owner.productionCreditsSpent - refused.initialSpend, refused.jobs[0].creditsEach);
    console.log('Stock walls: two physical holders for one node, owned blocker retries at +45, next node order, and enemy blocker refunds once');
  };

  const verifyStockTechnology = async () => {
    const triggerId = '0C92C45C-G';
    const savedStart = Game.prototype.start;
    const savedUpdate = Game.prototype.update;
    let owner;
    let enemy;
    let stockSpy;
    let spawner;
    let selections;
    let finishedSpy;
    let passedNegative = false;
    let infiltration;
    let checkedStolenTech = false;
    Game.prototype.start = function (...args) {
      const result = savedStart.apply(this, args);
      const ai = this.scenarioTeamRuntime;
      [enemy, owner] = this.getCombatants();
      spawner = createStockSpawner(this);
      const stockTrigger = [...this.map.getScenarioAiTriggers()].find(({ id }) => id === triggerId);
      assert.equal(stockTrigger?.primaryTeamId, '0CE1F59C-G');
      assert.equal(stockTrigger.difficulties.medium, true);
      this.map.getScenarioAiTriggers = () => [stockTrigger];
      this.rules.ini.getSection('General').set('UseMinDefenseRule', 'no');
      for (const inactive of this.getCombatants().slice(2)) ai.setAiTriggers(inactive.scenarioHouseName, false);
      for (const player of [enemy, owner]) spawner.spawnBuilding(player, 'GAPOWR');
      spawner.spawnBuilding(enemy, 'GAPILE');
      const barracksWithRestrictedPlans = spawner.spawnBuilding(owner, 'NAHAND');
      // Stock NAHAND lists every country. Author narrower factory plans to
      // exercise the Owner intersection on the same original building.
      barracksWithRestrictedPlans.rules.owner = ['Russians'];
      ai.nativeThreat.addAnger(owner, enemy, 10);
      ai.nextAiTriggerTickByHouse.set(owner, 1);
      stockSpy = this.rules.getObject('SPY', ObjectType.Infantry);
      assert.equal(stockSpy.techLevel, 5);
      assert.deepEqual(stockSpy.prerequisite, ['GAPILE', 'GATECH']);
      this.events.subscribe(EventType.FactoryProduceUnit, event => {
        if (event.target.owner === owner && event.target.name === 'SPY') finishedSpy = event.target;
      });
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = savedUpdate.apply(this, args);
      const ai = this.scenarioTeamRuntime;
      selections = ai.aiTriggerSelections.filter(selection => selection.triggerId === triggerId);
      if (this.currentTick === 5) {
        assert.equal(selections.length, 0, 'A barracks with map-authored Soviet factory plans cannot produce the stock Allied spy');
        spawner.spawnBuilding(owner, 'GAPILE');
        owner.production.maxTechLevel = 4;
        ai.nextAiTriggerTickByHouse.set(owner, 6);
      }
      if (this.currentTick === 10) {
        assert.equal(selections.length, 0, 'Stock TechLevel admits no spy at level four');
        assert.equal(enemy.production.isAvailableForProduction(stockSpy), false, 'Human prerequisites still require GATECH');
        assert.equal([...owner.buildings].some(building => building.name === 'GATECH'), false);
        owner.production.maxTechLevel = 5;
        ai.nextAiTriggerTickByHouse.set(owner, 11);
        passedNegative = true;
      }
      if (finishedSpy?.isSpawned && !infiltration) {
        owner.production.maxTechLevel = 9;
        const getInfantry = name => this.rules.getObject(name, ObjectType.Infantry);
        const chronoCommando = getInfantry('CCOMAND');
        assert.equal(owner.production.isAvailableForProduction(chronoCommando), false, 'Stock CCOMAND needs Allied technology');
        const enemyTech = spawner.spawnBuilding(enemy, 'GATECH');
        const agent = spawner.spawnUnit(owner, 'SPY', enemyTech.tile, 1);
        infiltration = new gameModule.InfiltrateBuildingTask(this, enemyTech, () => {
          assert.equal(owner.production.isAvailableForProduction(chronoCommando), true);
          assert.equal(owner.production.isAvailableForProduction(getInfantry('CIVAN')), false);
          assert.equal(owner.production.isAvailableForProduction(getInfantry('PTROOP')), false);
          checkedStolenTech = true;
        });
        agent.unitOrderTrait.addTask(infiltration);
      }
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      gameOptions.humanPlayers[0].countryId = 0;
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty: index === 0 ? AiDifficulty.NativeMedium : difficulty,
          countryId: [0, 5, 9][index], colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(
        runtime, 'stock-technology', 1720000000000, gameOptions, 1900,
        new gameModule.HeadlessLogger('stock-technology', 'error'),
      );
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = savedStart;
      Game.prototype.update = savedUpdate;
    }
    assert.ok(passedNegative);
    assert.ok(selections.some(selection => selection.source === 'automatic'), 'Actual House selects the original AIMD row');
    assert.ok(finishedSpy?.isSpawned, 'Retail CanBuild bypasses ordinary prerequisites for a computer House, so the stock spy physically exits GAPILE');
    assert.equal([...owner.buildings].some(building => building.name === 'GATECH'), false);
    assert.ok(checkedStolenTech, 'An actual Spy infiltrates the enemy lab and unlocks only the matching stock unit');
    console.log('Stock AIMD 0C92C45C-G physically produces a spy at TechLevel 5 with no GATECH. Factory Owner, technology cap and real stolen technology gates passed.');
  };

  const verifyStockTechLab = async () => {
    const savedStart = Game.prototype.start;
    const savedUpdate = Game.prototype.update;
    let lab, owner, originalOwner, reward, captured = false;
    Game.prototype.start = function (...args) {
      const result = savedStart.apply(this, args);
      owner = this.getCombatants()[1];
      lab = this.getWorld().getAllObjects().find(object => object.name === 'CASLAB');
      assert.ok(lab?.isSpawned, 'The original map has a preplaced Secret Lab');
      originalOwner = lab.owner;
      const grant = lab.stockSecretProduction;
      assert.ok(grant, 'Post_Map_Init assigns the original neutral laboratory a stock reward');
      reward = this.rules.getObject(grant.name, grant.type);
      reward.techLevel = -1;
      reward.buildLimit = Infinity;
      assert.equal(owner.production.canNativeComputerBuild(reward), false, 'An unowned lab grants nothing');
      for (const player of this.getCombatants().slice(1)) this.scenarioTeamRuntime.setAiTriggers(player.scenarioHouseName, false);
      const engineer = createStockSpawner(this).spawnUnit(owner, 'ENGINEER', lab.tile, 1);
      engineer.unitOrderTrait.addTask(new gameModule.CaptureBuildingTask(this, lab));
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = savedUpdate.apply(this, args);
      if (!captured && lab.owner === owner) {
        assert.equal(owner.production.canNativeComputerBuild(reward), true, 'Captured stock lab grants its TechLevel=-1 type');
        reward.buildLimit = 0;
        assert.equal(owner.production.canNativeComputerBuild(reward), false, 'The early grant still checks BuildLimit');
        reward.buildLimit = Infinity;
        this.changeObjectOwner(lab, originalOwner);
        assert.equal(owner.production.canNativeComputerBuild(reward), false, 'Loss of the lab withdraws the grant');
        captured = true;
      }
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      gameOptions.humanPlayers[0].countryId = 0;
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: [0, 5, 9][index],
          colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(
        runtime, 'stock-secret-lab', 1720000000000, gameOptions, 600,
        new gameModule.HeadlessLogger('stock-secret-lab', 'error'),
      );
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = savedStart;
      Game.prototype.update = savedUpdate;
    }
    assert.ok(captured, 'An Engineer must physically capture the original lab');
    console.log(`Original ${mapName} Secret Lab: startup grant, Engineer capture, BuildLimit rejection and ownership revocation passed`);
  };

  const verifyStockAreaGuardZone = async () => {
    const start = Game.prototype.start;
    const update = Game.prototype.update;
    let guard, enemy, opening, watched = 0, admitted = false;
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const [human, ai] = this.getCombatants();
      const objects = this.map.tileOccupation;
      const tileAt = (origin, dx, dy) => this.map.tiles.getByMapCoords(origin.rx + dx, origin.ry + dy);
      const square = [-1, 0, 1].flatMap(dx => [-1, 0, 1].map(dy => [dx, dy]));
      const center = this.map.tiles.getAll().find(tile => {
        const area = [...square, [2, 0], [3, 0]].map(([dx, dy]) => tileAt(tile, dx, dy));
        return area.every(cell => cell && cell.z === tile.z && this.map.isWithinBounds(cell) &&
          this.map.terrain.getPassableSpeed(cell, 1, false, false) > 0 && !objects.getGroundObjectsOnTile(cell).length);
      });
      assert.ok(center, 'stock map has a clear test formation');
      const tankRules = this.rules.getObject('MTNK', ObjectType.Vehicle);
      guard = this.createUnitForPlayer(tankRules, ai);
      enemy = this.createUnitForPlayer(tankRules, human);
      this.spawnObject(guard, center);
      this.spawnObject(enemy, tileAt(center, 3, 0));
      enemy.attackTrait.setDisabled(true);
      for (const [dx, dy] of square) {
        if (!dx && !dy) continue;
        const wall = this.createObject(ObjectType.Building, 'NAWALL');
        this.changeObjectOwner(wall, ai);
        wall.setInitialBuildStatus(gameModule.BuildStatus.Ready);
        this.spawnObject(wall, tileAt(center, dx, dy));
        if (dx === 1 && dy === 0) opening = wall;
      }
      const zone = (object) => this.map.getNativeMovementZoneId(object.tile, tankRules.movementZone, true);
      assert.notEqual(zone(guard), zone(enemy), 'retail movement row separates the walled cell from its surroundings');
      const ordinary = guard.attackTrait.scanForTarget(guard, guard.primaryWeapon, this, undefined, undefined);
      assert.equal(ordinary.target?.id, enemy.id, 'ordinary range scan skips the movement zone restriction');
      guard.unitOrderTrait.addOrder(new gameModule.GuardAreaOrder(this, false).set(guard), false);
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = update.apply(this, args);
      const target = guard.unitOrderTrait.getCurrentTask()?.target?.obj;
      if (this.currentTick < 9 && guard.guardMode) {
        watched++;
        assert.notEqual(target?.id, enemy.id, 'Area Guard refuses a visible, in-range enemy in a disconnected movement zone');
      } else if (this.currentTick === 9) {
        this.destroyObject(opening, undefined);
        assert.equal(this.map.getNativeMovementZoneId(guard.tile, guard.rules.movementZone, true),
          this.map.getNativeMovementZoneId(enemy.tile, guard.rules.movementZone, true));
        guard.attackTrait.passiveScanCooldownTicks = 0;
      } else if (target === enemy) admitted = true;
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: [8, 5, 0][index],
          colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(runtime, 'stock-area-guard-zone', 1720000000000,
        gameOptions, 100, new gameModule.HeadlessLogger('stock-area-guard-zone', 'error'));
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
      Game.prototype.update = update;
    }
    assert.ok(watched && admitted, 'Area Guard rejects the closed ring and accepts the same stock target after the opening');
    console.log('Original Area Guard movement row: ordinary range admits, wall isolation rejects, wall removal resumes attack');
  };

  const verifyStockBridgeZones = async () => {
    const start = Game.prototype.start;
    let checked = false;
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const zones = this.map.getNativeMovementZones();
      const links = zones.getBridgeLinks();
      assert.ok(links.length > 0, 'stock high bridges project to active connectivity records');
      const [head, end] = links[0];
      const interior = (x, y) => head.rx === end.rx
        ? x === head.rx && y > head.ry && y < end.ry
        : y === head.ry && x > head.rx && x < end.rx;
      const piece = [...this.map.bridges.pieces].find(({ obj }) => {
        if (!obj.isHighBridge()) return false;
        const x = obj.tile.rx + Number(!obj.isXBridge());
        const y = obj.tile.ry + Number(obj.isXBridge());
        return interior(x, y);
      });
      assert.ok(piece, 'an actual bridge overlay belongs to the native span');
      const revision = zones.getRevision();
      this.destroyObject(piece.obj, undefined);
      const updated = this.map.getNativeMovementZones();
      assert.ok(updated.getRevision() > revision, 'collapse invalidates the geometry cache');
      assert.ok(!updated.getBridgeLinks().some(([a, b]) => a === head && b === end),
        'normal bridge destruction deactivates the matching native bridge record');
      checked = true;
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: [8, 5, 0][index],
          colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(runtime, 'stock-high-bridge-zones', 1720000000000,
        gameOptions, 8, new gameModule.HeadlessLogger('stock-high-bridge-zones', 'error'));
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
    }
    assert.ok(checked);
    console.log('Original Manhattan high bridge collapse removes the native connectivity link');
  };

  const verifyStockAiTriggerBaseZones = async () => {
    const start = Game.prototype.start;
    let observed;
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const [enemy, , , owner] = this.getCombatants();
      const trigger = [...this.map.getScenarioAiTriggers()].find(({ id }) => id === '0CE26B5C-G');
      assert.ok(trigger, 'load the retail Allied medium-tank AIMD entry');
      const { spawnBuilding } = createStockSpawner(this);
      spawnBuilding(owner, 'GAWEAP');
      const movementZone = this.rules.getObject('MTNK', ObjectType.Vehicle).movementZone;
      const nativeZones = this.map.getNativeMovementZones();
      const islands = this.map.terrain.getIslandIdMap(...gameModule.getScenarioAiTeamZoneGraph(movementZone));
      const samples = new Map();
      for (const tile of this.map.tiles.getAll()) {
        if (!this.map.isWithinBounds(tile)) continue;
        const native = nativeZones.getZoneId(tile, movementZone, false);
        const graph = islands.get(tile, false);
        const key = native + ':' + graph;
        if (!samples.has(key)) samples.set(key, { tile, native, graph });
      }
      const cells = [...samples.values()];
      const checks = [];
      for (const admitted of [true, false]) {
        let pair;
        for (const left of cells) {
          const right = cells.find(candidate => (left.native === candidate.native) === admitted &&
            (left.graph === candidate.graph) !== admitted);
          if (right) {
            pair = [left, right];
            break;
          }
        }
        if (!pair) continue;
        const [left, right] = pair;
        const teamRuntime = this.scenarioTeamRuntime;
        teamRuntime.nativeThreat.setBaseCenter(owner, left.tile);
        teamRuntime.nativeThreat.setBaseCenter(enemy, right.tile);
        checks.push({ expected: admitted, actual: teamRuntime.aiTriggerHasAvailableTeam(trigger, owner, enemy),
          native: [left.native, right.native], graph: [left.graph, right.graph],
          cells: [left.tile, right.tile].map(({ rx, ry }) => [rx, ry]) });
      }
      observed = { trigger: trigger.id, checks };
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: [8, 5, 0][index],
          colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(runtime, 'stock-aimd-base-zones', 1720000000000,
        gameOptions, 8, new gameModule.HeadlessLogger('stock-aimd-base-zones', 'error'));
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
    }
    console.log(JSON.stringify(observed));
    assert.equal(observed?.checks.length, 2, 'stock map exposes a false admission and a false rejection');
    for (const check of observed.checks) assert.equal(check.actual, check.expected, JSON.stringify(check));
  };

  const verifyStockSharedUnitChoice = async () => {
    const start = Game.prototype.start;
    const update = Game.prototype.update;
    let observed;
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const [, , , owner] = this.getCombatants();
      assert.equal(owner.country.name, 'British');
      const { spawnBuilding } = createStockSpawner(this);
      for (let count = 0; count < 3; count++) spawnBuilding(owner, 'GAPOWR');
      const factories = [spawnBuilding(owner, 'GAWEAP'), spawnBuilding(owner, 'GAWEAP')];
      spawnBuilding(owner, 'GAPILE');
      spawnBuilding(owner, 'AMRADR');
      const teams = this.scenarioTeamRuntime;
      for (const player of this.getCombatants().slice(1)) teams.setAiTriggers(player.scenarioHouseName, false);
      assert.ok(teams.forceAiTrigger('0CAD2C3C-G', owner.scenarioHouseName), 'stock British Sniper IFV team');
      assert.equal(teams.recruitmentRequests.filter(request => request.owner === owner)
        .reduce((total, request) => total + (request.remainingByName.get('FV') ?? 0), 0), 1);
      observed = { owner, factories };
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = update.apply(this, args);
      if (!observed.jobs || !observed.jobs.some(Boolean)) observed.jobs = observed.factories.map(({ id }) =>
        observed.owner.production.getNativeFactoryJob(id)?.rules.name);
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: [8, 5, 4][index],
          colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(runtime, 'stock-house-unit-choice', 1720000000000,
        gameOptions, 20, new gameModule.HeadlessLogger('stock-house-unit-choice', 'error'));
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
      Game.prototype.update = update;
    }
    assert.deepEqual(observed.jobs, ['FV', 'FV'], 'Both ready War Factories read the single House choice, even for one missing IFV');
  };

  const verifyStockMinerChoice = async () => {
    const start = Game.prototype.start;
    const update = Game.prototype.update;
    let observed;
    Game.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const [, , , owner] = this.getCombatants();
      const { spawnBuilding } = createStockSpawner(this);
      for (let count = 0; count < 3; count++) spawnBuilding(owner, 'GAPOWR');
      const factory = spawnBuilding(owner, 'GAWEAP');
      spawnBuilding(owner, 'GAREFN');
      for (const player of this.getCombatants().slice(1)) this.scenarioTeamRuntime.setAiTriggers(player.scenarioHouseName, false);
      owner.credits = 10;
      observed = { owner, factory };
      return result;
    };
    Game.prototype.update = function (...args) {
      const result = update.apply(this, args);
      const { owner, factory } = observed;
      const job = owner.production.getNativeFactoryJob(factory.id);
      if (this.currentTick === 5) {
        assert.equal(owner.production.getNativeMobileChoice(ObjectType.Vehicle)?.name, 'CMIN');
        assert.equal(job, undefined, 'ten credits is below the native factory start gate');
        owner.credits = 11;
      } else if (job?.nativeFactory.stalled && !observed.stalled) {
        assert.equal(job.rules.name, 'CMIN');
        assert.equal(job.nativeFactory.stage, 0);
        assert.equal(job.creditsSpent, 0, 'an unaffordable stage never spends a partial installment');
        observed.stalled = true;
        owner.credits = 200;
      } else if (observed.stalled && job?.nativeFactory.stage > 0) {
        observed.resumed = { stage: job.nativeFactory.stage, creditsSpent: job.creditsSpent };
      }
      return result;
    };
    try {
      const gameOptions = structuredClone(options);
      for (const [index, difficulty] of allNative.entries()) {
        gameOptions.aiPlayers[index + 1] = { difficulty, countryId: [8, 5, 0][index],
          colorId: index + 1, startPos: index + 1, teamId: NO_TEAM_ID };
      }
      const result = await gameModule.diagnoseBot3ReplayHeader(runtime, 'stock-house-miner-choice', 1720000000000,
        gameOptions, 65, new gameModule.HeadlessLogger('stock-house-miner-choice', 'error'));
      assert.equal(result.startError, null);
    } finally {
      Game.prototype.start = start;
      Game.prototype.update = update;
    }
    assert.ok(observed?.resumed?.creditsSpent > 0, '11 credits starts a miner job that resumes when an installment can be paid');
    console.log('Original CMIN choice held at 10, started at 11, then the real factory stalled and resumed');
  };

  if (process.env.YURI_STOCK_SCRIPT_ACTIONS === 'miner-choice') {
    await verifyStockMinerChoice();
  } else if (process.env.YURI_STOCK_SCRIPT_ACTIONS === 'shared-unit-choice') {
    await verifyStockSharedUnitChoice();
  } else if (process.env.YURI_STOCK_AREA_GUARD_ZONE === 'aimd') {
    await verifyStockAiTriggerBaseZones();
  } else if (process.env.YURI_STOCK_AREA_GUARD_ZONE === 'bridge') {
    await verifyStockBridgeZones();
  } else if (process.env.YURI_STOCK_AREA_GUARD_ZONE === '1') {
    await verifyStockAreaGuardZone();
  } else if (process.env.YURI_STOCK_TECHNOLOGY === 'lab') {
    await verifyStockTechLab();
  } else if (process.env.YURI_STOCK_SCRIPT_ACTIONS === 'production') {
    await verifyStockProduction();
  } else if (process.env.YURI_STOCK_SCRIPT_ACTIONS === 'construction-funding') {
    await verifyStockConstructionFunding();
  } else if (process.env.YURI_STOCK_SCRIPT_ACTIONS === 'production-modes') {
    await verifyStockProductionModes();
  } else if (process.env.YURI_STOCK_SCRIPT_ACTIONS === 'parallel-walls') {
    await verifyStockParallelWalls();
  } else if (process.env.YURI_STOCK_TECHNOLOGY === '1') {
    await verifyStockTechnology();
  } else if (process.env.YURI_STOCK_SCRIPT_ACTIONS === 'effects') {
    await verifyStockScriptEffects();
  } else if (process.env.YURI_STOCK_SCRIPT_ACTIONS === '1') {
    await verifyStockScriptActions();
  } else {
    const { decodeAiDifficulty, encodeAiDifficulty, isSupportedAiDifficulty } = gameModule;
    for (const [wireId, retired] of [[1, 8], [3, 9], [4, 10]]) {
      assert.equal(decodeAiDifficulty(wireId), retired, 'A retired wire slot keeps its meaning');
      assert.equal(encodeAiDifficulty(retired), wireId);
      assert.equal(isSupportedAiDifficulty(retired), false);
      await assert.rejects(run([retired], false, 1), new RegExp(`Unsupported AI difficulty "${retired}"`));
    }
    for (const [difficulty, wireId] of [[AiDifficulty.NativeEasy, 5], [AiDifficulty.NativeMedium, 6],
      [AiDifficulty.NativeBrutal, 7], [AiDifficulty.GameApiTrainingDummy, 2]]) {
      assert.equal(isSupportedAiDifficulty(difficulty), true);
      assert.equal(encodeAiDifficulty(difficulty), wireId);
      assert.equal(decodeAiDifficulty(wireId), difficulty);
    }
    const nativeTrace = await run(allNative);
    const identical = await run(allNative);
    assert.ok(nativeTrace.hashes.length > 20, 'Match must run long enough to produce several original AI teams');
    assert.deepEqual(identical.hashes, nativeTrace.hashes, 'Same resource bytes and seed must reproduce every sampled game hash');
    assert.deepEqual(identical.selection, nativeTrace.selection, 'Identical seeds must select the same original teams on the same ticks');
    assert.ok(nativeTrace.humanYard, 'The original AI faces a real deployed enemy base');
    assert.deepEqual(nativeTrace.firstEnemies, ['Human', 'Human', 'Human'], 'Native House strategy chooses the first eligible peer');
    assert.deepEqual(nativeTrace.players.map(({ family, difficulty, bot }) => [family, difficulty, bot]), [
      ['scenarioScript', 'easy', false], ['scenarioScript', 'medium', false], ['scenarioScript', 'hard', false],
    ]);

    for (const entry of nativeTrace.players) {
      const name = entry.player.scenarioHouseName;
      assert.ok(entry.buildings.size >= 4, `${name} must establish a base and resource economy`);
      assert.ok(nativeTrace.selection.some(selection => selection.owner === name), `${name} must fire an original AIMD trigger`);
      assert.ok(nativeTrace.production.some(order => order.owner === name), `${name} must produce a requested unit`);
    }
    assert.ok(nativeTrace.scriptSteps, 'Produced teams must execute their original ScriptType actions');
    assert.ok(nativeTrace.damageEvents, 'The original AI must engage an enemy in the real simulation');

    const mixedTrace = await run(mixed);
    assert.deepEqual(mixedTrace.players.map(({ family, bot }) => [family, bot]), [
      ['scenarioScript', false], ['scenarioScript', false], ['engineVision', true],
    ]);
    assert.ok(mixedTrace.selection.length, 'Original AIMD triggers must run while a simulated opponent is active');
    assert.ok(mixedTrace.selection.every(selection => selection.owner !== '<Player @ D>'));
    assert.ok((await run(allNative, true)).retreatVerified, 'Stock base defense must retreat and refill on the live game loop');
    console.log(`Native skirmish difficulty, ${nativeTrace.selection.length} team selections, ${nativeTrace.damageEvents} hostile damage events, mixed controllers and fixed-seed hashes passed`);
  }
} finally {
  if (server.listening) await new Promise(resolve => server.close(resolve));
  await rm(work, { recursive: true, force: true });
}
