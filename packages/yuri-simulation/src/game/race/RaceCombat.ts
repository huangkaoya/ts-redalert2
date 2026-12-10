import { EMPTY_RACE_INPUT, type RaceAttackRequest, type RaceCarState, type RaceDroneState, type RaceCheckpoint, type RaceEffectEvent, type RaceInputState, type RaceProjectile, type RaceSurface } from "./RaceTypes";
import type { RaceWeaponSpec } from "./RaceWeapons";
import { RACE_KILL_REWARD, RACE_GUIDED_ROCKET_DAMAGE, RACE_DRONE_HEALTH, RACE_DRONE_DAMAGE, RACE_DRONE_SPEED } from "./RaceBalance";

const radians = Math.PI / 180;
const angleDelta = (to: number, from: number): number => ((to - from + 540) % 360) - 180;
const active = (car: RaceCarState): boolean => !car.retiredReason && car.health > 0 && car.respawnTicks === 0 && car.finishedTick === undefined;
export type RaceCombatTarget = RaceCarState | RaceDroneState;
export const isRaceDrone = (target: RaceCombatTarget): target is RaceDroneState => "phase" in target;
const ownerOf = (target: RaceCombatTarget): string => isRaceDrone(target) ? target.owner : target.playerName;
const activeTarget = (target: RaceCombatTarget): boolean => isRaceDrone(target) ? target.health > 0 && target.phase === "hunting" : active(target);
const targetHeight = (target: RaceCombatTarget): number => target.z + (isRaceDrone(target) ? 40 : 110);
const life = (target: RaceCombatTarget): number => isRaceDrone(target) ? target.id : target.respawnSerial;
export interface RaceDroneNavigation {
  canMove(x: number, y: number, toX: number, toY: number, radius: number): boolean;
  path?(from: RaceCheckpoint, to: RaceCheckpoint): RaceCheckpoint[];
}

/** Aiming, independent drones, projectiles and damage all use the lockstep clock. */
export class RaceCombat {
  readonly projectiles: RaceProjectile[] = [];
  readonly events: RaceEffectEvent[] = [];
  readonly queued: RaceAttackRequest[] = [];
  readonly drones: RaceDroneState[] = [];
  nextId = 1;
  nextDroneId = 0;
  constructor(private readonly cars: RaceCarState[], private readonly surface: (x: number, y: number) => RaceSurface,
    readonly hostile: (owner: string, target: string) => boolean, private readonly navigation?: RaceDroneNavigation) {}

