import type { Object3D, Vector3 } from 'three';
import type { Tile } from '../../game/map/Tile';
import type { LightingType } from '../type/LightingType';

export interface DetailObject {
    art: { lightingType: LightingType };
    rules: { name: string; isAnimated?: boolean };
    tile: Pick<Tile, 'rx' | 'ry' | 'z' | 'rampType'>;
    position: { worldPosition: { x: number; y: number; z: number } };
}

export interface DetailLighting {
    compute(type: LightingType, tile: DetailObject['tile']): Vector3;
}

// Follow the same visibility, frame and removal lifecycle as SHP batches.
export interface MapDetail {
    matches(object: DetailObject): boolean;
    addObject(object: DetailObject, target: Object3D): void;
    removeObject(object: DetailObject): void;
    hasObject(object: DetailObject): boolean;
    update(time: number): void;
    updateLighting(): void;
    setObjectFrame(object: DetailObject, frame: number): void;
    getObjectFrameCount(object: DetailObject): number;
    dispose(): void;
}
