import { ObjectType } from '../../engine/type/ObjectType';
import { DebrisRules } from './DebrisRules';
import type { IniValueReader } from './IniValueReader';
import { ObjectRules } from './ObjectRules';
import { OverlayRules } from './OverlayRules';
import { SmudgeRules } from './SmudgeRules';
import { TechnoRules } from './TechnoRules';
import { TerrainRules } from './TerrainRules';

export interface ObjectRule {
  type: ObjectType;
  name: string;
}

/** Matches TechnoRules general-rules duck used at construction. */
type FactoryGeneralRules = ConstructorParameters<typeof TechnoRules>[3];

let __export_ObjectRulesFactory: typeof i;
class i {
  create(type: ObjectType, ini: IniValueReader, generalRules: FactoryGeneralRules, index: number): ObjectRule {
    switch (type) {
      case ObjectType.Aircraft:
      case ObjectType.Building:
      case ObjectType.Infantry:
      case ObjectType.Vehicle:
        return new TechnoRules(type, ini, index, generalRules);
      case ObjectType.Overlay:
        return new OverlayRules(type, ini, index, void 0);
      case ObjectType.Terrain:
        return new TerrainRules(type, ini, index, void 0);
      case ObjectType.Smudge:
        return new SmudgeRules(type, ini, index, void 0);
      case ObjectType.VoxelAnim:
        return new DebrisRules(type, ini, index, void 0);
      default:
        return new ObjectRules(type, ini, index, void 0);
    }
  }
}
__export_ObjectRulesFactory = i;
export { __export_ObjectRulesFactory as ObjectRulesFactory };
