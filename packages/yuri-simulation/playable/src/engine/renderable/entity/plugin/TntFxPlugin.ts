import { ObjectType } from '../../../type/ObjectType';
import { SoundKey } from '../../../sound/SoundKey';
import type { SoundPlaybackHandle } from '../../../sound/SoundPlaybackHandle';
import type { ValueRef } from '../../../../util/ValueRef';
import type { AnimRenderable } from '../TransientAnimTypes';

interface TntChargeTrait<Owner> {
  hasCharge(): boolean;
  getTicksLeft(): number;
  getInitialTicks(): number;
  getChargeOwner(): Owner;
}

interface TntGameObject<Owner> {
  isDestroyed: boolean;
  isCrashing: boolean;
  rules: {
    leaveRubble: boolean;
  };
  tntChargeTrait: TntChargeTrait<Owner>;
}

interface TntArtProvider {
  getObject(name: string, type: ObjectType.Animation): unknown;
}

interface TntImageFinder {
  findByObjectArt(objectArt: unknown): {
    numImages: number;
  };
}

interface TntRenderable<Object3d> {
  get3DObject(): {
    add(object: Object3d | undefined): void;
    remove(object: Object3d | undefined): void;
  } | undefined;
}

interface TntAlliances<Owner> {
  haveSharedIntel(owner: Owner, viewer: Owner): boolean;
}

interface TntWorldSound<Owner> {
  playEffect(soundKey: number, gameObject: TntGameObject<Owner>): SoundPlaybackHandle | undefined;
}

let __export_TntFxPlugin: typeof i;
class i<Owner, Object3d> {
  gameObject: TntGameObject<Owner>;
  tntChargeTrait: TntChargeTrait<Owner>;
  frameDurationTicks: number;
  renderable: TntRenderable<Object3d>;
  imageFinder: TntImageFinder;
  art: TntArtProvider;
  alliances: TntAlliances<Owner>;
  viewer: ValueRef<Owner | undefined>;
  worldSound: TntWorldSound<Owner> | undefined;
  animFactory: (name: string) => AnimRenderable<Object3d>;
  lastHasCharge: boolean;
  animStepCount!: number;
  lastStartFrame: number | undefined;
  bombAnim: AnimRenderable<Object3d> | undefined;
  soundHandle: SoundPlaybackHandle | undefined;

  constructor(
    gameObject: TntGameObject<Owner>,
    tntChargeTrait: TntChargeTrait<Owner>,
    frameDurationTicks: number,
    renderable: TntRenderable<Object3d>,
    imageFinder: TntImageFinder,
    art: TntArtProvider,
    alliances: TntAlliances<Owner>,
    viewer: ValueRef<Owner | undefined>,
    worldSound: TntWorldSound<Owner> | undefined,
    animFactory: (name: string) => AnimRenderable<Object3d>,
  ) {
    ((this.gameObject = gameObject),
      (this.tntChargeTrait = tntChargeTrait),
      (this.frameDurationTicks = frameDurationTicks),
      (this.renderable = renderable),
      (this.imageFinder = imageFinder),
      (this.art = art),
      (this.alliances = alliances),
      (this.viewer = viewer),
      (this.worldSound = worldSound),
      (this.animFactory = animFactory),
      (this.lastHasCharge = !1));
  }

  onCreate(): void {
    this.animStepCount = Math.floor(
      this.imageFinder.findByObjectArt(this.art.getObject('BOMBCURS', ObjectType.Animation)).numImages / 2,
    );
  }

  update(time: number): void {
    if (this.gameObject.isDestroyed || this.gameObject.isCrashing)
      this.gameObject.rules.leaveRubble && (this.disposeBombAnim(), this.soundHandle?.stop());
    else {
      const hasCharge = this.tntChargeTrait.hasCharge();
      const chargeChanged = hasCharge !== this.lastHasCharge;
      const startFrame = hasCharge
        ? Math.floor(
            2 * (1 - this.tntChargeTrait.getTicksLeft() / this.tntChargeTrait.getInitialTicks()) * (this.animStepCount - 1),
          )
        : 0;
      const startFrameChanged = startFrame !== this.lastStartFrame;
      if ((this.bombAnim?.update(time), chargeChanged || startFrameChanged))
        if (((this.lastHasCharge = hasCharge), (this.lastStartFrame = startFrame), hasCharge)) {
          (chargeChanged &&
            (this.soundHandle?.stop(),
            (this.soundHandle = this.worldSound?.playEffect(SoundKey.BombTickingSound, this.gameObject))),
            this.disposeBombAnim());
          const bombAnim = (this.bombAnim = this.animFactory('BOMBCURS'));
          (bombAnim.setRenderOrder(999995), bombAnim.create3DObject());
          bombAnim.whenReady(() => {
            const animProps = bombAnim.getAnimProps();
            animProps.loopCount = -1;
            animProps.start = animProps.loopStart = startFrame;
            animProps.end = startFrame + 2 - 1;
            animProps.loopEnd = animProps.end;
            animProps.rate /= this.frameDurationTicks;
          });
          this.renderable.get3DObject()?.add(bombAnim.get3DObject());
        } else (this.disposeBombAnim(), this.soundHandle?.stop());
    }
  }

  disposeBombAnim(): void {
    (this.bombAnim?.get3DObject() && this.renderable.get3DObject()?.remove(this.bombAnim.get3DObject()),
      this.bombAnim?.dispose());
  }

  onRemove(): void {
    (this.disposeBombAnim(), this.soundHandle?.stop());
  }

  dispose(): void {
    (this.disposeBombAnim(), this.soundHandle?.stop());
  }
}
__export_TntFxPlugin = i;
export { __export_TntFxPlugin as TntFxPlugin };
