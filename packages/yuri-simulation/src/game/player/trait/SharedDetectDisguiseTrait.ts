import type { DisguiseDetectable } from '../../trait/SharedDetectDisguiseTypes';

let __export_SharedDetectDisguiseTrait: typeof i;
class i {
  objects: Set<DisguiseDetectable>;
  constructor() { this.objects = new Set(); }
  add(gameObject: DisguiseDetectable): void { this.objects.add(gameObject); }
  delete(gameObject: DisguiseDetectable): void { this.objects.delete(gameObject); }
  has(gameObject: DisguiseDetectable): boolean { return this.objects.has(gameObject); }
  dispose(): void { this.objects.clear(); }
}
__export_SharedDetectDisguiseTrait = i;
export { __export_SharedDetectDisguiseTrait as SharedDetectDisguiseTrait };
