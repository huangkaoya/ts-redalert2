import { ObjectType } from '../../../engine/type/ObjectType';
import { Coords } from '../../Coords';
import type { DebrisMapPosition, SpawnDebrisGame } from '../trait/SpawnDebrisTrait';

export interface WarheadDebrisGame extends Pick<
  SpawnDebrisGame, 'createObject' | 'spawnObject' | 'art' | 'generateRandomInt'
> {
  map: { isWithinHardBounds(position: ThreeVector3Like): boolean };
  rules: {
    audioVisual: { warheadMetallicDebris: string[] };
    hasObject(name: string, type: ObjectType.VoxelAnim): boolean;
  };
}

interface WarheadDebrisRules {
  minDebris: number;
  maxDebris: number;
  debrisTypes: string[];
  debrisMaximums: number[];
}

interface DebrisImpactPosition {
  getMapPosition(): DebrisMapPosition;
  tileElevation: number;
  worldPosition: ThreeVector3Like;
}

export function spawnWarheadDebris(
  game: WarheadDebrisGame,
  rules: WarheadDebrisRules,
  impact: DebrisImpactPosition,
): void {
  if (rules.maxDebris <= 0 || !game.map.isWithinHardBounds(impact.worldPosition)) return;
  const upper = rules.maxDebris - 1;
  let remaining = rules.minDebris === upper
    ? upper : game.generateRandomInt(Math.min(rules.minDebris, upper), Math.max(rules.minDebris, upper));
  if (remaining <= 0) return;
  const mapPosition = impact.getMapPosition();
  const spawn = (name: string, elevation: number): void => {
    const debris = game.createObject(ObjectType.Debris, name);
    debris.position.moveToLeptons(mapPosition);
    debris.position.tileElevation = elevation;
    game.spawnObject(debris, debris.position.tile);
  };

  if (rules.debrisTypes.length) {
    const types = rules.debrisTypes.flatMap((name, index) => {
      const maximum = rules.debrisMaximums[index];
      return maximum > 0 && game.rules.hasObject(name, ObjectType.VoxelAnim) ? [{ name, maximum }] : [];
    });
    if (!types.length) return;
    while (remaining > 0) for (const { name, maximum } of types) {
      const count = Math.min(remaining, game.generateRandomInt(0, maximum));
      for (let piece = 0; piece < count; piece++) spawn(name, impact.tileElevation);
      remaining -= count;
      if (!remaining) break;
    }
    return;
  }
  const names = game.rules.audioVisual.warheadMetallicDebris;
  const elevation = impact.tileElevation + Coords.worldToTileHeight(20);
  for (let piece = 0; piece < remaining && names.length; piece++) {
    const name = names[names.length === 1 ? 0 : game.generateRandomInt(0, names.length - 1)];
    if (name && game.art.hasObject(name, ObjectType.Animation)) spawn(name, elevation);
  }
}
