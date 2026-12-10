import type { CloakRenderable, LocalPlayerReference, SharedIntelAlliance } from './EntityPluginTypes';

export type CloakableGameObject<Owner> = {
  cloakableTrait?: { isCloaked(): boolean; isDetectedBy?(viewer: unknown): boolean | undefined };
  isDestroyed: boolean;
  owner: Owner;
};

let __export_ObjectCloakPlugin: typeof i;
class i<Player, Owner> {
  gameObject: CloakableGameObject<Owner>;
  localPlayer: LocalPlayerReference<Player>;
  alliances: SharedIntelAlliance<Player, Owner>;
  renderable: CloakRenderable;
  lastCloaked: boolean | undefined;
  lastCanSeeThroughCloak: boolean;

  constructor(gameObject: CloakableGameObject<Owner>, localPlayer: LocalPlayerReference<Player>, alliances: SharedIntelAlliance<Player, Owner>, renderable: CloakRenderable) {
    ((this.gameObject = gameObject),
      (this.localPlayer = localPlayer),
      (this.alliances = alliances),
      (this.renderable = renderable),
      (this.lastCanSeeThroughCloak = !1));
  }
  onCreate(): void {}
  update(delta: unknown): void {
    var t = !!this.gameObject.cloakableTrait?.isCloaked() && !this.gameObject.isDestroyed,
      i = t !== this.lastCloaked,
      r =
        t && (!this.localPlayer.value || this.gameObject.cloakableTrait?.isDetectedBy?.(this.localPlayer.value) ||
          this.alliances.haveSharedIntel(this.localPlayer.value, this.gameObject.owner)),
      s = r !== this.lastCanSeeThroughCloak;
    (i || s) &&
      ((this.lastCloaked = t), (this.lastCanSeeThroughCloak = r), (this.renderable.get3DObject().visible = !t || r));
  }
  onRemove(): void {}
  dispose(): void {}
}
__export_ObjectCloakPlugin = i;
export { __export_ObjectCloakPlugin as ObjectCloakPlugin };
