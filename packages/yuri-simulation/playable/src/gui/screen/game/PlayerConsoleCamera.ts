import { IsoCoords } from '../../../engine/IsoCoords';
import type { CameraPanPoint, CameraPanLimits } from '../../../engine/renderable/CameraPan';
import type { PlayerConsoleCameraHost } from '../../../game/api/PlayerConsoleApi';

interface CameraController {
  getPan(): CameraPanPoint;
  getPanLimits(): Partial<CameraPanLimits>;
  setPan(point: CameraPanPoint): void;
}

/** Renderer-only bridge. The game state, selection and action queue are not available here. */
export function createPlayerConsoleCamera(cameraPan: CameraController): PlayerConsoleCameraHost {
  return {
    state() {
      const p = cameraPan.getPanLimits();
      const limits = typeof p.x === 'number' && typeof p.y === 'number'
        && typeof p.width === 'number' && typeof p.height === 'number'
        ? { x: p.x, y: p.y, width: p.width, height: p.height } : undefined;
      return { pan: cameraPan.getPan(), limits };
    },
    centerAt(x, y, knownElevation) {
      const point = IsoCoords.tile3dToScreen(x + 0.5, y + 0.5, knownElevation);
      const origin = IsoCoords.worldToScreen(0, 0);
      cameraPan.setPan({ x: Math.floor(point.x - origin.x), y: Math.floor(point.y - origin.y) });
    },
  };
}