  targetAt(index: number): RaceCombatTarget | undefined { return index < 8 ? this.cars[index] : this.drones.find(drone => drone.id === index - 8); }
  targetIndex(target: RaceCombatTarget): number { return isRaceDrone(target) ? target.id + 8 : this.cars.indexOf(target); }
  canTarget(owner: string, target: RaceCombatTarget): boolean { return activeTarget(target) && this.hostile(owner, ownerOf(target)); }
  infested(car: RaceCarState): boolean { return this.drones.some(drone => drone.phase === "attached" && drone.target === this.cars.indexOf(car)); }
  cleanse(car: RaceCarState): void {
    for (let i = this.drones.length - 1; i >= 0; i--) if (this.drones[i].phase === "attached" && this.drones[i].target === this.cars.indexOf(car)) this.drones.splice(i, 1);
  }
  retirePlayer(car: RaceCarState): void {
    this.cleanse(car);
    for (const list of [this.drones, this.projectiles, this.queued])
      for (let i = list.length - 1; i >= 0; i--)
        if (list[i].owner === car.playerName) list.splice(i, 1);
  }
  emit(tick: number, car: RaceCarState, type: RaceEffectEvent["type"], kind: RaceEffectEvent["kind"] = "shell", target = { x: car.x, y: car.y, z: car.z + 150 }, sound = "", detail = ""): void {
    if (!this.cars.includes(car)) return; // AI trajectory probes cannot emit real effects.
    this.events.push({ id: this.nextId++, tick, owner: car.playerName, type, kind,
      x: car.x, y: car.y, z: car.z + 150, tx: target.x, ty: target.y, tz: target.z, sound, detail });
  }
  queueAttack(tick: number, car: RaceCarState, weapon: RaceWeaponSpec, slow = 0, stun = 0, shots = 1): boolean {
    if (this.queued.some(request => request.owner === car.playerName)) return false;
    const target = this.acquire(car, car.targetIndex, weapon.range);
    if (!target) return false;
    this.queued.push({ owner: car.playerName, targetIndex: this.targetIndex(target), weapon, slow, stun, remaining: shots, delay: 0, expires: tick + 45 });
    return true;
  }
  private nearestEnemy(car: RaceCarState, available: (other: RaceCarState) => boolean = () => true): RaceCarState | undefined {
    let best: RaceCarState | undefined, distance = Infinity;
    for (const other of this.cars) if (active(other) && !other.cloakTicks && this.hostile(car.playerName, other.playerName) && available(other)) {
      const d = Math.hypot(other.x - car.x, other.y - car.y);
      if (d < distance) { best = other; distance = d; }
    }
    return best;
  }
  launchLeaderStrike(tick: number, car: RaceCarState, leader: RaceCarState | undefined, sound: string): boolean {
    if (!leader || !active(leader) || !this.hostile(car.playerName, leader.playerName)) return false;
    this.launchLocked(tick, car, leader, leader.maxHealth, sound, "leaderStrike"); return true;
  }
  launchGuidedRocket(tick: number, car: RaceCarState, sound: string): boolean {
    const target = this.nearestEnemy(car);
    if (!target) return false;
    this.launchLocked(tick, car, target, RACE_GUIDED_ROCKET_DAMAGE, sound, "guidedRocket"); return true;
  }
  private launchLocked(tick: number, car: RaceCarState, target: RaceCombatTarget, damage: number, sound: string, mode: "leaderStrike" | "guidedRocket" | "weapon", slow = 0, stun = 0, speed = 470): void {
    const muzzle = this.muzzle(car), distance = Math.hypot(target.x - car.x, target.y - car.y);
    const duration = mode === "leaderStrike" ? Math.max(45, Math.min(105, Math.ceil(distance / 1000)))
      : mode === "guidedRocket" ? Math.max(18, Math.min(60, Math.ceil(distance / 1300))) : Math.max(2, Math.ceil(distance / speed));
    let ceiling = Math.max(muzzle.z, target.z) + (mode === "weapon" ? 200 : 2048);
    for (let i = 0; i <= 32; i++) {
      const ground = this.surface(car.x + (target.x - car.x) * i / 32, car.y + (target.y - car.y) * i / 32);
      ceiling = Math.max(ceiling, (ground.obstacleTop ?? ground.height) + (mode === "weapon" ? 100 : 1024));
    }
    const flight = { duration, age: 0, startZ: muzzle.z, ceiling, respawnSerial: life(target) };
    this.projectiles.push({ id: this.nextId++, owner: car.playerName, target: this.targetIndex(target), kind: "missile", ...muzzle,
      vx: 0, vy: 0, vz: 300, damage, speed, ticks: duration, slow, stun,
      ...(mode === "leaderStrike" ? { leaderStrike: flight } : { guidedStrike: { ...flight, item: mode === "guidedRocket" } }) });
    this.emit(tick, car, "shot", "missile", { x: target.x, y: target.y, z: targetHeight(target) }, sound, mode === "weapon" ? "" : mode);
    Object.assign(this.events[this.events.length - 1], muzzle);
  }
  launchDrone(tick: number, car: RaceCarState): boolean {
    const target = this.nearestEnemy(car, other => !this.infested(other) && other.repairPhase === "none");
    // Entity ids never recycle into a still-selected target in an input packet.
    if (!target || this.drones.length >= 48 || this.nextDroneId > 65526) return false;
    const angle = car.facing * radians;
    let start: RaceCheckpoint | undefined;
    for (const offset of [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const x = car.x + Math.cos(angle + offset) * 170, y = car.y + Math.sin(angle + offset) * 170, floor = this.surface(x, y);
      if (floor.landable && !floor.water && !floor.boundary && floor.obstacleTop === undefined &&
          (!this.navigation || this.navigation.canMove(car.x, car.y, x, y, 55))) { start = { x, y }; break; }
    }
    if (!start) return false;
    this.drones.push({ id: this.nextDroneId++, owner: car.playerName, ...start, z: this.surface(start.x, start.y).height,
      facing: car.facing, health: RACE_DRONE_HEALTH, target: this.cars.indexOf(target), phase: "hunting", age: 0,
      biteTicks: 0, pathTicks: 0, path: [], cursor: 0 });
    this.emit(tick, car, "shot", "shell", { ...start, z: this.surface(start.x, start.y).height + 40 }, "TerrorDroneAttackCommand", "deathDrone");
    return true;
  }
  private updateDrones(tick: number): void {
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const drone = this.drones[i], owner = this.cars.find(car => car.playerName === drone.owner)!;
      if (drone.health <= 0) { this.drones.splice(i, 1); continue; }
      drone.age++;
      let target = this.cars[drone.target];
      if (drone.phase === "attached") {
        // Resetting changes position, not infestation. Destruction ends this life.
        if (!target || target.health <= 0 || target.finishedTick !== undefined || !this.hostile(drone.owner, target.playerName) ||
            target.respawnTicks > 0 && target.wreckReason !== "reset") { this.drones.splice(i, 1); continue; }
        drone.x = target.x; drone.y = target.y; drone.z = target.z;
        if (++drone.biteTicks >= 15) {
          drone.biteTicks = 0;
          this.damage(tick, drone.owner, target, RACE_DRONE_DAMAGE, 0, 0, true);
          if (!target.shieldTicks) this.emit(tick, owner, "impact", "shell", { x: target.x, y: target.y, z: target.z + 130 }, "TerrorDroneAttack", "infestation");
        }
        continue;
      }
      if (drone.age > 45 * 15) { this.drones.splice(i, 1); continue; }
      drone.pathTicks--;
      if (drone.pathTicks <= 0 || !target || !active(target) || this.infested(target) || target.cloakTicks) {
        target = this.nearestEnemy({ ...owner, x: drone.x, y: drone.y }, other => !this.infested(other) && other.repairPhase === "none");
        drone.target = target ? this.cars.indexOf(target) : -1;
        drone.pathTicks = 15 + drone.id % 5; drone.path = []; drone.cursor = 0;
        if (target) drone.path = this.navigation?.path?.(drone, target) ?? [{ x: target.x, y: target.y }];
      }
      if (!target || !active(target)) continue;
      if (Math.hypot(target.x - drone.x, target.y - drone.y) < 195 && Math.abs(target.z - drone.z) < 135 && drone.age >= 12 &&
          !target.shieldTicks && !this.infested(target) && target.repairPhase === "none") {
        drone.phase = "attached"; drone.path = []; drone.biteTicks = 0;
        this.emit(tick, owner, "impact", "shell", { x: target.x, y: target.y, z: target.z + 80 }, "TerrorDroneAttack", "droneAttach"); continue;
      }
      let budget = RACE_DRONE_SPEED;
      while (budget > 0 && drone.cursor < drone.path.length) {
        const point = drone.path[drone.cursor], dx = point.x - drone.x, dy = point.y - drone.y, length = Math.hypot(dx, dy);
        if (length < 8) { drone.cursor++; continue; }
        const step = Math.min(24, budget, length), x = drone.x + dx / length * step, y = drone.y + dy / length * step, floor = this.surface(x, y);
        if (floor.water || floor.boundary || !floor.landable || floor.obstacleTop !== undefined ||
            this.navigation && !this.navigation.canMove(drone.x, drone.y, x, y, 55)) { drone.pathTicks = 0; break; }
        drone.facing = Math.round(Math.atan2(dy, dx) / radians * 256) / 256;
        drone.x = Math.round(x * 256) / 256; drone.y = Math.round(y * 256) / 256; drone.z = floor.height; budget -= step;
      }
    }
  }
  update(tick: number, inputs: ReadonlyMap<string, RaceInputState>): void {
    for (let i = this.events.length - 1; i >= 0; i--) if (this.events[i].tick < tick - (this.events[i].type === "kill" ? 180 : 60)) this.events.splice(i, 1);
    this.updateDrones(tick);
    for (let i = this.queued.length - 1; i >= 0; i--) {
      const request = this.queued[i], owner = this.cars.find(car => car.playerName === request.owner);
      if (!owner || !active(owner) || request.expires < tick || !request.remaining) this.queued.splice(i, 1);
      else if (request.delay > 0) request.delay--;
    }
    for (const car of this.cars) {
      if (car.fireCooldown > 0) car.fireCooldown--;
      if (!active(car)) { car.targetIndex = -1; continue; }
      const input = inputs.get(car.playerName) ?? EMPTY_RACE_INPUT, request = this.queued.find(request => request.owner === car.playerName), weapon = request?.weapon ?? car.weapon;
      const target = this.acquire(car, request?.targetIndex ?? input.targetIndex, weapon.range);
      car.targetIndex = target ? this.targetIndex(target) : -1;
      const desired = target ? Math.atan2(target.y - car.y, target.x - car.x) / radians : car.facing;
      car.turretFacing = ((car.turretFacing + Math.max(-14, Math.min(14, angleDelta(desired, car.turretFacing)))) + 360) % 360;
      car.turretFacing = Math.round(car.turretFacing * 256) / 256;
      if (target && (request ? !request.delay : input.fire && !car.fireCooldown) && !car.stunTicks && car.repairPhase === "none" &&
          Math.abs(angleDelta(desired, car.turretFacing)) < 8 && this.lineClear(car, target)) {
        this.launch(tick, car, target, weapon, request?.slow, request?.stun); car.fireCooldown = car.weapon.cooldown;
        if (request) { request.remaining--; request.delay = 4; }
      }
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const shot = this.projectiles[i], target = this.targetAt(shot.target), strike = shot.leaderStrike ?? shot.guidedStrike;
      if (strike) {
        if (!target || !activeTarget(target) || life(target) !== strike.respawnSerial || !this.hostile(shot.owner, ownerOf(target))) { this.projectiles.splice(i, 1); continue; }
        const remaining = Math.max(1, strike.duration - strike.age); strike.age++;
        const progress = strike.age / strike.duration;
        shot.vx = (target.x - shot.x) / remaining; shot.vy = (target.y - shot.y) / remaining;
        const altitude = strike.startZ * (1 - progress) + targetHeight(target) * progress + Math.sin(Math.PI * progress) * (strike.ceiling - Math.min(strike.startZ, target.z));
        shot.vz = altitude - shot.z; shot.x += shot.vx; shot.y += shot.vy; shot.z = altitude; shot.ticks--;
        if (!shot.ticks) {
          this.damage(tick, shot.owner, target, shot.damage, shot.slow, shot.stun);
          this.emit(tick, this.cars.find(car => car.playerName === shot.owner)!, "impact", shot.leaderStrike ? "blast" : "missile", shot, "", shot.leaderStrike ? "leaderStrike" : shot.guidedStrike?.item ? "guidedRocket" : "");
          this.projectiles.splice(i, 1);
        }
        continue;
      }
      if (shot.kind === "missile" && target && this.canTarget(shot.owner, target)) {
        const desired = Math.atan2(target.y - shot.y, target.x - shot.x) / radians, heading = Math.atan2(shot.vy, shot.vx) / radians;
        const angle = (heading + Math.max(-18, Math.min(18, angleDelta(desired, heading)))) * radians;
        shot.vx = Math.cos(angle) * shot.speed; shot.vy = Math.sin(angle) * shot.speed; shot.vz = Math.max(-120, Math.min(120, targetHeight(target) - shot.z));
      }
      const steps = Math.max(1, Math.ceil(Math.hypot(shot.vx, shot.vy, shot.vz) / 32));
      let impact = false;
      for (let step = 0; step < steps && !impact; step++) {
        shot.x += shot.vx / steps; shot.y += shot.vy / steps; shot.z += shot.vz / steps;
        const surface = this.surface(shot.x, shot.y);
        impact = surface.boundary || shot.z <= surface.height || (surface.obstacleTop !== undefined && shot.z <= surface.obstacleTop);
        if (!impact) {
          const victim = [...this.cars, ...this.drones].find(other => this.canTarget(shot.owner, other) && Math.hypot(other.x - shot.x, other.y - shot.y) < (isRaceDrone(other) ? 95 : 130) &&
            shot.z >= other.z - 20 && shot.z <= other.z + (isRaceDrone(other) ? 110 : 240));
          if (victim) { this.damage(tick, shot.owner, victim, shot.damage, shot.slow, shot.stun); impact = true; }
        }
      }
      shot.ticks--;
      if (impact || shot.ticks <= 0) {
        if (impact) this.emit(tick, this.cars.find(car => car.playerName === shot.owner)!, "impact", shot.kind, shot);
        this.projectiles.splice(i, 1);
      }
    }
  }
  acquire(car: RaceCarState, selected: number, range = car.weapon.range): RaceCombatTarget | undefined {
    const eligible = (other: RaceCombatTarget) => this.canTarget(car.playerName, other) && (isRaceDrone(other) || !other.cloakTicks) && Math.hypot(other.x - car.x, other.y - car.y) <= range;
    const chosen = this.targetAt(selected);
    if (chosen && eligible(chosen) && this.lineClear(car, chosen)) return chosen;
    let best: RaceCombatTarget | undefined, score = Infinity;
    for (const other of [...this.cars, ...this.drones]) if (eligible(other)) {
      const distance = Math.hypot(other.x - car.x, other.y - car.y);
      if (distance < score && this.lineClear(car, other)) { best = other; score = distance; }
    }
    return best;
  }
  launch(tick: number, car: RaceCarState, target: RaceCombatTarget, weapon: RaceWeaponSpec, slow = 0, stun = 0): void {
    if (!this.canTarget(car.playerName, target) || !this.lineClear(car, target)) return;
    if (weapon.guaranteed && weapon.kind === "missile") { this.launchLocked(tick, car, target, weapon.damage, weapon.report, "weapon", slow, stun, weapon.speed); return; }
    const muzzle = this.muzzle(car), distance = Math.hypot(target.x - muzzle.x, target.y - muzzle.y), travel = weapon.kind === "shell" ? distance / weapon.speed : 0;
    const dx = target.x + (isRaceDrone(target) ? 0 : target.velX) * travel - muzzle.x, dy = target.y + (isRaceDrone(target) ? 0 : target.velY) * travel - muzzle.y;
    const noise = ((Math.imul(this.nextId, 1103515245) >>> 8) & 1023) / 511.5 - 1, angle = Math.atan2(dy, dx) + noise * (weapon.spread ?? 0);
    this.emit(tick, car, "shot", weapon.kind, { x: target.x, y: target.y, z: targetHeight(target) }, weapon.report);
    Object.assign(this.events[this.events.length - 1], muzzle);
    if (weapon.guaranteed || weapon.kind === "tesla" || weapon.kind === "prism") {
      this.damage(tick, car.playerName, target, weapon.damage, slow, stun);
      this.emit(tick, car, "impact", weapon.kind, { x: target.x, y: target.y, z: targetHeight(target) });
    } else this.projectiles.push({ id: this.nextId++, owner: car.playerName, target: this.targetIndex(target), kind: weapon.kind, ...muzzle,
      vx: Math.cos(angle) * weapon.speed, vy: Math.sin(angle) * weapon.speed, vz: (targetHeight(target) - muzzle.z) / Math.max(1, distance / weapon.speed),
      damage: weapon.damage, speed: weapon.speed, ticks: Math.ceil(weapon.range / weapon.speed) + 8, slow, stun });
  }
  private damage(tick: number, ownerName: string, target: RaceCombatTarget, amount: number, slow: number, stun: number, infestation = false): void {
    if (!this.hostile(ownerName, ownerOf(target))) return;
    if (isRaceDrone(target)) {
      if (!activeTarget(target)) return;
      target.health = Math.max(0, target.health - amount);
      if (!target.health) {
        this.emit(tick, this.cars.find(car => car.playerName === ownerName)!, "impact", "blast", { x: target.x, y: target.y, z: target.z + 40 }, "TerrorDroneDie", "droneDestroyed");
        this.events[this.events.length - 1].droneId = target.id;
      }
      return;
    }
    if (target.retiredReason || target.health <= 0 || target.finishedTick !== undefined || target.shieldTicks || !active(target) && !(infestation && target.wreckReason === "reset")) return;
    target.health = Math.max(0, target.health - amount); target.slowTicks = Math.max(target.slowTicks, slow); target.stunTicks = Math.max(target.stunTicks, stun);
    if (target.health === 0) {
      const owner = this.cars.find(car => car.playerName === ownerName)!; owner.credits += RACE_KILL_REWARD;
      owner.kills++;
      this.emit(tick, owner, "kill", "blast", { x: target.x, y: target.y, z: target.z }, "", target.playerName);
    }
  }
  private lineClear(from: RaceCarState, to: RaceCombatTarget): boolean {
    const start = this.muzzle(from), steps = Math.ceil(Math.hypot(to.x - start.x, to.y - start.y) / 48);
    for (let step = 1; step < steps; step++) {
      const t = step / steps, surface = this.surface(start.x + (to.x - start.x) * t, start.y + (to.y - start.y) * t), z = start.z + (targetHeight(to) - start.z) * t;
      if (surface.boundary || z <= surface.height || (surface.obstacleTop !== undefined && z <= surface.obstacleTop)) return false;
    }
    return true;
  }
  private muzzle(car: RaceCarState): { x: number; y: number; z: number } {
    const flh = car.weapon.muzzle ?? { forward: 160, lateral: 0, vertical: 150 }, cosine = Math.cos(car.turretFacing * radians), sine = Math.sin(car.turretFacing * radians), offset = car.weapon.turretOffset ?? 0;
    return { x: car.x + Math.cos(car.facing * radians) * offset + cosine * flh.forward - sine * flh.lateral,
      y: car.y + Math.sin(car.facing * radians) * offset + sine * flh.forward + cosine * flh.lateral, z: car.z + flh.vertical };
  }
}
