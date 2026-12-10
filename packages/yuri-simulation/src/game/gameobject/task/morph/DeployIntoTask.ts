import { ObjectType } from '../../../../engine/type/ObjectType';
import { MorphIntoTask } from './MorphIntoTask';
import type { MorphIntoGame, MorphIntoTarget } from './MorphIntoTaskTypes';

export type DeployIntoResultHandler = (
  target: MorphIntoTarget,
  replacement: MorphIntoTarget | undefined,
) => void;

let __export_DeployIntoTask: typeof DeployIntoTask;
class DeployIntoTask extends MorphIntoTask {
  constructor(game: MorphIntoGame, private readonly onResolved?: DeployIntoResultHandler, placement?: { ignoreShroud?: boolean }) {
    super(game, placement);
  }

  onStart(target: MorphIntoTarget): void {
    const deploysInto = target.rules.deploysInto;
    if (!deploysInto) throw new Error(`Object type "${target.name}" doesn't deploy into anything`);
    this.morphInto = this.game.rules.getObject(deploysInto, ObjectType.Building);
    super.onStart(target);
  }

  onTick(target: MorphIntoTarget): boolean {
    if (target.mindControllableTrait?.getController() && this.morphInto?.constructionYard) return true;
    const cancelling = this.isCancelling();
    const finished = cancelling || super.onTick(target);
    // MorphIntoTask returns true both when placement succeeds and when the
    // intended footprint becomes blocked between path selection and the
    // deploy turn.  Scenario TeamTypes need to distinguish those outcomes:
    // advancing the ScriptType on a failed MCV deployment leaves the vehicle
    // idle until a later AllToHunt sends it at the player (ALL10).
    if (finished && !cancelling) this.onResolved?.(target, target.replacedBy);
    return finished;
  }
}
__export_DeployIntoTask = DeployIntoTask;
export { __export_DeployIntoTask as DeployIntoTask };
