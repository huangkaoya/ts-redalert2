import {
  ALL_RACE_ITEMS,
  RACE_ITEM_DURATION_TICKS,
  RACE_ITEM_LABEL,
  RACE_SKILL_LABEL,
  type RaceCarSpec,
  type RaceItemId,
} from "./RaceCatalog";
import {
  EMPTY_RACE_INPUT,
  type RaceCarState,
  type RaceCheckpoint,
  type RaceHazard,
  type RaceInputState,
  type RaceItemPickup,
  type RaceSnapshot,
  type RaceSurface,
  type RaceRepairDepot,
} from "./RaceTypes";
import { RACE_COUNTDOWN_TICKS } from "./RaceTime";
import { RaceCombat } from "./RaceCombat";
import type { RaceWeaponSpec } from "./RaceWeapons";
import { RACE_REPAIR_COST, RACE_CHECKPOINT_REWARD, raceVehicleBalance, raceStability } from "./RaceBalance";

const LEPTONS = 256;
const ITEM_RADIUS = 280;
const CHECKPOINT_RADIUS = 640;
const CAR_RADIUS = 96;
const BRAKE_FORCE = 1.65;
const DRIFT_BRAKE_FORCE = 0.65;

export type RaceLandKind = "track" | "shoulder" | "off" | "forest" | "blocked";

export interface RaceSpawn {
  playerName: string;
  spec: RaceCarSpec;
  vehicleName: string;
  x: number;
  y: number;
  facing: number;
  weapon?: RaceWeaponSpec;
}

