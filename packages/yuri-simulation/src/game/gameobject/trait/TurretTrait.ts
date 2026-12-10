import { FacingUtil } from '../unit/FacingUtil';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';

interface TurretObject {
  direction: number;
  rules: { rot: number };
  isUnit(): boolean;
}

let __export_TurretTrait: typeof a;
class a {
  facing: number;
  desiredFacing: number;

  constructor() {
    ((this.facing = 0), (this.desiredFacing = 0));
  }
  isRotating(): boolean {
    return this.facing !== this.desiredFacing;
  }
  [NotifySpawn.onSpawn](object: TurretObject): void {
    object.isUnit() && (this.facing = this.desiredFacing = object.direction);
  }
  [NotifyTick.onTick](object: TurretObject): void {
    var rotationSpeed: number;
    this.desiredFacing !== this.facing &&
      ((rotationSpeed = object.rules.rot),
      (this.facing = FacingUtil.tick(this.facing, this.desiredFacing, rotationSpeed || Number.POSITIVE_INFINITY).facing));
  }
}
__export_TurretTrait = a;
export { __export_TurretTrait as TurretTrait };
