import { Anim } from './Anim';
import type { AnimationSpeed } from '../../Animation';
import type { ValueRef } from '../../../util/ValueRef';
import type { AnimArt, AnimImageFinder, AnimTheater, AnimWorldSound, AnimResourcePreparation } from './AnimTypes';
import type { MapLayerCamera } from './map/MapLayerTypes';

interface TransientAnimContainer {
  remove(renderable: TransientAnim): void;
}

export class TransientAnim extends Anim {
  container: TransientAnimContainer;

  constructor(
    name: string,
    objectArt: AnimArt,
    extraOffset: ThreeVector2Like,
    imageFinder: AnimImageFinder,
    theater: AnimTheater,
    camera: MapLayerCamera,
    debugFrame: ValueRef<boolean>,
    gameSpeed: AnimationSpeed,
    useSpriteBatching: boolean,
    container: TransientAnimContainer | unknown,
    worldSound?: AnimWorldSound,
    resources?: AnimResourcePreparation,
  ) {
    super(name, objectArt, extraOffset, imageFinder, theater, camera, debugFrame, gameSpeed, useSpriteBatching, undefined, worldSound, undefined, resources);
    this.container = container as TransientAnimContainer;
  }

  update(time: number): void {
    if (!this.isViewportVisible()) { this.remove(); this.dispose(); return; }
    var report;
    (!this.isAnimNotStarted() || ((report = this.objectArt.report) && this.worldSound?.playEffect(report, this.getPosition())),
      super.update(time),
      this.isAnimFinished() && (this.remove(), this.dispose()));
  }

  remove(): void {
    this.container.remove(this);
  }
}
