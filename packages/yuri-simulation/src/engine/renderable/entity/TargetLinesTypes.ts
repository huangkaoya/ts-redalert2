import type { TargetLinesConfig } from '../../../game/gameobject/task/system/TargetLinesConfig';
import type { ZoneType } from '../../../game/gameobject/unit/ZoneType';

export interface TargetLineTile {
  rx: number;
  ry: number;
  z: number;
}

export interface TargetLinePathNode {
  tile: TargetLineTile;
  onBridge: { tileElevation: number } | undefined;
}

export interface TargetLineTarget {
  position: { worldPosition: ThreeVector3Like };
}

export interface TargetLinePlayer {
  isControlledBy(controller: TargetLinePlayer | undefined): boolean;
}

export interface TargetLineConfig extends TargetLinesConfig<TargetLinePathNode, TargetLineTarget> {
  isRecalc?: boolean;
}

export interface TargetLineUnit {
  isUnit(): boolean;
  owner: TargetLinePlayer;
  position: { worldPosition: ThreeVector3Like };
  tile: TargetLineTile;
  unitOrderTrait: { targetLinesConfig: TargetLineConfig | undefined };
  zone: ZoneType;
}

export interface TargetLineSelection {
  getHash(): unknown;
  getSelectedUnits(): TargetLineUnit[];
}
