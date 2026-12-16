import { BoxedVar } from '../../util/BoxedVar';
import { plyEnabled } from '../ply2d/config';
export class CameraZoom {
    private freeCamera: BoxedVar<boolean>;
    private readonly zoom = new BoxedVar(1);
    constructor(freeCamera: BoxedVar<boolean>) {
        this.freeCamera = freeCamera;
    }
    getZoom(): number {
        return this.zoom.value;
    }
    get onChange() {
        return this.zoom.onChange;
    }
    setZoom(zoom: number): void {
        if (Number.isFinite(zoom)) this.zoom.value = Math.max(1, Math.min(5, zoom));
    }
    applyStep(step: number): void {
        if (this.freeCamera.value) {
            this.zoom.value = Math.max(0.1, this.zoom.value + step);
        } else if (plyEnabled) {
            this.setZoom(this.zoom.value + step);
        }
    }
}