export interface RaceSessionConfig {
  lapsToWin: number;
  checkpoints: RaceCheckpoint[];
  spawns: RaceSpawn[];
  itemSpawns: RaceCheckpoint[];
  itemSpawnPool?: RaceCheckpoint[];
  randomSeed?: number;
  specialReports?: Partial<Record<"missile" | "tesla" | "prism" | "guidedRocket", string>>;
  dronePath?: (from: RaceCheckpoint, to: RaceCheckpoint) => RaceCheckpoint[];
  areAllied?: (first: string, second: string) => boolean;
  surfaceAt: (x: number, y: number) => RaceSurface;
  repairDepots?: RaceRepairDepot[];
  initialCredits?: number;
  respawnSeconds?: number;
  crateSeconds?: number;
  canMove: (
    x: number,
    y: number,
    toX: number,
    toY: number,
    radius: number,
  ) => boolean;
  navigationTarget?: (car: RaceCarState) => RaceCheckpoint | "reset";
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function wrapDeg(value: number): number {
  return ((value % 360) + 360) % 360;
}

function degCos(deg: number): number {
  return Math.round(Math.cos((deg * Math.PI) / 180) * 1024);
}

function degSin(deg: number): number {
  return Math.round(Math.sin((deg * Math.PI) / 180) * 1024);
}

function dist2(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export class RaceSession {
  readonly lapsToWin: number;
  readonly checkpoints: RaceCheckpoint[];
  tick = 0;
  countdown = RACE_COUNTDOWN_TICKS;
  finished = false;
  winnerName: string | undefined;
  message: string | undefined;
  readonly cars: RaceCarState[] = [];
  readonly items: RaceItemPickup[] = [];
  readonly hazards: RaceHazard[] = [];
  readonly combat: RaceCombat;
  private randomState: number;
  private readonly inputs = new Map<string, RaceInputState>();
  private nextItemId = 1;
  private movementTrace: RaceCheckpoint[] | undefined;

  constructor(private readonly config: RaceSessionConfig) {
    if (!config.checkpoints.length || !config.spawns.length)
      throw new Error("A race needs checkpoints and drivers");
    if (!Number.isInteger(config.lapsToWin) || config.lapsToWin < 1)
      throw new Error("Race lap count must be a positive integer");
    this.lapsToWin = config.lapsToWin;
    this.checkpoints = config.checkpoints;
    this.randomState = (config.randomSeed ?? 0x72a2b951) >>> 0 || 1;
    for (const spawn of config.spawns) {
      const balance = raceVehicleBalance(spawn.vehicleName);
      this.cars.push({
        playerName: spawn.playerName,
        vehicleName: spawn.vehicleName,
        weapon: spawn.weapon ?? { kind: spawn.spec.weaponKind, damage: balance.damage, range: balance.range * 256, cooldown: balance.cooldown, speed: balance.projectileSpeed, guaranteed: balance.guaranteed, spread: balance.spread, report: "" },
        turretFacing: wrapDeg(spawn.facing),
        targetIndex: -1,
        fireCooldown: 0,
        skill: spawn.spec.skill,
        skillMax: spawn.spec.skillTicks,
        skillCharge: spawn.spec.skillTicks,
        mass: spawn.spec.mass,
        accel: spawn.spec.accel,
        maxSpeed: spawn.spec.maxSpeed,
        turnRate: spawn.spec.turnRate,
        x: spawn.x,
        y: spawn.y,
        facing: wrapDeg(spawn.facing),
        velX: 0,
        velY: 0,
        z: config.surfaceAt(spawn.x, spawn.y).height,
        velZ: 0,
        airborne: false,
        roll: 0,
        pitch: 0,
        rollVelocity: 0,
        pitchVelocity: 0,
        lastSlope: 0,
        respawnTicks: 0,
        respawnSerial: 0,
        respawnX: spawn.x,
        respawnY: spawn.y,
        respawnFacing: spawn.facing,
        wreckReason: "none",
        credits: config.initialCredits ?? 10000,
        repairDepotId: -1,
        repairTicks: 0,
        repairPhase: "none",
        health: balance.health,
        maxHealth: balance.health,
        kills: 0,
        retiredReason: undefined,
        drifting: false,
        driftCharge: 0,
        inventory: Array.from({ length: 6 }, () => undefined),
        selectedItemSlot: 0,
        nextCheckpoint: 0,
        lap: 0,
        finishedTick: undefined,
        stunTicks: 0,
        nitroTicks: 0,
        shieldTicks: 0,
        cloakTicks: 0,
        slowTicks: 0,
        invertSteerTicks: 0,
        oilTicks: 0,
      });
    }
    this.combat = new RaceCombat(this.cars, config.surfaceAt, (a, b) => this.isHostile(a, b), { canMove: config.canMove, path: config.dronePath });
    for (const point of config.itemSpawns) {
      const spawn = this.randomCratePosition(point);
      this.items.push({
        id: this.nextItemId++,
        x: spawn.x,
        y: spawn.y,
        kind: ALL_RACE_ITEMS[this.random(ALL_RACE_ITEMS.length)],
        cooldown: 0,
        collectedTick: -1,
        collectedBy: undefined,
      });
    }
  }

  isHostile(first: string, second: string): boolean {
    return first !== second && !this.config.areAllied?.(first, second);
  }

  /** Keep standings for the existing score screen, release gameplay-only data. */
  dispose(): void {
    this.inputs.clear();
    this.config.itemSpawnPool = undefined;
    this.config.navigationTarget = undefined;
  }

  private random(limit: number): number {
    this.randomState ^= this.randomState << 13;
    this.randomState ^= this.randomState >>> 17;
    this.randomState ^= this.randomState << 5;
    return (this.randomState >>> 0) % limit;
  }

  private randomCratePosition(previous: RaceCheckpoint): RaceCheckpoint {
    const pool = this.config.itemSpawnPool ?? this.config.itemSpawns;
    const available = pool.filter(candidate => !this.items.some(item => item !== previous && item.cooldown === 0 &&
      Math.hypot(item.x - candidate.x, item.y - candidate.y) < 500));
    if (!available.length) throw new Error("Race crate spawn pool cannot accommodate separated pickups");
    const alternatives = available.filter(candidate => candidate.x !== previous.x || candidate.y !== previous.y);
    // A minimal one-site configuration can only reuse its one valid site; real maps have thousands.
    const choices = alternatives.length ? alternatives : available;
    return choices[this.random(choices.length)];
  }

  hasInput(playerName: string): boolean {
    return this.inputs.has(playerName);
  }

  setInput(playerName: string, input: RaceInputState): void {
    if (this.getCar(playerName)?.retiredReason) return;
    this.inputs.set(playerName, {
      steer: clamp(input.steer | 0, -127, 127),
      throttle: clamp(input.throttle | 0, 0, 127),
      brake: clamp(input.brake | 0, 0, 127),
      drift: Boolean(input.drift),
      useItem: Boolean(input.useItem),
      useSkill: Boolean(input.useSkill),
      reset: Boolean(input.reset),
      fire: Boolean(input.fire),
      itemSlot: clamp(input.itemSlot | 0, 0, 5),
      targetIndex: input.targetIndex === undefined ? -1 : clamp(input.targetIndex | 0, -1, 65534),
    });
  }

  getCar(playerName: string): RaceCarState | undefined {
    return this.cars.find((car) => car.playerName === playerName);
  }

  /** Applied from the player's synchronized exit flags, never from a socket callback. */
  retirePlayer(playerName: string, reason: "resigned" | "dropped"): boolean {
    const car = this.getCar(playerName);
    if (!car || this.finished || car.retiredReason) return false;
    car.retiredReason = reason;
    car.velX = car.velY = car.velZ = 0;
    car.respawnTicks = 0;
    car.repairPhase = "none";
    car.repairDepotId = -1;
    car.repairTicks = 0;
    car.targetIndex = -1;
    this.inputs.delete(playerName);
    this.combat.retirePlayer(car);
    for (let i = this.hazards.length - 1; i >= 0; i--)
      if (this.hazards[i].owner === playerName) this.hazards.splice(i, 1);
    return true;
  }

  standings(): RaceCarState[] {
    return [...this.cars].sort((left, right) => {
      if (left.finishedTick !== undefined && right.finishedTick !== undefined)
        return left.finishedTick - right.finishedTick;
      if (left.finishedTick !== undefined) return -1;
      if (right.finishedTick !== undefined) return 1;
      if (!!left.retiredReason !== !!right.retiredReason) return left.retiredReason ? 1 : -1;
      if (left.lap !== right.lap) return right.lap - left.lap;
      if (left.nextCheckpoint !== right.nextCheckpoint)
        return right.nextCheckpoint - left.nextCheckpoint;
      const leftTarget =
        this.checkpoints[left.nextCheckpoint] ?? this.checkpoints[0];
      const rightTarget =
        this.checkpoints[right.nextCheckpoint] ?? this.checkpoints[0];
      return (
        dist2(left.x, left.y, leftTarget.x, leftTarget.y) -
        dist2(right.x, right.y, rightTarget.x, rightTarget.y)
      );
    });
  }

  snapshot(): RaceSnapshot {
    return {
      tick: this.tick,
      countdown: this.countdown,
      lapsToWin: this.lapsToWin,
      finished: this.finished,
      winnerName: this.winnerName,
      cars: this.cars.map((car) => ({ ...car, inventory: [...car.inventory], weapon: { ...car.weapon, muzzle: car.weapon.muzzle && { ...car.weapon.muzzle } } })),
      items: this.items.map((item) => ({ ...item })),
      hazards: this.hazards.map((hazard) => ({ ...hazard })),
      projectiles: this.combat.projectiles.map(shot => ({ ...shot, leaderStrike: shot.leaderStrike && { ...shot.leaderStrike }, guidedStrike: shot.guidedStrike && { ...shot.guidedStrike } })),
      drones: this.combat.drones.map(drone => ({ ...drone, path: drone.path.map(point => ({ ...point })) })),
      events: this.combat.events.map(event => ({ ...event })),
      message: this.message,
    };
  }

  getHash(): number {
    let hash = 2166136261;
    const feed = (value: number) => {
      hash ^= value | 0;
      hash = Math.imul(hash, 16777619);
    };
    feed(this.tick);
    feed(this.countdown);
    feed(this.lapsToWin);
    feed(this.config.respawnSeconds ?? 3);
    feed(this.config.crateSeconds ?? 6);
    const feedText = (text: string) => {
      for (let index = 0; index < text.length; index++)
        feed(text.charCodeAt(index));
      feed(0);
    };
    feed(Number(this.finished));
    feedText(this.winnerName ?? "");
    const feedValue = (value: unknown): void => {
      if (typeof value === "number") feed(Math.round(value * 256));
      else if (typeof value === "string") feedText(value);
      else if (Array.isArray(value)) { feed(value.length); value.forEach(feedValue); }
      else if (value && typeof value === "object") Object.values(value).forEach(feedValue);
      else feed(value === undefined ? -1 : Number(value));
    };
    this.cars.forEach(feedValue);
    feed(this.randomState);
    feed(this.combat.nextId);
    feed(this.combat.nextDroneId);
    feedValue(this.combat.drones);
    feedValue(this.combat.projectiles);
    feedValue(this.combat.events);
    feedValue(this.combat.queued);
    for (const item of this.items) {
      feed(item.id);
      feed(item.x);
      feed(item.y);
      feedText(item.kind);
      feed(item.cooldown);
      feed(item.collectedTick);
      feedText(item.collectedBy ?? "");
    }
    for (const hazard of this.hazards) {
      feed(hazard.x);
      feed(hazard.y);
      feed(hazard.ticks);
      feedText(hazard.owner);
    }
    return hash | 0;
  }

  step(landAt: (x: number, y: number) => RaceLandKind): void {
    if (this.finished) return;
    this.message = undefined;
    const remaining = this.cars.filter(car => !car.retiredReason);
    if (remaining.length <= 1 && this.cars.some(car => car.retiredReason)) {
      this.finished = true;
      this.winnerName = remaining[0]?.playerName;
      this.message = remaining.length ? `${this.winnerName} 获胜：其他车手已退赛` : "所有车手已退赛";
      this.inputs.clear();
      return;
    }
    if (this.countdown > 0) {
      this.countdown -= 1;
      this.inputs.clear();
      this.tick += 1;
      return;
    }
    for (const car of this.cars) {
      if (car.finishedTick !== undefined || car.retiredReason) continue;
      const input = this.inputs.get(car.playerName) ?? EMPTY_RACE_INPUT;
      car.selectedItemSlot = input.itemSlot;
      if (car.health <= 0 && (car.wreckReason === "none" || car.wreckReason === "reset"))
        this.wreck(car, "destroyed");
      if (car.respawnTicks > 0) {
        this.tickWreck(car);
        continue;
      }
      if (input.reset) {
        this.wreck(car, "reset");
        continue;
      }
      if (this.repairCar(car, input)) continue;
      const trace = [{ x: car.x, y: car.y }];
      this.movementTrace = trace;
      this.driveCar(car, input, landAt);
      if (car.wreckReason === "none") {
        if (input.useItem) this.useItem(car);
        if (input.useSkill) this.useSkill(car);
      }
      this.movementTrace = undefined;
      if (!car.airborne && car.wreckReason === "none")
        this.advanceCheckpoint(car, trace);
    }
    this.resolveCarCollisions();
    this.combat.update(this.tick, this.inputs);
    for (const car of this.cars) if (!car.retiredReason && car.health <= 0 && (car.wreckReason === "none" || car.wreckReason === "reset")) this.wreck(car, "destroyed");
    this.collectItems();
    this.tickStatuses();
    this.inputs.clear();
    this.tick += 1;
    const winner = this.standings().find(
      (car) => car.finishedTick !== undefined,
    );
    if (winner) {
      this.finished = true;
      this.winnerName = winner.playerName;
      this.message = `${winner.playerName} 率先完成 ${this.lapsToWin} 圈，获得胜利`;
    }
  }

  aiInput(car: RaceCarState): RaceInputState {
    if (car.respawnTicks > 0 || car.airborne || car.repairPhase !== "none")
      return { ...EMPTY_RACE_INPUT };
    const target =
      this.config.navigationTarget?.(car) ??
      this.checkpoints[car.nextCheckpoint];
    if (target === "reset") return { ...EMPTY_RACE_INPUT, reset: true };
    if (!target) return { ...EMPTY_RACE_INPUT, throttle: 96 };
    const desired = wrapDeg(
      (Math.atan2(target.y - car.y, target.x - car.x) * 180) / Math.PI,
    );
    let delta = desired - car.facing;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const speed = Math.hypot(car.velX, car.velY);
    // Brake before the stopping distance reaches a bank/bridge edge, rather than
    // relying on the old impassable-water wall to keep the AI on the road.
    const stoppingDistance =
      speed * 2 + (speed * speed) / (2 * car.accel * BRAKE_FORCE);
    const lookAhead = Math.max(
      stoppingDistance,
      car.skill === "chronoDash" ? 4 * LEPTONS : 0,
    );
    const dx = speed > 20 ? car.velX / speed : degCos(car.facing) / 1024;
    const dy = speed > 20 ? car.velY / speed : degSin(car.facing) / 1024;
    let safeDistance = lookAhead;
    for (let distance = 24; distance <= lookAhead; distance += 24) {
      if (
        !this.canMove(
          car.x + dx * (distance - 24),
          car.y + dy * (distance - 24),
          car.x + dx * distance,
          car.y + dy * distance,
        )
      ) {
        safeDistance = distance - 24;
        break;
      }
    }
    const brakeForEdge = speed > 25 && safeDistance < stoppingDistance;
    const input: RaceInputState = {
      steer: clamp(Math.round(delta * 3), -127, 127),
      throttle:
        brakeForEdge || Math.abs(delta) > 60
          ? 0
          : Math.abs(delta) > 25
            ? 48
            : 110,
      brake: brakeForEdge || (Math.abs(delta) > 40 && speed > 60) ? 100 : 0,
      drift: false,
      reset: false,
      fire: true,
      targetIndex: -1,
      itemSlot: Math.max(0, car.inventory.findIndex(item => item !== undefined)),
      useItem: car.inventory.some(item => item !== undefined) && this.tick % 45 === 0,
      useSkill:
        car.skillCharge >= car.skillMax &&
        this.tick % 60 === 0 &&
        !brakeForEdge &&
        Math.abs(delta) < 15 &&
        (car.skill !== "chronoDash" || safeDistance >= 4 * LEPTONS),
    };
    // The AI slows in a straight line before turning into narrow bridges.
    // Combining both at speed is now a player-controlled drift, with less grip.
    if (input.brake && speed > 65) {
      input.throttle = 0;
      input.steer = 0;
    }
    if (!this.predictGrounded(car, input, target)) {
      input.throttle = 0;
      input.brake = speed > 8 ? 127 : 0;
      if (speed > 65) input.steer = 0;
      input.useItem = input.useSkill = false;
    }
    return input;
  }

  /** AI tests its steering arc with the same physics as players, before accelerating. */
  private predictGrounded(
    car: RaceCarState,
    input: RaceInputState,
    target: RaceCheckpoint,
  ): boolean {
    const predicted = { ...car },
      message = this.message,
      trace = this.movementTrace;
    this.movementTrace = undefined;
    let safe = true;
    for (let tick = 0; tick < 24; tick++) {
      const angle = wrapDeg(
        (Math.atan2(target.y - predicted.y, target.x - predicted.x) * 180) /
          Math.PI,
      );
      const delta = ((angle - predicted.facing + 540) % 360) - 180;
      const braking =
        (predicted.velX * degCos(predicted.facing)) / 1024 +
          (predicted.velY * degSin(predicted.facing)) / 1024 >
        16;
      this.driveCar(
        predicted,
        {
          ...input,
          steer: tick
            ? braking && Math.hypot(predicted.velX, predicted.velY) > 65
              ? 0
              : clamp(Math.round(delta * 3), -127, 127)
            : input.steer,
          throttle: tick ? 0 : input.throttle,
          brake: tick ? (braking ? 127 : 0) : input.brake,
        },
        () => "track",
      );
      if (tick === 0 && input.useSkill && car.skill === "chronoDash")
        this.moveCar(
          predicted,
          (degCos(predicted.facing) * LEPTONS * 4) / 1024,
          (degSin(predicted.facing) * LEPTONS * 4) / 1024,
        );
      if (tick === 0 && input.useItem && car.inventory[input.itemSlot] === "nitro")
        predicted.nitroTicks = RACE_ITEM_DURATION_TICKS.nitro;
      if (predicted.airborne || predicted.respawnTicks > 0) {
        safe = false;
        break;
      }
    }
    this.message = message;
    this.movementTrace = trace;
    return safe;
  }

  private canMove(x: number, y: number, toX: number, toY: number): boolean {
    return this.config.canMove(x, y, toX, toY, CAR_RADIUS);
  }

  private canStep(car: RaceCarState, x: number, y: number): boolean {
    if (!car.airborne && this.canMove(car.x, car.y, x, y)) return true;
    const center = this.config.surfaceAt(x, y);
    let overEdge = false;
    for (const [dx, dy] of [
      [0, 0],
      [96, 0],
      [-96, 0],
      [0, 96],
      [0, -96],
      [68, 68],
      [-68, 68],
      [68, -68],
      [-68, -68],
    ]) {
      const surface = this.config.surfaceAt(x + dx, y + dy);
      if (
        surface.boundary ||
        (surface.obstacleTop !== undefined && car.z < surface.obstacleTop)
      )
        return false;
      if (!surface.water && surface.height > car.z + (car.airborne ? 24 : 118))
        return false;
      if (!surface.landable && surface.obstacleTop === undefined)
        overEdge = true;
    }
    return (
      car.airborne ||
      center.landable ||
      overEdge ||
      center.water ||
      center.height < car.z - 30 ||
      (!center.landable && center.obstacleTop === undefined && !center.boundary)
    );
  }

  private moveTo(car: RaceCarState, x: number, y: number): void {
    const surface = this.config.surfaceAt(x, y);
    const delta = surface.height - car.z;
    if (!car.airborne) {
      if (!surface.landable || delta < -60) {
        car.airborne = true;
        car.velZ = Math.hypot(car.velX, car.velY) >= 120 ? 22 : 0;
      } else car.z = surface.height;
    }
    car.x = x;
    car.y = y;
    this.movementTrace?.push({ x, y });
  }

  private moveCar(car: RaceCarState, dx: number, dy: number): boolean {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 24));
    const sx = dx / steps,
      sy = dy / steps;
    let hit = false;
    for (let step = 0; step < steps; step++) {
      if (this.canStep(car, car.x + sx, car.y + sy)) {
        this.moveTo(car, car.x + sx, car.y + sy);
      } else {
        hit = true;
        // Sweep against actual obstacle heights, including while airborne.
        if (this.canStep(car, car.x + sx, car.y)) {
          this.moveTo(car, car.x + sx, car.y);
        }
        if (this.canStep(car, car.x, car.y + sy)) {
          this.moveTo(car, car.x, car.y + sy);
        }
      }
    }
    car.x = Math.round(car.x * 256) / 256;
    car.y = Math.round(car.y * 256) / 256;
    return hit;
  }

