import { UnitSelectionLite } from '../gameobject/selection/UnitSelectionLite';
import type { SelectableUnit, UnitSelectionLiteLike } from '../gameobject/selection/UnitSelectionLite';

let __export_OrderActionContext: typeof r;
class r<Player, Unit extends SelectableUnit<Player, Unit>> {
  unitSelectionByPlayer: Map<Player, UnitSelectionLiteLike<Player, Unit>>;

  constructor() {
    this.unitSelectionByPlayer = new Map();
  }
  getOrCreateSelection(player: Player): UnitSelectionLiteLike<Player, Unit> {
    let selection = this.unitSelectionByPlayer.get(player);
    return (selection || ((selection = new UnitSelectionLite<Player, Unit>(player)), this.unitSelectionByPlayer.set(player, selection)), selection);
  }
}
__export_OrderActionContext = r;
export { __export_OrderActionContext as OrderActionContext };
