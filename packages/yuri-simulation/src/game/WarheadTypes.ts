export interface WarheadDetonator<Game, Tile, Target, WorldPosition = unknown, Zone = unknown, Collision = unknown, AttackerInfo = unknown, SpecialWarheadType = unknown> {
  detonate(
    game: Game,
    damage: number,
    tile: Tile,
    elevation: number,
    worldPosition: WorldPosition,
    zone: Zone,
    collision: Collision,
    target: Target,
    attackerInfo: AttackerInfo,
    specialWarheadType?: SpecialWarheadType,
  ): void;
}

export type WarheadConstructor<Game, Tile, Target, WorldPosition = unknown, Zone = unknown, Collision = unknown, AttackerInfo = unknown, SpecialWarheadType = unknown> =
  new (rules: object) => WarheadDetonator<Game, Tile, Target, WorldPosition, Zone, Collision, AttackerInfo, SpecialWarheadType>;

export type GenericWarheadConstructor = new (rules: unknown) => {
  detonate(...args: unknown[]): void;
};
