import { PointerType } from '../../engine/type/PointerType';
import { ObjectType } from '../../engine/type/ObjectType';
import { StanceType } from '../gameobject/infantry/StanceType';
import { EvacuateTransportTask } from '../gameobject/task/EvacuateTransportTask';
import { isTickTank } from '../gameobject/tickTank';
import {
  findBunkerExitTile,
  getBunkerBuilding,
  isBunkeredVehicle,
} from '../gameobject/tankBunker';
import { DeployIntoTask } from '../gameobject/task/morph/DeployIntoTask';
import { UndeployIntoTask } from '../gameobject/task/morph/UndeployIntoTask';
import { MoveTask } from '../gameobject/task/move/MoveTask';
import { CallbackTask } from '../gameobject/task/system/CallbackTask';
import { Task } from '../gameobject/task/system/Task';
import { RangeHelper } from '../gameobject/unit/RangeHelper';
import { ZoneType } from '../gameobject/unit/ZoneType';
import { UnitDeployUndeployEvent } from '../event/UnitDeployUndeployEvent';
import { PrimaryFactoryChangeEvent } from '../event/PrimaryFactoryChangeEvent';
import { SpeedType } from '../type/SpeedType';
import { canLandForDeployment, canToggleLandDeployment } from './LandDeployment';
import { Order } from './Order';
import { OrderType } from './OrderType';
import type { DeployGame, DeployObject, DeployOrderTarget } from './DeployOrderTypes';
import type { CreatedOrderTask } from './OrderFactoryTypes';

export type { DeployGame, DeployObject, DeployOrderTarget } from './DeployOrderTypes';

export class LandDeploymentTask extends Task<DeployObject> {
  readonly landDeployment: boolean;
  preventLanding = false;
  private animationTicks = 0;
  private landOnly = false;

  constructor(private readonly game: DeployGame, deploying: boolean) {
    super();
    this.landDeployment = deploying;
  }

  onEnd(object: DeployObject): void {
    object.deployerTrait!.landDeploymentFrame = undefined;
  }

  deferAttackUntilLanded(zone: ZoneType): boolean {
    if (this.blocking || !this.landDeployment || !this.isRunning() || zone !== ZoneType.Air) return false;
    this.landOnly = true;
    return true;
  }

  onTick(object: DeployObject): boolean {
    const trait = object.deployerTrait!;
    if (this.isCancelling() || (this.landDeployment && !trait.landDeploymentFrame &&
        !canLandForDeployment<DeployObject['tile']>(object, this.game.map))) return true;
    if (object.zone === ZoneType.Air) return false;
    if (this.landOnly) return true;
    const deployType = this.landDeployment ? 'deploy' : 'undeploy';
    const name = object.rules.deployingAnim;
    if (name) {
      const animation = this.game.deploymentAnimations?.get(name);
      if (!animation) throw new Error(`Deployment animation ${name} was not prepared`);
      if (!trait.landDeploymentFrame) {
        this.setCancellable(false);
        trait.landDeploymentFrame = { image: animation.image, frame: this.landDeployment ? animation.start : animation.end - 1 };
        this.game.events.dispatch(new UnitDeployUndeployEvent(object, deployType, animation));
        return false;
      }
      const stage = Math.trunc(++this.animationTicks / animation.ticksPerFrame);
      const completionStage = animation.end - (this.landDeployment ? 1 : 2);
      if (stage < completionStage) {
        trait.landDeploymentFrame.frame = this.landDeployment ? animation.start + stage : animation.end - 1 - stage;
        return false;
      }
      trait.landDeploymentFrame = undefined;
    }
    trait.setDeployed(this.landDeployment);
    this.game.events.dispatch(new UnitDeployUndeployEvent(object, deployType));
    return true;
  }
}

/** UnitClass::Mission_Unload fires weapon slot zero at the source cell. */
class VehicleDeployFireTask extends Task<DeployObject> {
  private ticksUntilNextVisit = 0;
  private readonly rangeHelper: RangeHelper;

  constructor(private readonly game: DeployGame) {
    super();
    this.rangeHelper = new RangeHelper(game.map.tileOccupation);
  }

  onTick(object: DeployObject): boolean {
    if (this.isCancelling()) return true;
    if (--this.ticksUntilNextVisit > 0) return false;
    const weapon = object.primaryWeapon;
    if (weapon && !weapon.rules.neverUse && !weapon.getCooldownTicks() && object.ammo !== 0 &&
        !object.attackTrait?.isDisabled() && weapon.targeting.canTarget(undefined, object.tile, this.game, true) &&
        this.rangeHelper.isInWeaponRange(object, object.tile, weapon, this.game.rules)) {
      weapon.fire(this.game.createTarget(undefined, object.tile), this.game);
    }
    this.ticksUntilNextVisit = 14 + this.game.generateRandomInt(0, 2);
    return false;
  }
}

export class DeployOrder extends Order<DeployObject, DeployOrderTarget | undefined> {
  minimapAllowed = false;
  targetOptional: boolean;
  singleSelectionRequired: boolean;
  getPointerType = (): PointerType => (this.isAllowed() ? PointerType.Deploy : PointerType.NoDeploy);

  constructor(private readonly game: DeployGame, private readonly targeted: boolean) {
    super(targeted ? OrderType.Deploy : OrderType.DeploySelected);
    this.targetOptional = !targeted;
    this.singleSelectionRequired = targeted;
  }

