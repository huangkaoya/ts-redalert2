import { BuildingGarrisonEvent, type BuildingGarrisonEventPayload } from '../../event/BuildingGarrisonEvent';
import {
  canGarrisonBuilding,
  type GarrisonAdmissionHouse,
  type GarrisonAdmissionTarget,
  type GarrisonAdmissionUnit,
} from '../../garrison/GarrisonAdmission';
import type { PlayerCaptureOwner } from '../../player/PlayerCaptureTypes';
import { EnterBuildingTask } from './EnterBuildingTask';
import type {
  EnterBuildingGame,
  EnterBuildingTarget,
  EnterBuildingUnit,
} from './EnterBuildingTaskTypes';

export type GarrisonOwner = PlayerCaptureOwner & GarrisonAdmissionHouse;
export interface GarrisonAgent extends EnterBuildingUnit, GarrisonAdmissionUnit {
  owner: GarrisonOwner;
}
export interface GarrisonTarget extends EnterBuildingTarget, GarrisonAdmissionTarget {
  isDestroyed: boolean;
  garrisonTrait: { canBeOccupied(): boolean; units: GarrisonAgent[]; maxOccupants: number };
}
export interface GarrisonGame extends EnterBuildingGame<GarrisonTarget> {
  limboObject(
    agent: GarrisonAgent,
    options: { selected: boolean; controlGroup: number; inGarrison?: boolean },
  ): void;
  getUnitSelection(): { getOrCreateSelectionModel(agent: GarrisonAgent): { getControlGroupNumber(): number } };
  changeObjectOwner(target: GarrisonTarget, owner: GarrisonOwner): void;
  events: { dispatch(event: BuildingGarrisonEventPayload<GarrisonTarget>): void };
  scenarioTeamRuntime?: { refreshNativeThreat(object: object): void };
}

let __export_GarrisonBuildingTask: typeof GarrisonBuildingTask;
class GarrisonBuildingTask extends EnterBuildingTask<GarrisonGame, GarrisonTarget, GarrisonAgent> {
  static forAi(
    game: GarrisonGame,
    target: GarrisonTarget,
    onEntered?: (agent: GarrisonAgent) => void,
    extraAdmission?: () => boolean,
  ): GarrisonBuildingTask {
    return new GarrisonBuildingTask(game, target, onEntered, (agent) =>
      canGarrisonBuilding(agent, target, game.map.mapBounds) && (extraAdmission?.() ?? true));
  }

  constructor(
    game: GarrisonGame,
    target: GarrisonTarget,
    private readonly onEntered?: (agent: GarrisonAgent) => void,
    private readonly allowEntry?: (agent: GarrisonAgent) => boolean,
  ) {
    super(game, target);
  }

  isAllowed(e: GarrisonAgent): boolean {
    if (this.allowEntry) return this.allowEntry(e);
    return canGarrisonBuilding(e, this.target, this.game.map.mapBounds);
  }
  onEnter(e: GarrisonAgent): void {
    this.game.limboObject(e, {
      selected: !1,
      inGarrison: true,
      controlGroup: this.game.getUnitSelection().getOrCreateSelectionModel(e).getControlGroupNumber(),
    });
    let t = this.target.garrisonTrait;
    (t.units.length ||
      (e.owner.buildingsCaptured++,
      this.game.changeObjectOwner(this.target, e.owner),
      this.game.events.dispatch(new BuildingGarrisonEvent(this.target))),
      t.units.push(e),
      this.game.scenarioTeamRuntime?.refreshNativeThreat(this.target),
      this.onEntered?.(e));
  }
}
__export_GarrisonBuildingTask = GarrisonBuildingTask;
export { __export_GarrisonBuildingTask as GarrisonBuildingTask };
