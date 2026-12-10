import { ObjectType } from '../../../../engine/type/ObjectType';
import { MorphIntoTask } from './MorphIntoTask';
import type { MorphIntoTarget } from './MorphIntoTaskTypes';

let __export_UndeployIntoTask: typeof UndeployIntoTask;
class UndeployIntoTask extends MorphIntoTask {
  onStart(target: MorphIntoTarget): void {
    const undeploysInto = target.rules.undeploysInto;
    if (!undeploysInto) throw new Error(`Object type "${target.name}" doesn't undeploy into anything`);
    this.morphInto = this.game.rules.getObject(undeploysInto, ObjectType.Vehicle);
    super.onStart(target);
  }
}
__export_UndeployIntoTask = UndeployIntoTask;
export { __export_UndeployIntoTask as UndeployIntoTask };
