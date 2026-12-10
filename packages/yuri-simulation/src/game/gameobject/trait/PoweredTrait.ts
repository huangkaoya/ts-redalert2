import { PowerLevel } from '../../player/trait/PowerTrait';
import type { NeutralPlayer } from '../../EconomyTypes';

export interface PoweredObject {
  rules: { power?: number; needsEngineer?: boolean };
  owner: NeutralPlayer & { powerTrait?: { level: PowerLevel } };
  overpoweredTrait?: { hasChargersToPowerOn(): boolean };
  isBuilding(): boolean;
}

let __export_PoweredTrait: typeof r;
class r {
  obj: PoweredObject | undefined;
  turnedOn: boolean;

  constructor(obj: PoweredObject) {
    ((this.obj = obj), (this.turnedOn = !0));
  }
  setTurnedOn(turnedOn: boolean): void {
    this.turnedOn = turnedOn;
  }
  isCharged(): boolean {
    // dispose() clears obj, and destroyed objects stay enumerable (GameScreen's
    // getObjects reports them with destroyed: true), so a disposed trait must answer
    // like isPoweredOn does below instead of dereferencing a cleared obj.
    if (!this.obj) return false;
    return !!this.obj.isBuilding() && !!this.obj.overpoweredTrait?.hasChargersToPowerOn();
  }
  isPoweredOn(ignorePower = !1): boolean {
    if (!this.obj) return false;
    // ElectricAssault is an independent power source. In the original game it
    // can bring an explicitly switched-off scenario building (SOV05's Eiffel
    // Tower) online while the Tesla Troopers keep charging it.
    if (!ignorePower && this.isCharged()) return true;
    if (!this.turnedOn) return false;
    return !this.obj.rules.power && this.obj.rules.needsEngineer
      ? !this.obj.owner.isNeutral
      : !!this.obj.owner.powerTrait && this.obj.owner.powerTrait.level !== PowerLevel.Low;
  }
  dispose(): void {
    this.obj = void 0;
  }
};
__export_PoweredTrait = r;
export { __export_PoweredTrait as PoweredTrait };