  private driveCar(
    car: RaceCarState,
    input: RaceInputState,
    landAt: (x: number, y: number) => RaceLandKind,
  ): void {
    const driftInput = input.brake > 0 && Math.abs(input.steer) > 20;
    for (const key of [
      "stunTicks",
      "nitroTicks",
      "shieldTicks",
      "cloakTicks",
      "slowTicks",
      "invertSteerTicks",
      "oilTicks",
    ] as const)
      car[key] = Math.max(0, car[key] - 1);
    if (car.stunTicks > 0 && !car.airborne) {
      car.velX = car.velY = 0;
      car.drifting = false;
      return;
    }
    if (car.airborne) {
      car.roll =
        Math.round(
          (car.roll +
            (driftInput ? (input.steer / 127) * 0.09 * raceStability(car.vehicleName).sway : -car.roll * 0.06)) *
            256,
        ) / 256;
      if (this.moveCar(car, car.velX, car.velY)) {
        car.velX *= 0.35;
        car.velY *= 0.35;
      }
      this.flyCar(car);
      return;
    }
    const land = landAt(car.x, car.y);
    const speed = Math.hypot(car.velX, car.velY);
    const movingForward =
      car.velX * degCos(car.facing) + car.velY * degSin(car.facing) > 0;
    const wasDrifting = car.drifting;
    car.drifting = driftInput && speed > 65 && movingForward;
    if (car.drifting) car.driftCharge = Math.min(60, car.driftCharge + 1);
    else if (wasDrifting) {
      if (car.driftCharge >= 10)
        car.nitroTicks = Math.max(
          car.nitroTicks,
          Math.min(24, Math.floor(car.driftCharge / 2)),
        );
      car.driftCharge = 0;
    }
    let steer = input.steer * (car.invertSteerTicks > 0 ? -1 : 1);
    if (car.oilTicks > 0) steer *= 0.65;
    const turn =
      ((steer * car.turnRate) / 127) *
      (car.drifting ? 1.15 : 0.85) *
      (1 - Math.min(0.5, (speed / car.maxSpeed) * 0.5));
    car.facing = Math.round(wrapDeg(car.facing + turn) * 256) / 256;
    const fx = degCos(car.facing) / 1024,
      fy = degSin(car.facing) / 1024;
    let forward = car.velX * fx + car.velY * fy;
    const previousForward = forward;
    let lateral = -car.velX * fy + car.velY * fx;
    const traction =
      land === "track" ? 1 : land === "shoulder" ? 0.82 : land === "forest" ? 0.5 : 0.68;
    lateral *= car.oilTicks > 0 ? 0.98 : car.drifting ? 0.95 : 0.65;
    forward +=
      (input.throttle / 127) *
      car.accel *
      (car.nitroTicks > 0 ? 1.65 : 1) *
      (car.slowTicks > 0 ? 0.55 : 1);
    if (input.brake > 0) {
      // Braking into a turn releases lateral grip while retaining enough
      // momentum for a controllable slide. Straight braking remains stronger.
      const braking =
        (input.brake / 127) *
        car.accel *
        (car.drifting ? DRIFT_BRAKE_FORCE : BRAKE_FORCE);
      if (forward > 16 || input.throttle > 0)
        forward = Math.max(0, forward - braking);
      else forward = Math.max(-car.maxSpeed * 0.3, forward - braking * 0.4);
    }
    forward *= input.throttle || input.brake ? 0.992 : 0.965;
    const cap =
      car.maxSpeed *
      traction *
      (car.nitroTicks > 0 ? 1.3 : 1) *
      (car.slowTicks > 0 ? 0.6 : 1);
    forward = clamp(forward, -cap * 0.3, cap);
    car.velX = Math.round((fx * forward - fy * lateral) * 256) / 256;
    car.velY = Math.round((fy * forward + fx * lateral) * 256) / 256;
    const oldZ = car.z;
    if (this.moveCar(car, car.velX, car.velY)) {
      if (car.shieldTicks <= 0 && speed > 90)
        car.health = Math.max(0, car.health - 4);
      car.velX *= 0.45;
      car.velY *= 0.45;
    }
    const slope = car.z - oldZ;
    if (!car.airborne && speed > 135 && car.lastSlope > 12 && slope < 3) {
      car.airborne = true;
      car.velZ = Math.min(65, car.lastSlope + 16);
    }
    car.lastSlope = slope;
    if (!car.airborne) {
      const stability = raceStability(car.vehicleName);
      const targetRoll = -turn * Math.PI / 180 * speed / 100 * (car.drifting ? 2.5 : 2) * stability.sway;
      const targetPitch = clamp((forward - previousForward) / car.accel, -2, 2) * -.08 * stability.sway;
      car.rollVelocity = Math.round((car.rollVelocity + (targetRoll - car.roll) * .22) * .7 * 4096) / 4096;
      car.pitchVelocity = Math.round((car.pitchVelocity + (targetPitch - car.pitch) * .22) * .7 * 4096) / 4096;
      car.roll = Math.round((car.roll + car.rollVelocity) * 4096) / 4096;
      car.pitch = Math.round((car.pitch + car.pitchVelocity) * 4096) / 4096;
      // A supported, parked cliff cap is safe. Only real dynamic lean at speed tips a car.
      if (speed > car.maxSpeed * .8 && Math.abs(car.roll) > stability.rollLimit) {
        this.wreck(car, "rollover"); return;
      }
    }
    if (car.airborne) this.flyCar(car);
  }

