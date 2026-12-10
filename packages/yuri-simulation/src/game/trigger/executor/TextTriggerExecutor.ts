import { TriggerTextEvent } from '../../event/TriggerTextEvent';
import { TriggerExecutor, type TriggerActionRef, type TriggerRef } from '../TriggerExecutor';

type TriggerActionWithText = TriggerActionRef & { params: string[] };
type TriggerTextRuntime = { events: { dispatch(event: InstanceType<typeof TriggerTextEvent>): void } };

let __export_TextTriggerExecutor: typeof s;
class s extends TriggerExecutor<TriggerActionWithText, TriggerRef> {
  execute(game: TriggerTextRuntime): void {
    game.events.dispatch(new TriggerTextEvent(this.action.params[1]));
  }
}
__export_TextTriggerExecutor = s;
export { __export_TextTriggerExecutor as TextTriggerExecutor };
