import { LandType } from '../type/LandType';

export type MapTilePosition = { rx: number; ry: number };
export interface MapTilePosition3d extends MapTilePosition { z: number; }
export type MapDisplayPosition = { dx: number; dy: number };
export interface MapLandTile { landType: LandType; }
