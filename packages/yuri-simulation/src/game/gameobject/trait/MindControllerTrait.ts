import type { MindControlGame, MindController, MindControlTarget, MindControlTargetFacts } from './MindControlTypes';
import type { IniFile } from '../../../data/IniFile';
import { Coords } from '../../Coords';
import { MindControlOverloadEvent } from '../../event/MindControlOverloadEvent';
import { readDefaultSparkSystem, type SparkBurst } from '../../particle/sparkSystem';
import { Warhead, type WarheadGame, type WarheadTarget } from '../../Warhead';
import type { WarheadRulesInstance } from '../../rules/WarheadRules';
import { BuildStatus } from '../BuildStatus';
import { isBunkeredVehicle } from '../tankBunker';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';

const OVERLOAD_FIRST_CHECK_FRAMES = 30;

const OVERLOAD_PIP_FRAMES = 10;
const OVERLOAD_SPARKS = 5;
/** Leptons either way on the ground, and above the controller. */
const OVERLOAD_SPARK_SPREAD = 200;
const OVERLOAD_SPARK_HEIGHT = 100;
const LEPTONS_PER_LEVEL = 104;

export type MindControllerTickGame = MindControlGame & Omit<WarheadGame, 'rules'> & {
  generateRandomInt(min: number, max: number): number;
  rules: WarheadGame['rules'] & {
    getIni(): Pick<IniFile, 'getSection'>;
    getWarhead(name: string): WarheadRulesInstance;
    combatDamage: {
      overloadCount: number[];
      overloadDamage: number[];
      overloadFrames: number[];
    };
  };
};

/** The controller as the overload hits it: a damageable Techno that may be a rocking hull. */
export type OverloadedMindController = MindController & Omit<WarheadTarget, 'isVehicle' | 'position'> & {
  position: WarheadTarget['position'] & { worldPosition: ThreeVector3Like };
  isVehicle(): this is { rockSideways(velocity: number): void };
};

let __export_MindControllerTrait: typeof r;
class r {
  gameObject: MindController | undefined;
  /** Primary weapon Damage= — finite link limit; also Mastermind safe row. */
  maxCapacity: number;
  /** Weapon InfiniteMindControl= — no capacity gate; enables Overload*=. */
  infinite: boolean;
  targets: MindControlTarget[];
  overloadCountdown: number;
  overloadPipCountdown: number;
  /** MasterMindOverloadDeathSound was played for the current run of overload hits. */
  overloadSoundPlayed: boolean;