  private flyCar(car: RaceCarState): void {
    car.velZ -= 7;
    car.z = Math.round((car.z + car.velZ) * 256) / 256;
    car.pitch = Math.atan2(
      car.velZ,
      Math.max(40, Math.hypot(car.velX, car.velY)),
    );
    const surface = this.config.surfaceAt(car.x, car.y);
    if (car.z > surface.height) return;
    car.z = surface.height;
    if (surface.water) {
      this.wreck(car, "water");
      return;
    }
    const stability = raceStability(car.vehicleName);
    if (!surface.landable || Math.abs(car.roll) > stability.rollLimit || !stability.fallImmune && car.velZ < -stability.landingSpeed) {
      this.wreck(car, "rollover");
      return;
    }
    car.health = Math.max(
      0,
      car.health - (stability.fallImmune || car.shieldTicks ? 0 : Math.max(0, Math.round(-car.velZ - 55) * 3)),
    );
    car.velZ = 0;
    car.airborne = false;
    car.pitch = car.roll = car.rollVelocity = car.pitchVelocity = car.lastSlope = 0;
    if (car.health <= 0) this.wreck(car, "destroyed");
  }

  private wreck(car: RaceCarState, reason: RaceCarState["wreckReason"]): void {
    car.wreckReason = reason;
    this.combat.emit(this.tick, car, reason === "reset" ? "reset" : "wreck", "blast", undefined, "", reason);
    if (reason !== "reset") { car.health = 0; this.combat.cleanse(car); }
    car.respawnTicks = (this.config.respawnSeconds ?? 3) * 15;
    car.velX = car.velY = car.velZ = 0;
    car.airborne = car.drifting = false;
    car.repairPhase = "none";
    car.repairDepotId = -1;
    // Destruction is reported in the kill feed and the local respawn counter.
    if (reason !== "destroyed")
      this.message = `${car.playerName} ${reason === "reset" ? "请求复位" : reason === "water" ? "落水" : "翻车"}，即将返回最近通过的游标`;
  }

