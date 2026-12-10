export enum EffectStatus { NotStarted, Running, Finished }

class i<Type = unknown, Owner = unknown, Tile = unknown, Game = unknown> {
  type: Type;
  owner: Owner;
  tile: Tile;
  status: EffectStatus;

  constructor(type: Type, owner: Owner, tile: Tile) {
    ((this.type = type), (this.owner = owner), (this.tile = tile), (this.status = EffectStatus.NotStarted));
  }
  onStart(_game: Game): void {}
  onTick(_game: Game): boolean { return !0; }
}

/** Value is the real class; type stays the generic instance face for effect consumers. */
export const SuperWeaponEffect: typeof i = i;
export type SuperWeaponEffect<Type = unknown, Owner = unknown, Tile = unknown, Game = unknown> = i<Type, Owner, Tile, Game>;
