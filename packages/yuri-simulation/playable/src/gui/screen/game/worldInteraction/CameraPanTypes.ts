import type { EventLike } from '../../../../util/event';

export interface CameraPanPoint { x: number; y: number; }
export interface CameraPanLimits extends CameraPanPoint { width: number; height: number; }
/** Matches CameraPan producer — getPanLimits may omit fields before limits are set. */
export interface CameraPanController {
  getPan(): CameraPanPoint;
  getPanLimits(): Partial<CameraPanLimits>;
  setPan(pan: CameraPanPoint): void;
}
export interface CameraPanPointer { setPointerType(type: number, frame?: number): void; }
export interface CameraPanRate { value: number; }
export interface CameraPanWorldScene {
  onBeforeCameraUpdate: EventLike<number>;
  cameraZoom?: { getZoom(): number };
}