  private tickWreck(car: RaceCarState): void {
    car.respawnTicks--;
    if (car.wreckReason === "water") car.z -= 4;
    if (car.wreckReason === "water" || car.wreckReason === "rollover")
      car.roll += (Math.PI - car.roll) * 0.18;
    if (car.respawnTicks > 0) return;
    car.x = car.respawnX;
    car.y = car.respawnY;
    car.facing = car.respawnFacing;
    car.z = this.config.surfaceAt(car.x, car.y).height;
    car.velX =
      car.velY =
      car.velZ =
      car.roll =
      car.pitch =
      car.rollVelocity =
      car.pitchVelocity =
      car.lastSlope =
      car.driftCharge =
        0;
    if (car.wreckReason !== "reset") {
      car.health = car.maxHealth;
      car.inventory.fill(undefined);
    }
    car.airborne = false;
    car.wreckReason = "none";
    car.stunTicks =
      car.nitroTicks =
      car.cloakTicks =
      car.slowTicks =
      car.oilTicks =
      car.invertSteerTicks =
        0;
    car.shieldTicks = 30;
    car.respawnSerial++;
    car.turretFacing = car.facing;
    this.combat.emit(this.tick, car, "respawn");
  }

  private repairCar(car: RaceCarState, input: RaceInputState): boolean {
    if (car.repairPhase === "none") {
      if (
        car.airborne ||
        (!this.combat.infested(car) && (car.health >= car.maxHealth || car.credits < RACE_REPAIR_COST)) ||
        Math.hypot(car.velX, car.velY) > 30 ||
        input.throttle
      )
        return false;
      const depot = this.config.repairDepots?.find(
        (p) =>
          dist2(car.x, car.y, p.x, p.y) < 170 ** 2 &&
          !this.cars.some(
            (other) => other !== car && other.repairDepotId === p.id,
          ),
      );
      if (!depot) return false;
      this.combat.cleanse(car);
      car.repairDepotId = depot.id;
      car.repairPhase = "lifting";
      car.repairTicks = 0;
      car.velX = car.velY = 0;
      car.drifting = false;
      this.message = `${car.playerName} 进入维修厂：每点耐久消耗 $${RACE_REPAIR_COST}`;
      this.combat.emit(this.tick, car, "repair");
    }
    car.repairTicks++;
    if (car.repairPhase === "lifting" && car.repairTicks >= 15) {
      car.repairPhase = "repairing";
      car.repairTicks = 0;
    }
    if (car.repairPhase === "repairing") {
      const amount = Math.min(20, car.maxHealth - car.health, Math.floor(car.credits / RACE_REPAIR_COST));
      car.health += amount;
      car.credits -= amount * RACE_REPAIR_COST;
    }
    if (
      car.repairPhase !== "lowering" &&
      (input.throttle ||
        input.brake ||
        car.credits < RACE_REPAIR_COST ||
        car.health >= car.maxHealth)
    ) {
      car.repairPhase = "lowering";
      car.repairTicks = 0;
    }
    if (car.repairPhase === "lowering" && car.repairTicks >= 15) {
      car.repairPhase = "none";
      car.repairDepotId = -1;
    }
    return true;
  }

