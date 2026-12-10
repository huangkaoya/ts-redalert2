export interface RadarPlayerState<Event = unknown> {
  activeEvents: Event[];
  isDisabled(): boolean;
  setDisabled(disabled: boolean): void;
}

let __export_RadarTrait: typeof i;
class i<Event = unknown> implements RadarPlayerState<Event> {
  disabled: boolean;
  activeEvents: Event[];

  constructor() {
    ((this.disabled = !0), (this.activeEvents = []));
  }
  isDisabled(): boolean {
    return this.disabled;
  }
  setDisabled(disabled: boolean): void {
    this.disabled = disabled;
  }
}
__export_RadarTrait = i;
export { __export_RadarTrait as RadarTrait };
