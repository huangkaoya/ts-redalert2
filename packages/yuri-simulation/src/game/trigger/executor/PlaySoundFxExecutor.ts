import { TriggerSoundFxEvent } from '../../event/TriggerSoundFxEvent';
import { TriggerExecutor, type TriggerActionRef, type TriggerRef } from '../TriggerExecutor';

type TriggerActionWithSound = TriggerActionRef & { params: string[] };
type TriggerSoundRuntime = { events: { dispatch(event: InstanceType<typeof TriggerSoundFxEvent>): void } };

let __export_PlaySoundFxExecutor: typeof s;
class s extends TriggerExecutor<TriggerActionWithSound, TriggerRef> {
  execute(game: TriggerSoundRuntime): void {
    game.events.dispatch(new TriggerSoundFxEvent(this.action.params[1]));
  }
}
__export_PlaySoundFxExecutor = s;
export { __export_PlaySoundFxExecutor as PlaySoundFxExecutor };
