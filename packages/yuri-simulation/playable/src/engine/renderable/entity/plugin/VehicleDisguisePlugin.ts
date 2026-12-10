import { MapSpriteTranslation } from '../../MapSpriteTranslation';
import * as ShpRenderableModule from '../../ShpRenderable';
import { ObjectType } from '../../../type/ObjectType';
import type { ValueRef } from '../../../../util/ValueRef';
import type { ActiveDisguise } from '../../../../game/gameobject/trait/DisguiseTrait';
import type {
  DisguisedGameObject,
  SharedDetectDisguisePlayer,
  SharedIntelAlliance,
} from './EntityPluginTypes';

interface VehicleDisguiseTrait {
  isDisguised(): boolean;
  getDisguise(): ActiveDisguise | undefined;
  hasTerrainDisguise(): boolean;
}

interface VehicleDisguiseGameObject<Owner> extends DisguisedGameObject<Owner> {
  disguiseTrait?: VehicleDisguiseTrait;
  tile: unknown;
  tileElevation: number;
}

interface VehicleDisguiseArt {
  paletteType: unknown;
  customPaletteName: unknown;
  hasShadow: boolean;
  lightingType: unknown;
}

interface VehicleDisguiseArtProvider {
  getObject(name: string, type: ObjectType.Terrain): VehicleDisguiseArt;
}

interface VehicleDisguiseImageFinder {
  findByObjectArt(art: VehicleDisguiseArt): unknown;
}

interface VehicleDisguiseTheater {
  getPalette(paletteType: unknown, customPaletteName: unknown): unknown;
}

interface VehicleDisguiseLighting {
  compute(lightingType: unknown, tile: unknown, elevation: number): ThreeVector3Like;
}

interface VehicleDisguiseRenderable {
  mainObj: { visible: boolean };
  posObj: { visible: boolean };
  get3DObject(): ThreeObject3DLike;
}

interface VehicleDisguiseShpRenderable {
  setBatched(value: boolean): void;
  setBatchPalettes(palettes: unknown[]): void;
  setFrame(frame: number): void;
  create3DObject(): void;
  get3DObject(): ThreeObject3DLike;
  setExtraLight(light: ThreeVector3Like): void;
  dispose(): void;
}

interface VehicleDisguiseShpRenderableFactory {
  factory(
    image: unknown,
    palette: unknown,
    camera: unknown,
    spriteOffset: { x: number; y: number },
    hasShadow: boolean,
  ): VehicleDisguiseShpRenderable;
}

const ShpRenderable = ShpRenderableModule.ShpRenderable as VehicleDisguiseShpRenderableFactory;

let __export_VehicleDisguisePlugin: typeof i;
class i<Owner, GameObject extends VehicleDisguiseGameObject<Owner>> {
  gameObject: GameObject;
  disguiseTrait: VehicleDisguiseTrait;
  localPlayer: ValueRef<SharedDetectDisguisePlayer<GameObject> | undefined>;
  alliances: SharedIntelAlliance<SharedDetectDisguisePlayer<GameObject>, Owner>;
  renderable: VehicleDisguiseRenderable;
  art: VehicleDisguiseArtProvider;
  imageFinder: VehicleDisguiseImageFinder;
  theater: VehicleDisguiseTheater;
  camera: unknown;
  lighting: VehicleDisguiseLighting;
  gameSpeed: ValueRef<number>;
  useSpriteBatching: boolean;
  lastDisguised: boolean | undefined;
  disguisedAt: number | undefined;
  lastRenderDisguised: boolean;
  canSeeThroughDisguise: boolean;
  disguiseObj: ThreeObject3DLike | undefined;
  disguiseRenderable: VehicleDisguiseShpRenderable | undefined;

  constructor(
    gameObject: GameObject,
    disguiseTrait: VehicleDisguiseTrait,
    localPlayer: ValueRef<SharedDetectDisguisePlayer<GameObject> | undefined>,
    alliances: SharedIntelAlliance<SharedDetectDisguisePlayer<GameObject>, Owner>,
    renderable: VehicleDisguiseRenderable,
    art: VehicleDisguiseArtProvider,
    imageFinder: VehicleDisguiseImageFinder,
    theater: VehicleDisguiseTheater,
    camera: unknown,
    lighting: VehicleDisguiseLighting,
    gameSpeed: ValueRef<number>,
    useSpriteBatching: boolean,
  ) {
    ((this.gameObject = gameObject),
      (this.disguiseTrait = disguiseTrait),
      (this.localPlayer = localPlayer),
      (this.alliances = alliances),
      (this.renderable = renderable),
      (this.art = art),
      (this.imageFinder = imageFinder),
      (this.theater = theater),
      (this.camera = camera),
      (this.lighting = lighting),
      (this.gameSpeed = gameSpeed),
      (this.useSpriteBatching = useSpriteBatching),
      (this.lastRenderDisguised = !1),
      (this.canSeeThroughDisguise = !1));
  }

