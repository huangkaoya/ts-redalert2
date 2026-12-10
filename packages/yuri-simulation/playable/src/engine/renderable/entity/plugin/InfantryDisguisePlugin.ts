import { ObjectType } from '../../../type/ObjectType';
import type { ValueRef } from '../../../../util/ValueRef';
import type {
  DisguiseArt,
  DisguisedGameObject,
  DisguiseRenderable,
  SharedDetectDisguisePlayer,
  SharedIntelAlliance,
} from './EntityPluginTypes';

interface InfantryDisguise<Owner> {
  rules: {
    name: string;
    uiName: string | undefined;
  };
  owner: Owner;
}

interface InfantryDisguiseTrait<Owner> {
  getDisguise(): InfantryDisguise<Owner> | undefined;
}

interface InfantryDisguiseGameObject<Owner> extends DisguisedGameObject<Owner> {
  disguiseTrait?: InfantryDisguiseTrait<Owner>;
}

interface InfantryDisguiseArtProvider {
  getObject(name: string, type: ObjectType.Infantry): DisguiseArt;
}

let __export_InfantryDisguisePlugin: typeof i;
class i<Owner, GameObject extends InfantryDisguiseGameObject<Owner>> {
  gameObject: GameObject;
  disguiseTrait: InfantryDisguiseTrait<Owner>;
  localPlayer: ValueRef<SharedDetectDisguisePlayer<GameObject> | undefined>;
  alliances: SharedIntelAlliance<SharedDetectDisguisePlayer<GameObject>, Owner>;
  renderable: DisguiseRenderable<Owner>;
  art: InfantryDisguiseArtProvider;
  gameSpeed: ValueRef<number>;
  canSeeThroughDisguise: boolean;
  lastDisguise: InfantryDisguise<Owner> | undefined;
  disguisedAt: number | undefined;
  lastRenderDisguise: InfantryDisguise<Owner> | undefined;

  constructor(
    gameObject: GameObject,
    disguiseTrait: InfantryDisguiseTrait<Owner>,
    localPlayer: ValueRef<SharedDetectDisguisePlayer<GameObject> | undefined>,
    alliances: SharedIntelAlliance<SharedDetectDisguisePlayer<GameObject>, Owner>,
    renderable: DisguiseRenderable<Owner>,
    art: InfantryDisguiseArtProvider,
    gameSpeed: ValueRef<number>,
  ) {
    ((this.gameObject = gameObject),
      (this.disguiseTrait = disguiseTrait),
      (this.localPlayer = localPlayer),
      (this.alliances = alliances),
      (this.renderable = renderable),
      (this.art = art),
      (this.gameSpeed = gameSpeed),
      (this.canSeeThroughDisguise = !1));
  }

  onCreate(): void {}

  update(time: number): void {
    if (!this.gameObject.isDestroyed && !this.gameObject.warpedOutTrait.isActive()) {
      let disguise = this.disguiseTrait.getDisguise();
      disguise !== this.lastDisguise && ((this.lastDisguise = disguise), (this.disguisedAt = disguise ? time : void 0));
      const localPlayer = this.localPlayer.value;
      (disguise &&
        (this.canSeeThroughDisguise =
          !localPlayer ||
          this.alliances.haveSharedIntel(localPlayer, this.gameObject.owner) ||
          !!localPlayer.sharedDetectDisguiseTrait?.has(this.gameObject)),
        disguise &&
          this.canSeeThroughDisguise &&
          (disguise = localPlayer?.sharedDetectDisguiseTrait?.has(this.gameObject)
            ? void 0
            : Math.floor(((time - this.disguisedAt!) * this.gameSpeed.value) / 1e3) % 16 <= 3
              ? disguise
              : void 0),
        this.lastRenderDisguise !== disguise &&
          ((this.lastRenderDisguise = disguise),
          disguise
            ? this.renderable.setDisguise({
                objectArt: this.art.getObject(disguise.rules.name, ObjectType.Infantry),
                owner: disguise.owner,
              })
            : this.renderable.setDisguise(void 0)));
    }
  }

  onRemove(): void {}

  getUiNameOverride(): string | undefined {
    const disguise = this.gameObject.disguiseTrait?.getDisguise();
    if (disguise && !this.canSeeThroughDisguise) return disguise.rules.uiName;
  }

  dispose(): void {}
}
__export_InfantryDisguisePlugin = i;
export { __export_InfantryDisguisePlugin as InfantryDisguisePlugin };
