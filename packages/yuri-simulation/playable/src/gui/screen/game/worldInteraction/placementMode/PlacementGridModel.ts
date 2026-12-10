import type { CircleLike } from "../../../../../util/geometry";

export interface PlacementGridTile {
  rx: number;
  ry: number;
  buildable: boolean;
}

export type PlacementGridRangeIndicator = CircleLike;

export interface PlacementGridModel {
  tiles: PlacementGridTile[];
  visible: boolean;
  rangeIndicator: PlacementGridRangeIndicator | undefined;
  rangeIndicatorColor: unknown;
  showBusy?: boolean;
}
