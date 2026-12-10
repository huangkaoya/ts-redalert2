import { ObjectType } from '../../../engine/type/ObjectType';
import * as TileCollectionModule from '../../map/TileCollection';
import { LandType } from '../../type/LandType';
import { TiberiumTrait } from '../trait/TiberiumTrait';
import type { MapTilePosition, MapTilePosition3d } from '../../map/TileTypes';

export interface TerrainEffectTile extends MapTilePosition3d {
  /** Optional — callers outside ore/smudge paths may only have rx/ry/z. */
  landType?: LandType;
  rampType?: number;
}

interface AnimationArt {
  crater: boolean | undefined;
  forceBigCraters: boolean | undefined;
  scorch: boolean | undefined;
  /** Present on full animation art objects (e.g. lightning cloud rate lookup). */
  art?: {
    getNumber(name: string, defaultValue: number): number;
  };
}

interface TerrainEffectArt {
  hasObject(name: string, type: ObjectType.Animation): boolean;
  getAnimation(name: string): AnimationArt | undefined;
}

export interface TerrainEffectObject {
  isOverlay(): boolean;
  isTiberium(): boolean;
  isUnit(): boolean;
  traits: {
    get(trait: typeof TiberiumTrait): TiberiumTraitInstance;
  };
}

interface TiberiumTraitInstance {
  removeBails(bails: number): void;
  getBailCount(): number;
}

interface TerrainEffectSmudgeRule {
  name: string;
  burn: boolean | undefined;
  crater: boolean | undefined;
  width: number | undefined;
  height: number | undefined;
}

export interface TerrainEffectGame {
  art: TerrainEffectArt;
  map: {
    mapBounds: {
      isWithinBounds(tile: TerrainEffectTile): boolean;
    };
    tiles: {
      getNeighbourTile(tile: TerrainEffectTile, direction: number): TerrainEffectTile | undefined;
    };
    getObjectsOnTile(tile: TerrainEffectTile): TerrainEffectObject[];
  };
  rules: {
    smudgeRules: Map<string, TerrainEffectSmudgeRule>;
  };
  generateRandomInt(min: number, max: number): number;
  unspawnObject(gameObject: TerrainEffectObject): void;
  createObject(type: ObjectType.Smudge, name: string): TerrainEffectObject;
  spawnObject(gameObject: TerrainEffectObject, tile: TerrainEffectTile): void;
}

const TileDirection = TileCollectionModule.TileDirection as {
  Bottom: number;
  BottomLeft: number;
  BottomRight: number;
};

let __export_AnimTerrainEffect: typeof i;
class i {
  destroyOre(animationName: string, tile: TerrainEffectTile, game: TerrainEffectGame): void {
    if (
      tile.landType === LandType.Tiberium &&
      (game.art.hasObject(animationName, ObjectType.Animation) ? game.art.getAnimation(animationName) : void 0)?.crater
    ) {
      const tiberiumObject = game.map.getObjectsOnTile(tile).find((gameObject) => gameObject.isOverlay() && gameObject.isTiberium());
      if (tiberiumObject) {
        const maxBails = Math.ceil(TiberiumTrait.maxBails / 2);
        const bailsToRemove = animationName.startsWith('S_CLSN') ? maxBails : game.generateRandomInt(1, maxBails);
        const tiberiumTrait = tiberiumObject.traits.get(TiberiumTrait);
        (tiberiumTrait.removeBails(bailsToRemove), tiberiumTrait.getBailCount() || game.unspawnObject(tiberiumObject));
      }
    }
  }

  spawnSmudges(animationName: string, tile: TerrainEffectTile, game: TerrainEffectGame): void {
    if (
      tile.landType === LandType.Clear &&
      0 === tile.rampType &&
      game.map.mapBounds.isWithinBounds(tile) &&
      !game.map.getObjectsOnTile(tile).find((gameObject) => !gameObject.isUnit())
    ) {
      const animation = game.art.hasObject(animationName, ObjectType.Animation)
        ? game.art.getAnimation(animationName)
        : void 0;
      if (animation?.crater) {
        const craterSize = animation.forceBigCraters ? 2 : 1;
        const scorch = animation.scorch;
        const hasNeighbours = [TileDirection.Bottom, TileDirection.BottomLeft, TileDirection.BottomRight].every((direction) =>
          game.map.tiles.getNeighbourTile(tile, direction),
        );
        const smudgeRules = [...game.rules.smudgeRules.values()].filter(
          (rule) =>
            ((rule.crater && rule.width === craterSize && rule.height === craterSize) || (scorch && rule.burn)) &&
            !((1 < rule.width! || 1 < rule.height!) && !hasNeighbours),
        );
        if (smudgeRules.length) {
          const smudgeName = smudgeRules[game.generateRandomInt(0, smudgeRules.length - 1)].name;
          const smudge = game.createObject(ObjectType.Smudge, smudgeName);
          game.spawnObject(smudge, tile);
        }
      }
    }
  }
}
__export_AnimTerrainEffect = i;
export { __export_AnimTerrainEffect as AnimTerrainEffect };
