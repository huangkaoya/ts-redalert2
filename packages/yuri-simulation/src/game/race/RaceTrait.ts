import { ObjectType } from "../../engine/type/ObjectType";
import { Coords } from "../Coords";
import { FacingUtil } from "../gameobject/unit/FacingUtil";
import type { Game } from "../Game";
import type { GamePlayer, GameTechnoObject, GameTile } from "../GameContracts";
import { NotifyTick } from "../trait/interface/NotifyTick";
import { resolveRaceVehicleName } from "./RaceCatalog";
import { isRaceGameModeId } from "./RaceMode";
import { RaceSession, type RaceLandKind } from "./RaceSession";
import { RaceNavigator } from "./RaceNavigator";
import { resolveRaceSettings } from "./RaceSettings";
import { raceWeaponFromRules, type RaceWeaponSpec } from "./RaceWeapons";
import {
  EMPTY_RACE_INPUT,
  type RaceInputState,
  type RaceSnapshot,
} from "./RaceTypes";
import {
  canMoveOnTrack,
  landAtTrack,
  surfaceAtTrack,
  raceCrateSpawnPool,
  tryFindTrackPath,
  type RaceTrackDefinition,
} from "./RaceTrack";

type RaceGame = Pick<
  InstanceType<typeof Game>,
  | "currentTick"
  | "gameOpts"
  | "map"
  | "rules"
  | "art"
  | "playerList"
  | "mapShroudTrait"
  | "createUnitForPlayer"
  | "spawnObject"
  | "end"
  | "alliances"
  | "generateRandomInt"
>;
interface RaceVehicle extends GameTechnoObject {
  position: GameTechnoObject["position"] & {
    moveToLeptons(
      position: { x: number; y: number },
      allowPlaceholder?: boolean,
    ): void;
  };
  moveTrait: { setDisabled(disabled: boolean): void };
  attackTrait?: { setDisabled(disabled: boolean): void };
  unitOrderTrait: { cancelAllTasks(): void };
  invulnerableTrait: { setActiveFor(ticks: number, currentTick: number): void };
}
function isRaceVehicle(unit: GameTechnoObject): unit is RaceVehicle {
  const candidate = unit as Partial<RaceVehicle>;
  return (
    unit.isVehicle() &&
    typeof candidate.position?.moveToLeptons === "function" &&
    typeof candidate.moveTrait?.setDisabled === "function" &&
    typeof candidate.unitOrderTrait?.cancelAllTasks === "function" &&
    typeof candidate.invulnerableTrait?.setActiveFor === "function" &&
    (!candidate.attackTrait ||
      typeof candidate.attackTrait.setDisabled === "function")
  );
}

export class RaceTrait {
  session: RaceSession | undefined;
  vehicles = new Map<string, RaceVehicle>();
  private lastTiles = new Map<string, GameTile>();
  private navigator: RaceNavigator | undefined;

  constructor(readonly track: RaceTrackDefinition) {}

  dispose(): void {
    this.vehicles.clear();
    this.lastTiles.clear();
    this.navigator?.dispose();
    this.navigator = undefined;
    this.session?.dispose();
    this.track.dispose();
  }

  [NotifyTick.onTick](game: RaceGame): void {
    if (!this.session || this.session.finished) return;
    const players = game.playerList.getAll();
    for (const car of this.session.cars) {
      const player = players.find((candidate) => candidate.name === car.playerName);
      if (!player) throw new Error(`Race player is missing: ${car.playerName}`);
      // Use the same player flags set by the original synchronized exit actions.
      // A socket notification or a turn without input does not mean resignation.
      if (player.dropped) this.session.retirePlayer(player.name, "dropped");
      else if (player.resigned) this.session.retirePlayer(player.name, "resigned");
      if (car.retiredReason) {
        player.defeated = true;
        continue;
      }
      if (player.isAi && !this.session.hasInput(car.playerName)) {
        this.session.setInput(car.playerName, this.session.aiInput(car));
      }
    }
    this.session.step((x, y) => this.landAt(x, y));
    for (const car of this.session.cars) this.applyPose(game, car.playerName);
    if (this.session.finished) {
      this.applyFinishFlags(game);
      game.end();
    }
  }

