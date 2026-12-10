import { clamp } from '../../util/math';
import type { ValueRef } from '../../util/ValueRef';

export interface CameraPanPoint { x: number; y: number }
export type CameraPanValue = CameraPanPoint;
export interface CameraPanLimits extends CameraPanPoint { width: number; height: number }

let __export_CameraPan: typeof r;
class r {
  freeCamera: ValueRef<boolean>;
  pan: CameraPanPoint;
  panLimits: CameraPanLimits | undefined;

  constructor(freeCamera: ValueRef<boolean>) {
    ((this.freeCamera = freeCamera),
      (this.pan = {
        x: 0,
        y: 0,
      }));
  }
  setPanLimits(panLimits: CameraPanLimits): void {
    ((this.panLimits = panLimits),
      this.setPan({
        x: this.pan.x,
        y: this.pan.y,
      }));
  }
  getPanLimits(): Partial<CameraPanLimits> {
    return {
      ...this.panLimits,
    };
  }
  getPan(): CameraPanPoint {
    return {
      ...this.pan,
    };
  }
  setPan(pan: CameraPanPoint): void {
    (this.panLimits &&
      !this.freeCamera.value &&
      ((pan.x = clamp(pan.x, this.panLimits.x, this.panLimits.x + this.panLimits.width)),
      (pan.y = clamp(pan.y, this.panLimits.y, this.panLimits.y + this.panLimits.height))),
      (this.pan = {
        x: pan.x,
        y: pan.y,
      }));
  }
}
__export_CameraPan = r;
export { __export_CameraPan as CameraPan };