  constructor(gameObject: MindController, maxCapacity = 1, infinite = false) {
    ((this.gameObject = gameObject),
      (this.maxCapacity = Math.floor(maxCapacity)),
      (this.infinite = infinite),
      (this.targets = []),
      (this.overloadCountdown = OVERLOAD_FIRST_CHECK_FRAMES),
      (this.overloadPipCountdown = 0),
      (this.overloadSoundPlayed = false));
  }
  isActive(): boolean {
    return 0 < this.targets.length;
  }
  isAtCapacity(): boolean {
    return !this.infinite && this.targets.length >= this.maxCapacity;
  }
  getTargets(): MindControlTarget[] {
    return this.targets;
  }
  canControl(target: MindControlTargetFacts): boolean {
    return !!this.gameObject && target.owner !== this.gameObject.owner &&
      target.isSpawned !== false && !target.isDestroyed && !target.isDisposed && !target.isCrashing &&
      !!target.mindControllableTrait && !target.mindControllableTrait.isActive() &&
      !target.invulnerableTrait?.isActive() && !target.warpedOutTrait?.isInvulnerable() &&
      !isBunkeredVehicle(target) &&
      !(target.isBuilding() && (target.buildStatus === BuildStatus.BuildUp || target.buildStatus === BuildStatus.BuildDown)) &&
      (this.maxCapacity === 1 || !this.isAtCapacity());
  }
  control(target: MindControlTarget, game: MindControlGame): void {
    if (!this.gameObject || !target.mindControllableTrait || !this.canControl(target)) return;
    // CaptureUnit releases a single-slot manager's previous victim before the new transfer.
    if (this.maxCapacity === 1 && this.targets.length) {
      this.releaseTargets(game);
      if (!this.gameObject || !this.canControl(target)) return;
    }
    this.targets.push(target);
    target.mindControllableTrait.controlBy(this.gameObject, game);
  }
  cleanTarget(target: MindControlTarget): void {
    var targetIndex = this.targets.indexOf(target);
    -1 !== targetIndex && this.targets.splice(targetIndex, 1);
  }
  [NotifyTick.onTick](object: OverloadedMindController, game: MindControllerTickGame): void {
    // BuildingClass::UpdatePowered calls FreeAll on the operational off edge (0x454B3D–0x454B47).
    if (this.targets.length && (object.buildStatus === BuildStatus.BuildDown ||
      (object.poweredTrait && !object.poweredTrait.isPoweredOn()))) this.releaseTargets(game);
    if (this.infinite) this.handleOverload(object, game);
  }
  /** CaptureManagerClass::HandleOverload (gamemd 0x471A50), once a tick from TechnoClass::Update. */
  private handleOverload(object: OverloadedMindController, game: MindControllerTickGame): void {
    if (this.overloadPipCountdown > 0) this.overloadPipCountdown -= 1;
    if (this.overloadCountdown > 0) {
      this.overloadCountdown -= 1;
      return;
    }
    const table = game.rules.combatDamage;
    const first = table.overloadCount[0];
    if (first === undefined) return;
    const count = this.targets.length;
    let index = 0;
    if (count > first) {
      while (index + 1 < table.overloadCount.length) {
        index += 1;
        if (count <= table.overloadCount[index]!) break;
      }
    }
    this.overloadCountdown = table.overloadFrames[index] ?? 0;
    const damage = table.overloadDamage[index] ?? 0;
    if (damage <= 0) {
      this.overloadSoundPlayed = false;
      return;
    }
    this.overloadPipCountdown = OVERLOAD_PIP_FRAMES;
    const { x, y, z } = object.position.worldPosition;
    // ReceiveDamage with C4Warhead, no attacker, defenses in force: armor and
    // Iron Curtain apply, and the hit that empties the bar destroys the unit.
    const warhead = new Warhead(game.rules.getWarhead(game.rules.combatDamage.c4Warhead));
    if (warhead.canDamage(object, object.tile, object.zone)) {
      const inflicted = warhead.computeDamage(damage, object, game);
      if (inflicted > 0) warhead.inflictDamage(inflicted, object, undefined, game, true);
    }
    const deathSound = !this.overloadSoundPlayed;
    this.overloadSoundPlayed = true;
    // Five DefaultSparkSystem bursts around the hull, drawn from the game random stream.
    const system = readDefaultSparkSystem(game.rules.getIni());
    const lift = Coords.tileHeightToWorld(OVERLOAD_SPARK_HEIGHT / LEPTONS_PER_LEVEL);
    const sparks: SparkBurst[] = [];
    for (let burst = 0; burst < OVERLOAD_SPARKS; burst++) {
      const offsetZ = game.generateRandomInt(-OVERLOAD_SPARK_SPREAD, OVERLOAD_SPARK_SPREAD);
      const offsetX = game.generateRandomInt(-OVERLOAD_SPARK_SPREAD, OVERLOAD_SPARK_SPREAD);
      if (system) sparks.push({ x: x + offsetX, y: y + lift, z: z + offsetZ, ...system });
    }
    game.events.dispatch(new MindControlOverloadEvent(object, object.position.worldPosition, deathSound, sparks));
    // Past the first row of the table a surviving hull is knocked sideways, harder from the third row on.
    if (index > 0 && !object.isDestroyed) {
      const kick = index === 1 ? 0.015 : 0.03;
      const velocity = game.generateRandomInt(0, 100) < 50 ? -kick : kick;
      if (object.isVehicle()) object.rockSideways(velocity);
    }
  }
  [NotifyUnspawn.onUnspawn](_object: MindController, game: MindControlGame): void {
    this.releaseTargets(game);
  }
  [NotifyDestroy.onDestroy](_object: MindController, game: MindControlGame): void {
    this.releaseTargets(game);
  }
  releaseTargets(game: MindControlGame): void {
    for (const target of this.targets.splice(0).reverse()) target.mindControllableTrait?.restore(game);
  }
  dispose(): void {
    this.gameObject = void 0;
  }
}
__export_MindControllerTrait = r;
export { __export_MindControllerTrait as MindControllerTrait };
