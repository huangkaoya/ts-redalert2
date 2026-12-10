import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTileChange } from './interface/NotifyTileChange';

export interface TiltAngles {
  pitch: number;
  yaw: number;
}

interface TiltableObject {
  tile: { rampType: number };
}

let __export_TilterTrait: typeof s;
class s {
  tilt: TiltAngles;

  constructor() {
    this.tilt = {
      pitch: 0,
      yaw: 0,
    };
  }
  [NotifySpawn.onSpawn](object: TiltableObject): void {
    this.tilt = this.computeTilt(object.tile.rampType);
  }
  [NotifyTileChange.onTileChange](object: TiltableObject): void {
    this.tilt = this.computeTilt(object.tile.rampType);
  }
  computeTilt(rampType: number): TiltAngles {
    let pitch: number, yaw: number;
    return (
      0 === rampType || 17 <= rampType
        ? (pitch = yaw = 0)
        : (yaw = rampType <= 4 ? ((pitch = 25), -90 * rampType) : ((pitch = 25), 225 - ((rampType - 1) % 4) * 90)),
      {
        pitch,
        yaw,
      }
    );
  }
}
__export_TilterTrait = s;
export { __export_TilterTrait as TilterTrait };
