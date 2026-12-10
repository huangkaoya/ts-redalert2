import type { TerrainType } from '../../engine/type/TerrainType';
import type { HealthTrait } from '../gameobject/trait/HealthTrait';
import type { BridgeHeadType } from './Bridges';
import type { OverlayBridgeType } from './BridgeOverlayTypes';
import type { MapTilePosition, MapTilePosition3d } from './TileTypes';

export interface BridgeTile extends MapTilePosition3d {
  id: string;
  subTile: number;
  terrainType: TerrainType;
  tileNum: number;
}

export interface BridgePathNode {
  onBridge: BridgeObject | undefined;
}

export interface BridgeUnit {
  infDeathType: unknown;
  isDestroyed: boolean;
  moveTrait: {
    currentWaypoint?: BridgePathNode;
    reservedPathNodes: BridgePathNode[];
  };
  onBridge: boolean;
  rules: { speedType: unknown };
  stance: unknown;
  zone: unknown;
  isInfantry(): boolean;
  isUnit(): boolean;
}

export interface BridgeObject extends BridgeUnit {
  deathType: unknown;
  healthTrait?: Pick<InstanceType<typeof HealthTrait>, 'health' | 'maxHitPoints' | 'getHitPoints' | 'inflictDamage'>;
  name: string;
  overlayId: number;
  tile: BridgeTile;
  tileElevation: number;
  traits: { get(trait: unknown): { dominoHandled: boolean } };
  value: number;
  bridgeTrait?: { bridgeSpec: BridgeSpec };
  rules: BridgeUnit['rules'] & { invisibleInGame?: boolean };
  isBridge(): boolean;
  isBridgePlaceholder(): boolean;
  isBuilding(): boolean;
  isHighBridge(): boolean;
  isLowBridge(): boolean;
  isOverlay(): boolean;
  isSmudge(): boolean;
  isXBridge(): boolean;
}

export interface BridgePiece {
  headType: BridgeHeadType;
  next: BridgePiece | undefined;
  obj: BridgeObject;
  prev: BridgePiece | undefined;
}

export interface BridgeSpec {
  end: BridgeTile;
  isHigh: boolean;
  isXBridge: boolean;
  start: BridgeTile;
  type: OverlayBridgeType;
}

export interface BridgeRepairPiece extends BridgePiece {
  obj: BridgeObject & { bridgeTrait: { bridgeSpec: BridgeSpec } };
}

export interface BridgeManager {
  canBeRepaired(spec: BridgeSpec): boolean;
  findBridgePieces(spec: BridgeSpec): BridgeRepairPiece[];
  findClosestBridgeSpec(tile: MapTilePosition): BridgeSpec | undefined;
  findDestroyedPieceTiles(spec: BridgeSpec): BridgeTile[];
  findDominoPieces(piece: BridgePiece | undefined): BridgePiece[];
  getPieceAtTile(tile: BridgeTile): BridgePiece | undefined;
  getPieceTiles(piece: BridgePiece | undefined): BridgeTile[];
  handlePieceHealthChange(piece: BridgePiece | undefined): void;
}
