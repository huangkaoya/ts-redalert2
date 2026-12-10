import { BuildStatus } from '../Building';
import { BuildingCaptureEvent } from '../../event/BuildingCaptureEvent';
import { UnitConsumedEvent } from '../../event/UnitConsumedEvent';
import { Warhead } from '../../Warhead';
import { CollisionType } from '../unit/CollisionType';
import { ZoneType } from '../unit/ZoneType';
import { EnterBuildingTask } from './EnterBuildingTask';
import { SpecialWarheadType } from '../../SpecialWarheadType';
import type {
  CaptureBuildingGame,
  CaptureBuildingTarget,
  CaptureEngineer,
} from './CaptureBuildingTaskTypes';

let __export_CaptureBuildingTask: typeof CaptureBuildingTask;
class CaptureBuildingTask extends EnterBuildingTask<
  CaptureBuildingGame,
  CaptureBuildingTarget,
  CaptureEngineer
> {
  static getCaptureDelaySeconds(game: CaptureBuildingGame, target: CaptureBuildingTarget): number {
    return !(
      game.gameOpts.multiEngineer ||
      game.gameOpts.instantCapture ||
      target.owner.isNeutral ||
      target.rules.needsEngineer
    )
      ? game.rules.general.engineerCaptureDelay
      : 0;
  }

  constructor(
    game: CaptureBuildingGame,
    target: CaptureBuildingTarget,
    private readonly onEntered?: (engineer: CaptureEngineer) => void,
  ) {
    super(game, target, CaptureBuildingTask.getCaptureDelaySeconds(game, target));
  }

  isAllowed(engineer: CaptureEngineer): boolean {
    return CaptureBuildingTask.canCapture(this.game, engineer, this.target);
  }

  static canCapture(
    game: Pick<CaptureBuildingGame, 'areFriendly'>,
    engineer: CaptureEngineer,
    target: CaptureBuildingTarget,
  ): boolean {
    return (
      engineer.rules.engineer &&
      target.rules.capturable &&
      !target.isDestroyed &&
      target.buildStatus !== BuildStatus.BuildDown &&
      !target.secureProgressTrait?.isActiveFrom(engineer.owner) &&
      !game.areFriendly(engineer, target)
    );
  }

  onEnter(engineer: CaptureEngineer): void {
    this.game.unspawnObject(engineer);
    this.game.events.dispatch(new UnitConsumedEvent(engineer));
    this.onEntered?.(engineer);
    if (this.game.gameOpts.multiEngineer) {
      const general = this.game.rules.general;
      if (
        (!this.target.rules.needsEngineer || !general.engineerAlwaysCaptureTech) &&
        this.target.healthTrait.health > 100 * general.engineerCaptureLevel
      ) {
        let damage = Math.floor(general.engineerDamage * this.target.healthTrait.maxHitPoints);
        const minimumHealth = Math.floor(
          (1 - Math.floor(1 / general.engineerDamage) * general.engineerDamage) *
            this.target.healthTrait.maxHitPoints,
        );
        damage = Math.min(damage, this.target.healthTrait.getHitPoints() - minimumHealth);
        if (damage > 0) {
          const warheadId = this.game.rules.combatDamage.c4Warhead;
          const warhead = new Warhead(this.game.rules.getWarhead(warheadId));
          warhead.detonate(
            this.game,
            damage,
            this.target.tile,
            0,
            this.target.position.worldPosition,
            ZoneType.Ground,
            CollisionType.None,
            this.game.createTarget(this.target, this.target.tile),
            {
              player: engineer.owner,
              obj: engineer,
              weapon: undefined,
            },
            SpecialWarheadType.None,
            undefined,
            0,
          );
          return;
        }
      }
    }
    if (
      this.game.gameOpts.delayedOils &&
      this.target.owner.isNeutral &&
      this.target.secureProgressTrait?.start(this.target, engineer.owner)
    ) {
      return;
    }
    engineer.owner.buildingsCaptured++;
    this.game.changeObjectOwner(this.target, engineer.owner);
    this.game.events.dispatch(new BuildingCaptureEvent(this.target));
  }
}
__export_CaptureBuildingTask = CaptureBuildingTask;
export { __export_CaptureBuildingTask as CaptureBuildingTask };
