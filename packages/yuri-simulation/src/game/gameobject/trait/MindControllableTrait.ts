import type { MindControlGame, MindController, MindControllableObject, MindControlPlayer } from './MindControlTypes';
import { BuildingCaptureEvent } from '../../event/BuildingCaptureEvent';
import { MindControlReleaseEvent } from '../../event/MindControlReleaseEvent';
import { RadarEvent } from '../../event/RadarEvent';
import { RadarEventType } from '../../rules/general/RadarRules';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { prepareControlTransfer } from './prepareControlTransfer';

let __export_MindControllableTrait: typeof r;
class r {
  gameObject: MindControllableObject | undefined;
  prevOwner: MindControlPlayer | undefined;
  controller: MindController | undefined;
  private captureFlashUntil = 0;
  private permanentlyControlled = false;

  constructor(gameObject: MindControllableObject) {
    this.gameObject = gameObject;
  }
  getOriginalOwner(): MindControlPlayer | undefined {
    return this.prevOwner;
  }
  isActive(): boolean {
    return this.permanentlyControlled || !!this.controller;
  }
  isPermanentlyControlled(): boolean { return this.permanentlyControlled; }
  getHash(): number { return this.permanentlyControlled ? 1 : 0; }
  getController(): MindController | undefined {
    return this.controller;
  }
  isCaptureLinkFlashing(currentTick: number): boolean {
    return !!this.controller && currentTick < this.captureFlashUntil;
  }
  controlBy(controller: MindController, game: MindControlGame): void {
    if (this.controller) throw new Error(`Object "${this.gameObject?.name}" is already mind controlled by "${controller.name}"`);
    this.captureFlashUntil = (game.currentTick ?? 0) + (game.rules?.combatDamage.mindControlAttackLineFrames ?? 20);
    this.controller = controller;
    this.prevOwner = this.gameObject!.owner;
    this.transferOwner(this.gameObject!, controller.owner, game);
  }
  capturePermanently(owner: MindControlPlayer, game: MindControlGame): void {
    if (this.controller) this.restore(game);
    const object = this.gameObject;
    if (!object || object.isDestroyed) return;
    if (object.owner !== owner) this.transferOwner(object, owner, game);
    this.permanentlyControlled = true;
  }
  detachTemporaryControl(): void {
    this.clearLink();
  }
  restore(game: MindControlGame): void {
    const object = this.gameObject;
    const owner = this.prevOwner;
    this.clearLink();
    if (!object || !owner || object.isDestroyed) return;
    // CaptureManagerClass::FreeUnit (0x472044–0x4720CB) plays the victim's release cue before changing its house.
    game.events?.dispatch(new MindControlReleaseEvent(object.position.worldPosition, object.rules?.mindClearedSound));
    this.transferOwner(object, owner.defeated ? game.getCivilianPlayer() : owner, game);
  }
  [NotifyUnspawn.onUnspawn](object: MindControllableObject, game: MindControlGame): void {
    if (!this.controller) return;
    if (!object.isDestroyed && object.limboData) this.restore(game);
    else this.clearLink();
  }
  private clearLink(): void {
    if (this.gameObject) this.controller?.mindControllerTrait.cleanTarget(this.gameObject);
    this.prevOwner = undefined;
    this.controller = undefined;
    this.captureFlashUntil = 0;
  }
  private transferOwner(object: MindControllableObject, owner: MindControlPlayer, game: MindControlGame): void {
    const previousOwner = object.owner;
    if (previousOwner === owner) return;
    // Clear the old script and movement before notifying ownership observers.
    prepareControlTransfer(object, owner, game);
    game.changeObjectOwner(object, owner);
    if (!game.events || owner.isNeutral || !object.isBuilding() || object.isDestroyed) return;
    // Native radar type 10 records a review location without drawing a minimap marker.
    if (!object.rules?.needsEngineer) {
      game.events.dispatch(new RadarEvent(previousOwner, RadarEventType.BuildingCaptured, object.tile));
      game.events.dispatch(new RadarEvent(owner, RadarEventType.BuildingCaptured, object.tile));
    }
    game.events.dispatch(new BuildingCaptureEvent(object, previousOwner));
  }
  dispose(): void {
    this.gameObject = void 0;
  }
}
__export_MindControllableTrait = r;
export { __export_MindControllableTrait as MindControllableTrait };