  onCreate(): void {}

  update(time: number): void {
    if (!this.gameObject.isDestroyed && !this.gameObject.warpedOutTrait.isActive()) {
      let disguised = this.disguiseTrait.isDisguised();
      disguised !== this.lastDisguised && ((this.lastDisguised = disguised), (this.disguisedAt = disguised ? time : void 0));
      const localPlayer = this.localPlayer.value;
      if (
        (disguised &&
          (this.canSeeThroughDisguise =
            !localPlayer ||
            this.alliances.haveSharedIntel(localPlayer, this.gameObject.owner) ||
            !!localPlayer.sharedDetectDisguiseTrait?.has(this.gameObject)),
          disguised &&
            this.canSeeThroughDisguise &&
            (disguised =
              !localPlayer?.sharedDetectDisguiseTrait?.has(this.gameObject) &&
              Math.floor(((time - this.disguisedAt!) * this.gameSpeed.value) / 1e3) % 16 <= 3),
          this.lastRenderDisguised !== disguised &&
            ((this.lastRenderDisguised = disguised),
            (this.renderable.mainObj.visible = !disguised),
            (this.renderable.posObj.visible = !disguised || this.canSeeThroughDisguise),
            this.disguiseObj && (this.disguiseObj.visible = !1),
            disguised))
      ) {
        let disguise = this.disguiseTrait.getDisguise()!;
        if (disguise.rules.type !== ObjectType.Terrain)
          throw new Error('Unsupported disguise type ' + ObjectType[disguise.rules.type]);
        const objectArt = this.art.getObject(disguise.rules.name, ObjectType.Terrain);
        (this.disguiseObj ||
          ((this.disguiseObj = this.createDisguiseObj(objectArt)), this.renderable.get3DObject().add(this.disguiseObj)),
          (this.disguiseObj.visible = !0));
        const extraLight = this.lighting
          .compute(objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation)
          .addScalar(-1);
        this.disguiseRenderable!.setExtraLight(extraLight);
      }
    }
  }

  createDisguiseObj(art: VehicleDisguiseArt): ThreeObject3DLike {
    const target = new THREE.Object3D();
    target.matrixAutoUpdate = !1;
    const translation = new MapSpriteTranslation(1, 1);
    const { spriteOffset, anchorPointWorld } = translation.compute();
    ((target.position.x = anchorPointWorld.x), (target.position.z = anchorPointWorld.y), target.updateMatrix());
    const image = this.imageFinder.findByObjectArt(art);
    const palette = this.theater.getPalette(art.paletteType, art.customPaletteName);
    const renderable = ShpRenderable.factory(image, palette, this.camera, spriteOffset, art.hasShadow);
    return (
      renderable.setBatched(this.useSpriteBatching),
      this.useSpriteBatching && renderable.setBatchPalettes([palette]),
      renderable.setFrame(0),
      renderable.create3DObject(),
      target.add(renderable.get3DObject()),
      (this.disguiseRenderable = renderable),
      target
    );
  }

  updateLighting(): void {
    if (this.disguiseObj?.visible && this.disguiseRenderable) {
      const disguise = this.disguiseTrait.getDisguise();
      if (disguise) {
        if (disguise.rules.type !== ObjectType.Terrain)
          throw new Error('Unsupported disguise type ' + ObjectType[disguise.rules.type]);
        const objectArt = this.art.getObject(disguise.rules.name, ObjectType.Terrain);
        this.disguiseRenderable.setExtraLight(
          this.lighting.compute(objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation).addScalar(-1),
        );
      }
    }
  }

  onRemove(): void {
    this.disguiseObj && (this.renderable.get3DObject().remove(this.disguiseObj), (this.disguiseObj = void 0));
  }

  getUiNameOverride(): string | undefined {
    if (this.gameObject.disguiseTrait?.hasTerrainDisguise() && !this.canSeeThroughDisguise) return '';
  }

  shouldDisableHighlight(): boolean {
    return !!this.gameObject.disguiseTrait?.hasTerrainDisguise() && !this.canSeeThroughDisguise;
  }

  dispose(): void {
    this.disguiseRenderable?.dispose();
  }
}
__export_VehicleDisguisePlugin = i;
export { __export_VehicleDisguisePlugin as VehicleDisguisePlugin };
