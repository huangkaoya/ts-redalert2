import type { MapTilePosition3d } from '../../../../game/map/TileTypes';
import type { EventLike } from '../../../../util/event';
import type { TargetLinePathNode } from '../TargetLinesTypes';

export interface MapLayerTile extends MapTilePosition3d {
  rampType: number;
}

export interface MapLayerTileCollection {
  forEach(callback: (tile: MapLayerTile) => void): void;
}

export interface MapLayerCamera {
  rotation: { x: number; y: number };
}

export interface MapPassabilityNodeData extends TargetLinePathNode {
  tile: MapLayerTile;
}

export interface MapPassabilityNode {
  data: MapPassabilityNodeData;
  id: string;
  neighbors: ReadonlySet<MapPassabilityNode>;
}

export interface MapPassabilityGraph {
  forEachNode(callback: (node: MapPassabilityNode) => void): void;
}

export interface MapTileOccupation {
  onChange: EventLike<unknown>;
}
