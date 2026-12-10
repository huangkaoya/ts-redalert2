import type { DisguiseArt, DisguisedGameObject, DisguiseRenderable, LocalPlayerReference } from './EntityPluginTypes';

let __export_ForcedDisguisePlugin: typeof i;
class i<Player> {
  gameObject: DisguisedGameObject<Player>;
  disguiseArt: DisguiseArt;
  localPlayer: LocalPlayerReference<Player>;
  renderable: DisguiseRenderable<Player>;
  canSeeThroughDisguise: boolean | undefined;

  constructor(gameObject: DisguisedGameObject<Player>, disguiseArt: DisguiseArt, localPlayer: LocalPlayerReference<Player>, renderable: DisguiseRenderable<Player>) {
    ((this.gameObject = gameObject), (this.disguiseArt = disguiseArt), (this.localPlayer = localPlayer), (this.renderable = renderable));
  }
  onCreate(): void {}
  update(delta: unknown): void {
    var t;
    this.gameObject.isDestroyed ||
      this.gameObject.warpedOutTrait.isActive() ||
      ((t = this.canSeeThroughDisguise),
      (this.canSeeThroughDisguise = this.localPlayer.value === this.gameObject.owner),
      this.canSeeThroughDisguise !== t &&
        (this.canSeeThroughDisguise
          ? this.renderable.setDisguise(void 0)
          : this.renderable.setDisguise({
              objectArt: this.disguiseArt,
              owner: this.gameObject.owner,
            })));
  }
  onRemove(): void {}
  getUiNameOverride(): string | undefined {
    if (!this.canSeeThroughDisguise) return this.disguiseArt.rules.uiName;
  }
  dispose(): void {}
}
__export_ForcedDisguisePlugin = i;
export { __export_ForcedDisguisePlugin as ForcedDisguisePlugin };
