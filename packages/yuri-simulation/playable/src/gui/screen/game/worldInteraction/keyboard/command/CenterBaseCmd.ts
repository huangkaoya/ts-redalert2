import * as __dep0 from '../../../../../../engine/type/ObjectType';
import * as __dep1 from '../../../../../../game/rules/TechnoRules';
import type { ObjectType as ObjectTypeValue } from '../../../../../../engine/type/ObjectType';
import type {
  CameraPanController,
  CenterBasePlayer,
  CenterBaseRules,
  CenterBaseUnit,
  MapPanningHelper,
  MapTilePosition,
} from './CenterCameraTypes';

const ObjectType = __dep0.ObjectType as { readonly Vehicle: ObjectTypeValue };
const FactoryType = __dep1.FactoryType as { readonly BuildingType: number };

let __export_CenterBaseCmd;
var s;
__export_CenterBaseCmd = s = class {
  player: CenterBasePlayer;
  rules: CenterBaseRules;
  mapPanningHelper: MapPanningHelper;
  cameraPan: CameraPanController;

  constructor(e: CenterBasePlayer, t: CenterBaseRules, i: MapPanningHelper, r: CameraPanController) {
    ((this.player = e), (this.rules = t), (this.mapPanningHelper = i), (this.cameraPan = r));
  }
  execute(): void {
    let e: MapTilePosition | undefined, i: CenterBaseUnit | undefined;
    const t = this.player.production.getPrimaryFactory(FactoryType.BuildingType);
    (t
      ? (e = t.centerTile)
      : ((i = this.player
          .getOwnedObjectsByType(ObjectType.Vehicle)
          .find((e) => this.rules.general.baseUnit.includes(e.name))),
        i && (e = i.tile)),
      e && this.cameraPan.setPan(this.mapPanningHelper.computeCameraPanFromTile(e.rx, e.ry)));
  }
};
export { __export_CenterBaseCmd as CenterBaseCmd };
