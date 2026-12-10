import type { ObjectArtImage } from '../../ImageFinder';

export interface SmudgeArt extends ObjectArtImage {
  flat: boolean;
  lightingType: unknown;
  getDrawOffset(): ThreeVector2Like;
}

export interface SmudgeGameObject<Tile = unknown> {
  art: SmudgeArt;
  name: string;
  tile: Tile;
}

export interface SmudgeLighting<Tile = unknown> {
  compute(lightingType: unknown, tile: Tile): ThreeVector3Like;
}

export interface SmudgeBatchLayer<Object extends SmudgeGameObject = SmudgeGameObject> {
  shouldBeBatched(object: Object): boolean;
  addObject(object: Object): void;
  hasObject(object: Object): boolean;
  removeObject(object: Object): void;
}
