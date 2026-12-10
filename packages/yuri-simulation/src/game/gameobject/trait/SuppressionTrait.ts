import { NotifyTick } from './interface/NotifyTick';

let __export_SuppressionTrait: typeof r;
class r {
  suppressionTicks: number;
  enabled: boolean;

  constructor() {
    ((this.suppressionTicks = 0), (this.enabled = !0));
  }
  disable(): void {
    this.enabled = !1;
  }
  isSuppressed(): boolean {
    return this.enabled && 0 < this.suppressionTicks;
  }
  suppress(): void {
    this.enabled && (this.suppressionTicks = 30);
  }
  [NotifyTick.onTick](): void {
    0 < this.suppressionTicks && this.suppressionTicks--;
  }
}
__export_SuppressionTrait = r;
export { __export_SuppressionTrait as SuppressionTrait };
