import { ZoneType } from '../../../../game/gameobject/unit/ZoneType';
import type { SoundPlaybackHandle } from '../../../sound/SoundPlaybackHandle';

interface MoveSoundGameObject {
  isDestroyed: boolean;
  isCrashing: boolean;
  rules: {
    balloonHover: boolean;
    hoverAttack: boolean;
  };
  zone: ZoneType;
  spinVelocity: unknown;
  moveTrait: {
    isIdle(): boolean;
    isWaiting(): boolean;
  };
  warpedOutTrait: {
    isActive(): boolean;
  };
  owner: unknown;
}

interface MoveSoundWorldSound {
  playEffect(
    sound: string,
    gameObject: MoveSoundGameObject,
    player: unknown,
    gain: number,
  ): SoundPlaybackHandle | undefined;
}

let __export_MoveSoundFxPlugin: typeof r;
class r {
  gameObject: MoveSoundGameObject;
  moveSound: string;
  worldSound: MoveSoundWorldSound;
  lastMovingOrRotating: boolean;
  soundHandle: SoundPlaybackHandle | undefined;

  constructor(gameObject: MoveSoundGameObject, moveSound: string, worldSound: MoveSoundWorldSound) {
    ((this.gameObject = gameObject),
      (this.moveSound = moveSound),
      (this.worldSound = worldSound),
      (this.lastMovingOrRotating = !1));
  }

  onCreate(): void {}

  update(): void {
    let movingOrRotating: boolean;
    this.gameObject.isDestroyed ||
      this.gameObject.isCrashing ||
      ((movingOrRotating =
        !this.gameObject.warpedOutTrait.isActive() &&
        !!(
          (!this.gameObject.rules.balloonHover &&
            this.gameObject.rules.hoverAttack &&
            this.gameObject.zone === ZoneType.Air) ||
          this.gameObject.spinVelocity ||
          (!this.gameObject.moveTrait.isIdle() && !this.gameObject.moveTrait.isWaiting())
        )) !== this.lastMovingOrRotating &&
        ((this.lastMovingOrRotating = movingOrRotating)
          ? (this.soundHandle && this.soundHandle.isPlaying()) ||
            (this.soundHandle = this.worldSound.playEffect(
              this.moveSound,
              this.gameObject,
              this.gameObject.owner,
              0.35,
            ))
          : this.soundHandle?.isLoop && (this.soundHandle.stop(), (this.soundHandle = void 0))));
  }

  onRemove(): void {
    this.soundHandle?.stop();
  }

  dispose(): void {
    this.soundHandle?.stop();
  }
}
__export_MoveSoundFxPlugin = r;
export { __export_MoveSoundFxPlugin as MoveSoundFxPlugin };
