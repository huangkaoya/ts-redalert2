import type { ValueRef } from '../../../../util/ValueRef';

export type LocalPlayerReference<Player> = ValueRef<Player | undefined>;
export type SharedIntelAlliance<FirstPlayer, SecondPlayer> = {
  haveSharedIntel(firstPlayer: FirstPlayer, secondPlayer: SecondPlayer): boolean;
};
export type DisguisedGameObject<Owner> = {
  isDestroyed: boolean;
  warpedOutTrait: { isActive(): boolean };
  owner: Owner;
};
export type SharedDetectDisguisePlayer<GameObject> = {
  sharedDetectDisguiseTrait?: { has(gameObject: GameObject): boolean };
};
export type Entity3DObject = { visible: boolean };
export type CloakRenderable = { get3DObject(): Entity3DObject };
export type DisguiseArt = { rules: { uiName: string | undefined } };
export type DisguiseRenderable<Owner> = { setDisguise(disguise: { objectArt: DisguiseArt; owner: Owner } | undefined): void };

/**
 * Opaque manager bag for plugin onCreate/onRemove.
 * Concrete entity managers (Aircraft/Building/Vehicle/…) refine at implementation sites.
 * Kept as `unknown` (named) so plugin `extends` stay assignable; do not replace with a
 * method intersection without updating every *RenderableManager duck.
 */
export type EntityPluginManager = unknown;

/** Opaque world bag for plugin update (currently unused by most plugins). */
export type EntityPluginWorld = unknown;

/**
 * Unique plugin surface for renderable entity hosts and factory-registered plugins.
 * Entity-specific plugin interfaces must extend this (no parallel ducks).
 */
export interface RenderableEntityPlugin {
  dispose?(): void;
  getUiNameOverride?(): string | undefined;
  onCreate?(manager?: EntityPluginManager): void;
  /** Seed current state when a new view is attached to an already-running simulation. */
  onViewportEnter?(): void;
  onViewportLeave?(manager?: EntityPluginManager): void;
  onRemove?(manager?: EntityPluginManager): void | Promise<void>;
  shouldDisableHighlight?(): boolean;
  update?(time: number, world?: EntityPluginWorld): void;
  updateLighting?(): void;
}

/** Host that accepts {@link RenderableEntityPlugin} registrations. */
export interface RenderablePluginHost {
  registerPlugin(plugin: RenderableEntityPlugin): void;
}

/**
 * Constructible yielding {@link RenderablePluginHost}.
 * Use concrete class imports at `new` sites; this alias is only for registry checks.
 */
export type RenderableEntityConstructor = abstract new (...args: never[]) => RenderablePluginHost;

/**
 * Factory create()/createAnim() product surface.
 * Techno/projectile/debris hosts implement {@link RenderablePluginHost};
 * terrain/overlay/smudge/anim may omit `registerPlugin`.
 */
export interface RenderableFactoryProduct {
  dispose?(): void;
  onCreate?(manager?: EntityPluginManager): void;
  onViewportEnter?(): void;
  onViewportLeave?(manager?: EntityPluginManager): void;
  onRemove?(manager?: EntityPluginManager): void | Promise<void>;
  registerPlugin?(plugin: RenderableEntityPlugin): void;
  setPosition(position: ThreeVector3Like): void;
}