  override isValid(): boolean {
    if (this.targeted && (!this.target?.obj || this.target.obj !== this.sourceObject)) return false;
    const object = this.sourceObject!;
    return !!(
      isBunkeredVehicle(object) ||
      (object.isInfantry() && object.deployerTrait && ![StanceType.Cheer].includes(object.stance)) ||
      (object.isVehicle() && (object.deployerTrait || object.rules.firesPrimaryOnDeploy)) ||
      (object.isVehicle() && object.rules.deploysInto) ||
      (object.isVehicle() && object.transportTrait) ||
      (object.isBuilding() &&
        object.transportTrait &&
        (object.rules.infantryAbsorb || object.rules.unitAbsorb)) ||
      (object.isBuilding() && object.rules.factory && !object.owner.production?.isPrimaryFactory(object)) ||
      (object.isBuilding() && object.garrisonTrait?.units.length) ||
      (isTickTank(object) && !!object.rules.undeploysInto)
    );
  }

  override isAllowed(): boolean {
    const object = this.sourceObject!;
    // Recomp can_deploy_slash_unload: installed bunker link admits Deploy/Unload.
    if (isBunkeredVehicle(object)) return true;
    if (object.rules.firesPrimaryOnDeploy) return !!object.primaryWeapon && !object.attackTrait?.isDisabled();
    if (
      (object.isVehicle() || object.isBuilding()) &&
      object.transportTrait &&
      (object.isVehicle() || object.rules.infantryAbsorb || object.rules.unitAbsorb)
    ) {
      if (!object.transportTrait.units.length) return false;
      // Absorb buildings sit on impassable foundations; exit tiles are found at evacuate time.
      if (object.isBuilding()) return true;
      return 0 < this.game.map.terrain.getPassableSpeed(object.tile, SpeedType.Foot, false, object.onBridge);
    }
    if ((object.isInfantry() || object.isVehicle()) && object.deployerTrait) {
      return !object.rules.deployToLand || canToggleLandDeployment<DeployObject['tile']>(object, this.game.map);
    }
    if (object.isVehicle() && object.rules.deploysInto) {
      if (object.mindControllableTrait?.getController() &&
          this.game.rules.getObject(object.rules.deploysInto, ObjectType.Building).constructionYard) return false;
      if (object.parasiteableTrait?.isInfested() && !object.parasiteableTrait.beingBoarded) return false;
      if (object.moveTrait.currentWaypoint?.onBridge) return false;
      return this.game.getConstructionWorker(object.owner).canPlaceAt(
        object.rules.deploysInto,
        object.moveTrait.currentWaypoint?.tile ?? object.tile,
        { ignoreObjects: [object], ignoreAdjacent: true },
      );
    }
    if (object.isBuilding() && object.rules.factory) return true;
    if (object.isBuilding() && object.garrisonTrait?.units.length) return true;
    if (isTickTank(object) && object.rules.undeploysInto) return true;
    throw new Error("Shouldn't reach this point. Missed a case.");
  }

  process(): CreatedOrderTask[] | undefined {
    const object = this.sourceObject!;
    // Recomp Unit Mission_Unload bunker arm → EmptyBunker: undock + Move to exit cell.
    if (isBunkeredVehicle(object)) {
      const bunker = getBunkerBuilding(object);
      if (!bunker?.dockTrait) return undefined;
      const exitTile = findBunkerExitTile(this.game.map as never, bunker, object);
      const tasks: CreatedOrderTask[] = [
        new CallbackTask(() => {
          bunker.dockTrait!.undockUnit(object);
        }),
      ];
      if (exitTile) tasks.push(new MoveTask(this.game as never, exitTile as never, false));
      return tasks;
    }
    if (object.rules.firesPrimaryOnDeploy) return [new VehicleDeployFireTask(this.game)];
    if (
      (object.isVehicle() || object.isBuilding()) &&
      object.transportTrait &&
      (object.isVehicle() || object.rules.infantryAbsorb || object.rules.unitAbsorb)
    )
      return [new EvacuateTransportTask(this.game, true)];
    if (object.isBuilding() && object.rules.factory) return undefined;
    if (object.isVehicle() && object.rules.deploysInto) return [new DeployIntoTask(this.game)];
    if ((object.isInfantry() || object.isVehicle()) && object.deployerTrait) {
      if (object.rules.deployToLand) return [new LandDeploymentTask(this.game, !object.deployerTrait.isDeployed())];
      return [
        new CallbackTask(() => {
          object.deployerTrait!.toggleDeployed();
          this.game.events.dispatch(
            new UnitDeployUndeployEvent(
              object,
              object.deployerTrait!.isDeployed() ? 'deploy' : 'undeploy',
            ),
          );
        }),
      ];
    }
    if (object.isBuilding() && object.garrisonTrait?.units.length) {
      return [new CallbackTask(() => object.garrisonTrait!.evacuate(this.game, true))];
    }
    if (isTickTank(object) && object.rules.undeploysInto) return [new UndeployIntoTask(this.game)];
    return undefined;
  }

  override onAdd(tasks: CreatedOrderTask[], target: DeployOrderTarget | undefined): boolean {
    const object = this.sourceObject!;
    if (object.isBuilding() && object.rules.factory) {
      object.owner.production!.setPrimaryFactory(object);
      this.game.events.dispatch(new PrimaryFactoryChangeEvent(object));
      return false;
    }
    if (object.isVehicle() && object.transportTrait && !target && this.isValid() && this.isAllowed()) {
      const task = tasks.find(
        (candidate): candidate is InstanceType<typeof EvacuateTransportTask> =>
          candidate instanceof EvacuateTransportTask && !candidate.isCancelling(),
      );
      if (task) {
        task.forceEvac();
        return false;
      }
    }
    return true;
  }
}
