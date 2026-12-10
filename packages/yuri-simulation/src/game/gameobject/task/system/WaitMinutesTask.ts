import { WaitTicksTask } from './WaitTicksTask';
import { GameSpeed } from '../../../GameSpeed';

let __export_WaitMinutesTask: typeof s;
class s extends WaitTicksTask {
  constructor(minutes: number) {
    super(Math.floor(GameSpeed.BASE_TICKS_PER_SECOND * minutes * 60));
  }
}
__export_WaitMinutesTask = s;
export { __export_WaitMinutesTask as WaitMinutesTask };