  private advanceCheckpoint(car: RaceCarState, trace: RaceCheckpoint[]): void {
    const target = this.checkpoints[car.nextCheckpoint];
    if (!target) return;
    // Test each actual swept segment, including wall slides, rather than a chord
    // that could pass through a checkpoint on the far side of an obstacle.
    let crossing: number | undefined =
      dist2(trace[0].x, trace[0].y, target.x, target.y) <=
      CHECKPOINT_RADIUS ** 2
        ? 0
        : undefined;
    const lengths = trace
      .slice(1)
      .map((point, index) =>
        Math.hypot(point.x - trace[index].x, point.y - trace[index].y),
      );
    const total = lengths.reduce((sum, length) => sum + length, 0);
    let traveled = 0;
    for (
      let index = 1;
      crossing === undefined && index < trace.length;
      index++
    ) {
      const previous = trace[index - 1],
        current = trace[index];
      const dx = current.x - previous.x,
        dy = current.y - previous.y,
        length = lengths[index - 1];
      const length2 = length * length;
      const projection = length2
        ? clamp(
            ((target.x - previous.x) * dx + (target.y - previous.y) * dy) /
              length2,
            0,
            1,
          )
        : 0;
      if (
        dist2(
          previous.x + dx * projection,
          previous.y + dy * projection,
          target.x,
          target.y,
        ) <=
        CHECKPOINT_RADIUS ** 2
      ) {
        const ox = previous.x - target.x,
          oy = previous.y - target.y;
        const b = 2 * (ox * dx + oy * dy);
        const fraction = length2
          ? clamp(
              (-b -
                Math.sqrt(
                  Math.max(
                    0,
                    b * b -
                      4 *
                        length2 *
                        (ox * ox + oy * oy - CHECKPOINT_RADIUS ** 2),
                  ),
                )) /
                (2 * length2),
              0,
              1,
            )
          : 0;
        crossing = total ? (traveled + fraction * length) / total : 0;
      }
      traveled += length;
    }
    if (crossing === undefined) return;
    car.respawnX = target.x;
    car.respawnY = target.y;
    car.respawnFacing = target.facing ?? car.facing;
    car.credits += RACE_CHECKPOINT_REWARD;
    car.nextCheckpoint += 1;
    this.combat.emit(this.tick, car, "checkpoint");
    this.message = `${car.playerName} 通过游标 ${car.nextCheckpoint}/${this.checkpoints.length}`;
    if (car.nextCheckpoint === this.checkpoints.length) {
      car.lap++;
      if (car.lap >= this.lapsToWin) car.finishedTick = this.tick + crossing;
      else car.nextCheckpoint = 0;
    }
  }

