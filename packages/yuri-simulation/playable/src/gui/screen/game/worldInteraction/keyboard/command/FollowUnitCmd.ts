import { CompositeDisposable } from '../../../../../../util/disposable/CompositeDisposable';
import type { EventLike } from '../../../../../../util/event';
import type { MapPanningWorldPosition } from '../../../../../../engine/util/MapPanningHelper';
import type { UnitSelectionHandler } from '../../UnitSelectionTypes';
import type { CameraPanController, MapPanningHelper } from './CenterCameraTypes';

export type FollowableUnit = object;
export interface FollowRenderable {
  getPosition?(): MapPanningWorldPosition;
  setPosition(position: unknown): void;
}
export interface FollowRenderableManager {
  getRenderableByGameObject(unit: FollowableUnit): FollowRenderable | undefined;
}
export interface FollowWorldInteraction {
  pausePanning(): void;
  unpausePanning(): void;
}
export interface FollowWorldScene {
  onBeforeCameraUpdate: EventLike<number>;
}

let __export_FollowUnitCmd: typeof i;
class i {
  unitSelectionHandler: UnitSelectionHandler<FollowableUnit>;
  renderableManager: FollowRenderableManager;
  worldInteraction: FollowWorldInteraction;
  mapPanningHelper: MapPanningHelper;
  cameraPan: CameraPanController;
  worldScene: FollowWorldScene;
  disposables: CompositeDisposable;
  unit: FollowableUnit | undefined;
  handleUserSelectionChange: () => void;
  handleFrame: () => void;

  constructor(
    e: UnitSelectionHandler<FollowableUnit>,
    t: FollowRenderableManager,
    i: FollowWorldInteraction,
    r: MapPanningHelper,
    s: CameraPanController,
    a: FollowWorldScene,
  ) {
    ((this.unitSelectionHandler = e),
      (this.renderableManager = t),
      (this.worldInteraction = i),
      (this.mapPanningHelper = r),
      (this.cameraPan = s),
      (this.worldScene = a),
      (this.disposables = new CompositeDisposable()),
      (this.handleUserSelectionChange = () => {
        this.updateUnit(void 0);
      }),
      (this.handleFrame = () => {
        let e = this.unitSelectionHandler.getSelectedUnits();
        (this.unit && !e.includes(this.unit) && this.updateUnit(void 0), this.unit && this.updatePan(this.unit));
      }));
  }
  init(): void {
    (this.unitSelectionHandler.onUserSelectionUpdate.subscribe(this.handleUserSelectionChange),
      this.disposables.add(() =>
        this.unitSelectionHandler.onUserSelectionUpdate.unsubscribe(this.handleUserSelectionChange),
      ),
      this.worldScene.onBeforeCameraUpdate.subscribe(this.handleFrame),
      this.disposables.add(() => this.worldScene.onBeforeCameraUpdate.unsubscribe(this.handleFrame)));
  }
  execute(): void {
    let e = this.unitSelectionHandler.getSelectedUnits();
    (this.unit && !e.includes(this.unit) && this.updateUnit(void 0),
      this.updateUnit(this.unit ? void 0 : e[0]),
      this.unit && this.updatePan(this.unit));
  }
  updateUnit(e: FollowableUnit | undefined): void {
    (this.unit = e) ? this.worldInteraction.pausePanning() : this.worldInteraction.unpausePanning();
  }
  updatePan(e: FollowableUnit): void {
    const renderable = this.renderableManager.getRenderableByGameObject(e);
    const position = renderable?.getPosition?.();
    if (position) this.cameraPan.setPan(this.mapPanningHelper.computeCameraPanFromWorld(position));
  }
  dispose(): void {
    this.disposables.dispose();
  }
}
__export_FollowUnitCmd = i;
export { __export_FollowUnitCmd as FollowUnitCmd };
