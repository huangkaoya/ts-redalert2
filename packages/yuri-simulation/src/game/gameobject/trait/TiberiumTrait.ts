import { TiberiumType } from '../../../engine/type/TiberiumType';
import { LandType } from '../../type/LandType';
import type { MapLandTile } from '../../map/TileTypes';

export type TiberiumTile = Pick<MapLandTile, 'landType'>;

export interface TiberiumGroundObject {
  isSmudge(): boolean;
  isUnit(): boolean;
}

export interface TiberiumMap {
  getGroundObjectsOnTile(tile: TiberiumTile): TiberiumGroundObject[];
}

export interface TiberiumGameObject {
  value: number;
}

export interface TiberiumRules {
  type: TiberiumType;
}

let __export_TiberiumTrait: typeof r;
class r {
  static maxBails: number;
  gameObject: TiberiumGameObject | undefined;
  rules: TiberiumRules;

  static canBePlacedOn(tile: TiberiumTile, map: TiberiumMap): boolean {
      return (
        [LandType.Clear, LandType.Road, LandType.Rough].includes(tile.landType) &&
        !map.getGroundObjectsOnTile(tile).find((object) => !object.isSmudge() && !object.isUnit())
      );
    }
  constructor(gameObject: TiberiumGameObject, rules: TiberiumRules) {
    ((this.gameObject = gameObject), (this.rules = rules));
  }
  getTiberiumType(): TiberiumType {
    return this.rules.type;
  }
  collectBail(): TiberiumType | undefined {
    var bailCount = this.getBailCount();
    if (bailCount <= 0) throw new Error('Attempted to collect an ore bail, but there are none left');
    return (this.gameObject!.value--, 1 < bailCount ? this.getTiberiumType() : void 0);
  }
  spawnBails(bails: number): void {
    this.gameObject!.value = Math.min(r.maxBails, this.gameObject!.value + bails);
  }
  removeBails(bails: number): void {
    this.gameObject!.value = Math.max(-1, this.gameObject!.value - bails);
  }
  getBailCount(): number {
    return this.gameObject!.value + 1;
  }
  dispose(): void {
    this.gameObject = void 0;
  }
}
r.maxBails = 11;
__export_TiberiumTrait = r;
export { __export_TiberiumTrait as TiberiumTrait };
