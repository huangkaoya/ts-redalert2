import { PointerType } from '../../engine/type/PointerType';
import { OrderFeedbackType } from './OrderFeedbackType';
import { OrderType } from './OrderType';

let __export_Order: typeof s;
class s<Source = unknown, Target = unknown> {
  orderType: OrderType;
  targetOptional: boolean;
  minimapAllowed: boolean;
  singleSelectionRequired: boolean;
  terminal: boolean;
  feedbackType: OrderFeedbackType;
  sourceObject: Source | undefined;
  target: Target | undefined;

  constructor(orderType: OrderType) {
    ((this.orderType = orderType),
      (this.targetOptional = !0),
      (this.minimapAllowed = !0),
      (this.singleSelectionRequired = !1),
      (this.terminal = !1),
      (this.feedbackType = OrderFeedbackType.None));
  }
  /** Second arg varies by order (target / source list); keep loose for subclass overrides. */
  getPointerType(isMinimapHover: boolean, _extra?: unknown): PointerType {
    return isMinimapHover ? PointerType.Mini : PointerType.Default;
  }
  set(sourceObject: Source, target: Target): this {
    return ((this.sourceObject = sourceObject), (this.target = target), this);
  }
  isValid(): boolean {
    return !0;
  }
  isAllowed(): boolean {
    return !0;
  }
  /** Args vary by order (tasks+queued vs source list); keep loose for subclass overrides. */
  onAdd(_arg0?: unknown, _arg1?: unknown): boolean {
    return !0;
  }
}
__export_Order = s;
export { __export_Order as Order };
