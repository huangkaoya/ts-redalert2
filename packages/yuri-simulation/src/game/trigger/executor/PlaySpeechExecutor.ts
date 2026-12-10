import { TriggerEvaEvent } from '../../event/TriggerEvaEvent';
import { TriggerExecutor, type TriggerActionRef, type TriggerRef } from '../TriggerExecutor';

type TriggerActionWithSpeech = TriggerActionRef & { params: string[] };
type TriggerSpeechRuntime = { events: { dispatch(event: InstanceType<typeof TriggerEvaEvent>): void } };

let __export_PlaySpeechExecutor: typeof s;
class s extends TriggerExecutor<TriggerActionWithSpeech, TriggerRef> {
  execute(game: TriggerSpeechRuntime): void {
    game.events.dispatch(new TriggerEvaEvent(this.action.params[1]));
  }
}
__export_PlaySpeechExecutor = s;
export { __export_PlaySpeechExecutor as PlaySpeechExecutor };