  setup(game: RaceGame): void {
    if (!isRaceGameModeId(game.gameOpts.gameMode) || this.track.fileName !== game.gameOpts.mapName)
      throw new Error(
        `Race map "${game.gameOpts.mapName}" is not a dedicated race track`,
      );
    const combatants = game.playerList.getCombatants();
    const spawns = combatants.map((player, index) =>
      this.spawnPlayer(game, player, index),
    );
    const checkpoints = this.track.checkpoints.map((checkpoint) => ({
      x: checkpoint.rx * Coords.LEPTONS_PER_TILE + Coords.LEPTONS_PER_TILE / 2,
      y: checkpoint.ry * Coords.LEPTONS_PER_TILE + Coords.LEPTONS_PER_TILE / 2,
      facing: checkpoint.facing,
    }));
    const settings = resolveRaceSettings(game.gameOpts.raceSettings);
    const guidedRocketSound = game.rules.getObject("V3ROCKET", ObjectType.Aircraft).auxSound1;
    if (!guidedRocketSound) throw new Error("Race guided rocket requires the mounted V3ROCKET AuxSound1");
    this.navigator = new RaceNavigator(this.track);
    this.session = new RaceSession({
      lapsToWin: settings.laps,
      randomSeed: game.generateRandomInt(1, 0x7fffffff),
      specialReports: {
        missile: this.weaponFor(game, "FV").report,
        tesla: this.weaponFor(game, "TTNK").report,
        prism: this.weaponFor(game, "SREF").report,
        guidedRocket: guidedRocketSound,
      },
      initialCredits: game.gameOpts.credits,
      respawnSeconds: settings.respawnSeconds,
      crateSeconds: settings.crateSeconds,
      repairDepots: this.track.repairDepots,
      surfaceAt: (x, y) => surfaceAtTrack(this.track!, x, y),
      checkpoints,
      spawns,
      itemSpawns: this.track.itemSpawns.map((point) => ({
        x: (point.rx + 0.5) * 256,
        y: (point.ry + 0.5) * 256,
      })),
      itemSpawnPool: raceCrateSpawnPool(this.track).map(p => ({ x: (p.rx + 0.5) * 256, y: (p.ry + 0.5) * 256 })),
      areAllied: (first, second) => {
        const a = combatants.find(p => p.name === first), b = combatants.find(p => p.name === second);
        return !!a && !!b && game.alliances.areAllied(a, b);
      },
      canMove: (x, y, toX, toY, radius) =>
        canMoveOnTrack(this.track!, x, y, toX, toY, radius),
      navigationTarget: this.navigator.target,
      dronePath: (from, to) => {
        const point = (p: { x: number; y: number }) => ({ rx: Math.floor(p.x / 256), ry: Math.floor(p.y / 256), facing: 0 });
        return tryFindTrackPath(this.track!, point(from), point(to))?.map(p => ({ x: (p.rx + .5) * 256, y: (p.ry + .5) * 256 })) ?? [];
      },
    });
    for (const player of combatants)
      game.mapShroudTrait?.getPlayerShroud(player)?.revealAll();
  }

