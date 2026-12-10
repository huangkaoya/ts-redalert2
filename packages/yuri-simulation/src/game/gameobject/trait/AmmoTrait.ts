import { clamp } from '../../../util/math';

let __export_AmmoTrait: typeof r;
class r {
  maxAmmo: number;
  private _ammo!: number;

  constructor(maxAmmo: number, ammo = maxAmmo) {
    ((this.maxAmmo = maxAmmo), (this.ammo = ammo));
  }
  get ammo(): number {
    return this._ammo;
  }
  set ammo(ammo: number) {
    this._ammo = clamp(ammo, 0, this.maxAmmo);
  }
  isFull(): boolean {
    return this.ammo === this.maxAmmo;
  }
}
__export_AmmoTrait = r;
export { __export_AmmoTrait as AmmoTrait };
