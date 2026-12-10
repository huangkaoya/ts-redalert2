import { ObjectType } from '../../engine/type/ObjectType';
import { GameObject } from './GameObject';
import { TerrainRules } from '../rules/TerrainRules';

class TerrainImpl extends GameObject<InstanceType<typeof TerrainRules>> {
  declare rules: InstanceType<typeof TerrainRules>;
  radarInvisible: boolean;

  static factory(name: string, rules: InstanceType<typeof TerrainRules>, art: unknown): TerrainImpl {
    return new this(name, rules, art);
  }
  constructor(name: string, rules: InstanceType<typeof TerrainRules>, art: unknown) {
    (super(ObjectType.Terrain, name, rules, art), (this.radarInvisible = this.rules.radarInvisible));
  }
}

export const Terrain: typeof TerrainImpl = TerrainImpl;
export type Terrain = TerrainImpl;