  private spawnPlayer(
    game: RaceGame,
    player: GamePlayer,
    index: number,
  ): {
    playerName: string;
    spec: ReturnType<typeof resolveRaceVehicleName>["spec"];
    vehicleName: string;
    x: number;
    y: number;
    facing: number;
    weapon: RaceWeaponSpec;
  } {
    const start = this.track?.starts[index];
    if (!start) throw new Error(`Race start missing for ${player.name}`);
    const tile = game.map.tiles.getByMapCoords(start.rx, start.ry);
    if (!tile) throw new Error("Race spawn tile missing");
    const resolved = resolveRaceVehicleName(player.country?.name, (name) => {
      if (!game.rules.hasObject(name, ObjectType.Vehicle)) return false;
      if (game.art && game.art.hasObject(name, ObjectType.Vehicle) === false)
        return false;
      return true;
    });
    const vehicleName = resolved.vehicleName;
    const rules = game.rules.getObject(vehicleName, ObjectType.Vehicle);
    if (!rules.turret) throw new Error(`Race vehicle ${vehicleName} requires a rotating turret`);
    const weapon = this.weaponFor(game, vehicleName);
    const unit = game.createUnitForPlayer(
      game.rules.getObject(vehicleName, ObjectType.Vehicle),
      player,
    );
    if (!isRaceVehicle(unit))
      throw new Error(
        `Race vehicle ${vehicleName} lacks required driving traits`,
      );
    game.spawnObject(unit, tile);
    unit.unitOrderTrait.cancelAllTasks();
    unit.moveTrait.setDisabled(true);
    unit.attackTrait?.setDisabled(true);
    unit.invulnerableTrait.setActiveFor(999999, game.currentTick);
    this.vehicles.set(player.name, unit);
    this.lastTiles.set(player.name, unit.tile);
    return {
      playerName: player.name,
      spec: resolved.spec,
      vehicleName,
      x: unit.tile.rx * Coords.LEPTONS_PER_TILE + Coords.LEPTONS_PER_TILE / 2,
      y: unit.tile.ry * Coords.LEPTONS_PER_TILE + Coords.LEPTONS_PER_TILE / 2,
      facing: start.facing,
      weapon,
    };
  }

  private weaponFor(game: RaceGame, vehicleName: string): RaceWeaponSpec {
    const rules = game.rules.getObject(vehicleName, ObjectType.Vehicle);
    const name = rules.primary ?? rules.getWeaponAtIndex(0);
    if (!name) throw new Error(`Race vehicle ${vehicleName} has no primary weapon`);
    const weapon = game.rules.getWeapon(name);
    const art = game.art.getObject(vehicleName, ObjectType.Vehicle);
    const muzzle = rules.weaponCount ? art.getSpecialWeaponFlh(0) : art.primaryFireFlh;
    return raceWeaponFromRules(weapon, (game.rules.getProjectile(weapon.projectile).rot ?? 0) > 0, muzzle, vehicleName, art.turretOffset);
  }

  setInput(playerName: string, input: RaceInputState): void {
    this.session?.setInput(playerName, input);
  }

  getHash(): number {
    return this.session?.getHash() ?? 0;
  }

  debugGetState(): RaceSnapshot | undefined {
    return this.session?.snapshot();
  }

  private applyFinishFlags(game: RaceGame): void {
    if (!this.session) return;
    for (const player of game.playerList.getCombatants()) {
      player.defeated = player.name !== this.session.winnerName;
    }
  }

  private landAt(x: number, y: number): RaceLandKind {
    if (!this.track) throw new Error("Race terrain is not initialized");
    return landAtTrack(this.track, x, y, Coords.LEPTONS_PER_TILE);
  }

  private applyPose(game: RaceGame, playerName: string): void {
    const car = this.session?.getCar(playerName);
    const unit = this.vehicles.get(playerName);
    if (!car || car.retiredReason || !unit || unit.isDestroyed) return;
    const previous = this.lastTiles.get(playerName);
    unit.position.moveToLeptons({ x: car.x, y: car.y }, true);
    unit.direction = FacingUtil.fromMapCoords({
      angle: () => (car.facing * Math.PI) / 180,
    });
    const nextTile = unit.tile;
    if (
      previous &&
      nextTile &&
      (previous.rx !== nextTile.rx || previous.ry !== nextTile.ry)
    ) {
      game.map.tileOccupation.unoccupyTileRange(previous, unit);
      game.map.tileOccupation.occupyTileRange(nextTile, unit);
      game.map.technosByTile.updateObject(unit);
      this.lastTiles.set(playerName, nextTile);
    }
  }
}

export function emptyRaceInput(): RaceInputState {
  return { ...EMPTY_RACE_INPUT };
}
