import { PointerType } from '../../engine/type/PointerType';
import type { GameObject } from '../GameContracts';
import { RepeatCaptureBuildingTask, findRepeatCaptureFacility } from '../gameobject/task/RepeatCaptureBuildingTask';
import type { RepeatCaptureEngineer, RepeatCaptureGame } from '../gameobject/task/RepeatCaptureBuildingTask';
import { Order } from './Order';
import { OrderFeedbackType } from './OrderFeedbackType';
import { OrderType } from './OrderType';

export class RepeatCaptureOrder extends Order<RepeatCaptureEngineer, { obj?: GameObject }> {
  constructor(private readonly game: RepeatCaptureGame) {
    super(OrderType.RepeatCapture);
    this.targetOptional = false;
    this.terminal = true;
    this.minimapAllowed = false;
    this.feedbackType = OrderFeedbackType.Capture;
  }

  getFacility() {
    return this.sourceObject && findRepeatCaptureFacility(this.game, this.sourceObject, this.target?.obj);
  }

  isValid(): boolean {
    return !!this.getFacility();
  }

  getPointerType(): PointerType {
    return PointerType.RepeatCapture;
  }

  process(): RepeatCaptureBuildingTask[] {
    const facility = this.getFacility();
    return facility ? [new RepeatCaptureBuildingTask(this.game, facility, this.sourceObject!)] : [];
  }
}