  private collectItems(): void {
    for (const item of this.items) {
      if (item.cooldown > 0) {
        item.cooldown -= 1;
        if (item.cooldown === 0) {
          Object.assign(item, this.randomCratePosition(item));
          item.kind = ALL_RACE_ITEMS[this.random(ALL_RACE_ITEMS.length)];
        }
        continue;
      }
      for (const car of this.cars) {
        if (
          car.retiredReason ||
          car.finishedTick !== undefined ||
          car.health <= 0 ||
          car.inventory.every(slot => slot !== undefined) ||
          car.airborne ||
          car.respawnTicks > 0 ||
          car.repairPhase !== "none"
        )
          continue;
        if (dist2(car.x, car.y, item.x, item.y) > ITEM_RADIUS * ITEM_RADIUS)
          continue;
        car.inventory[car.inventory.findIndex(slot => slot === undefined)] = item.kind;
        item.cooldown = (this.config.crateSeconds ?? 6) * 15;
        item.collectedTick = this.tick;
        item.collectedBy = car.playerName;
        this.message = `${car.playerName} 拾取 ${RACE_ITEM_LABEL[item.kind]}`;
        this.combat.emit(this.tick, car, "pickup", "shell", undefined, "", item.kind);
        break;
      }
    }
  }

  private useItem(car: RaceCarState): void {
    const item = car.inventory[car.selectedItemSlot];
    if (!item) return;
    if (item === "empNeedle" && !this.specialAttack(car, "tesla", 250, 8, 0, RACE_ITEM_DURATION_TICKS[item])) {
      this.message = `${car.playerName}：范围内没有可攻击目标或炮塔正在准备`;
      return;
    }
    if (item === "homingRocket" && !this.combat.launchLeaderStrike(this.tick, car, this.standings()[0], this.config.specialReports?.missile ?? "")) {
      this.message = `${car.playerName}：第一名是自己、盟友或正在重生，追踪弹已保留`;
      return;
    }
    if (item === "guidedRocket" && !this.combat.launchGuidedRocket(this.tick, car, this.config.specialReports?.guidedRocket ?? "")) {
      this.message = `${car.playerName}：没有可锁定敌车，制导火箭已保留`; return;
    }
    if (item === "deathDrone" && !this.combat.launchDrone(this.tick, car)) {
      this.message = `${car.playerName}：没有可追踪敌车或安全释放位置，致命蜘蛛已保留`; return;
    }
    car.inventory[car.selectedItemSlot] = undefined;
    this.combat.emit(this.tick, car, "item", "shell", undefined, "", item);
    if (item !== "guidedRocket") this.message = `${car.playerName} 使用 ${RACE_ITEM_LABEL[item]}`;
    if (item === "nitro") car.nitroTicks = RACE_ITEM_DURATION_TICKS[item];
    if (item === "repair") car.health = Math.min(car.maxHealth, car.health + 350);
    if (item === "ironCurtain")
      car.shieldTicks = Math.max(car.shieldTicks, RACE_ITEM_DURATION_TICKS[item]);
    if (item === "oilSlick") {
      car.oilTicks = 0;
      this.hazards.push({
        x: car.x - (degCos(car.facing) * 180) / 1024,
        y: car.y - (degSin(car.facing) * 180) / 1024,
        ticks: RACE_ITEM_DURATION_TICKS[item],
        owner: car.playerName,
      });
    }
  }

  private useSkill(car: RaceCarState): void {
    if (car.skillCharge < car.skillMax) return;
    const attack = car.skill === "rocketBarrage" ? { kind: "missile" as const, damage: 105, range: car.weapon.range / LEPTONS, slow: 20, stun: 0, shots: 3 }
      : car.skill === "prismBeam" ? { kind: "prism" as const, damage: 380, range: car.weapon.range / LEPTONS, slow: 28, stun: 0, shots: 1 }
      : car.skill === "teslaShock" ? { kind: "tesla" as const, damage: 400, range: car.weapon.range / LEPTONS, slow: 0, stun: 16, shots: 1 } : undefined;
    if (attack && !this.specialAttack(car, attack.kind, attack.damage, attack.range, attack.slow, attack.stun, attack.shots)) {
      this.message = `${car.playerName}：范围内没有可攻击目标或炮塔正在准备`;
      return;
    }
    car.skillCharge = 0;
    const effect = car.skill === "demoBlast" ? "blast" : car.skill === "toxinCloud" ? "toxin" : car.skill === "chaosField" ? "chaos" : car.weapon.kind;
    this.combat.emit(this.tick, car, "skill", effect, undefined, "", car.skill);
    this.message = `${car.playerName} 释放 ${RACE_SKILL_LABEL[car.skill]}`;
    if (car.skill === "chronoDash") {
      this.moveCar(
        car,
        (degCos(car.facing) * 4 * LEPTONS) / 1024,
        (degSin(car.facing) * 4 * LEPTONS) / 1024,
      );
    }
    if (car.skill === "armorPierce")
      car.nitroTicks = Math.max(car.nitroTicks, 24);
    if (car.skill === "mirageCloak")
      car.cloakTicks = Math.max(car.cloakTicks, 30);
    if (car.skill === "demoBlast") {
      for (const other of this.cars) {
        if (other.retiredReason || !this.isHostile(car.playerName, other.playerName) || other.cloakTicks > 0 || other.shieldTicks > 0 || other.respawnTicks > 0 || other.finishedTick !== undefined || other.health <= 0)
          continue;
        if (dist2(car.x, car.y, other.x, other.y) > 5 * LEPTONS * (5 * LEPTONS))
          continue;
        const dx = other.x - car.x;
        const dy = other.y - car.y;
        other.velX += dx / 8;
        other.velY += dy / 8;
        other.stunTicks = Math.max(other.stunTicks, 10);
      }
    }
    if (car.skill === "toxinCloud") {
      for (const other of this.cars) {
        if (other.retiredReason || !this.isHostile(car.playerName, other.playerName) || other.shieldTicks > 0 || other.respawnTicks > 0 || other.finishedTick !== undefined || other.health <= 0) continue;
        if (dist2(car.x, car.y, other.x, other.y) > 6 * LEPTONS * (6 * LEPTONS))
          continue;
        other.slowTicks = Math.max(other.slowTicks, 24);
      }
    }
    if (car.skill === "guerrillaNitro")
      car.nitroTicks = Math.max(car.nitroTicks, 28);
    if (car.skill === "chaosField") {
      for (const other of this.cars) {
        if (other.retiredReason || !this.isHostile(car.playerName, other.playerName) || other.shieldTicks > 0 || other.respawnTicks > 0 || other.finishedTick !== undefined || other.health <= 0) continue;
        if (dist2(car.x, car.y, other.x, other.y) > 7 * LEPTONS * (7 * LEPTONS))
          continue;
        other.invertSteerTicks = Math.max(other.invertSteerTicks, 24);
      }
    }
  }

  private specialAttack(car: RaceCarState, kind: "missile" | "tesla" | "prism", damage: number, range: number, slow = 0, stun = 0, shots = 1): boolean {
    return this.combat.queueAttack(this.tick, car, {
      kind, damage, range: range * LEPTONS, speed: kind === "missile" ? 420 : 640,
      guaranteed: true, cooldown: 12, report: this.config.specialReports?.[kind] ?? "",
    }, slow, stun, shots);
  }

  private resolveCarCollisions(): void {
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const left = this.cars[i];
        const right = this.cars[j];
        if (
          left.retiredReason ||
          right.retiredReason ||
          left.cloakTicks > 0 ||
          right.cloakTicks > 0 ||
          left.finishedTick !== undefined ||
          right.finishedTick !== undefined ||
          left.respawnTicks > 0 ||
          right.respawnTicks > 0 ||
          left.repairPhase !== "none" ||
          right.repairPhase !== "none" ||
          Math.abs(left.z - right.z) > 100
        )
          continue;
        const d2 = dist2(left.x, left.y, right.x, right.y);
        const min = CAR_RADIUS * 2;
        if (d2 >= min * min) continue;
        const dist = Math.sqrt(d2);
        const nx = dist ? (right.x - left.x) / dist : 1;
        const ny = dist ? (right.y - left.y) / dist : 0;
        const overlap = min - dist;
        const leftShare = right.mass / (left.mass + right.mass);
        const rightShare = left.mass / (left.mass + right.mass);
        this.moveCar(
          left,
          -nx * overlap * leftShare,
          -ny * overlap * leftShare,
        );
        this.moveCar(
          right,
          nx * overlap * rightShare,
          ny * overlap * rightShare,
        );
        const impulse = 18;
        left.velX -= nx * impulse * leftShare;
        left.velY -= ny * impulse * leftShare;
        right.velX += nx * impulse * rightShare;
        right.velY += ny * impulse * rightShare;
      }
    }
  }

  private tickStatuses(): void {
    for (const car of this.cars) {
      if (car.retiredReason) continue;
      if (car.skillCharge < car.skillMax) car.skillCharge += 1;
      for (const hazard of this.hazards) {
        if (
          hazard.ticks <= 0 ||
          !this.isHostile(hazard.owner, car.playerName) ||
          car.shieldTicks > 0
        )
          continue;
        if (
          dist2(car.x, car.y, hazard.x, hazard.y) <
          2 * LEPTONS * (2 * LEPTONS)
        )
          car.oilTicks = Math.max(car.oilTicks, 18);
      }
    }
    for (const hazard of this.hazards) hazard.ticks -= 1;
    for (let index = this.hazards.length - 1; index >= 0; index--) {
      if (this.hazards[index].ticks <= 0) this.hazards.splice(index, 1);
    }
  }
}

export { encodeRaceInput, decodeRaceInput } from "./RaceInputCodec";
