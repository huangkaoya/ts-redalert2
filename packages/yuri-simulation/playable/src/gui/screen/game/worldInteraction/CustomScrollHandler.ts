export type ForceScrollHandler<Direction = unknown> = {
  requestForceScroll(direction: Direction): void;
  cancelForceScroll(): void;
};

let __export_CustomScrollHandler: typeof i;
class i<Direction = unknown> {
  mapScrollHandler: ForceScrollHandler<Direction>;
  isPaused: boolean;

  constructor(mapScrollHandler: ForceScrollHandler<Direction>) {
    ((this.mapScrollHandler = mapScrollHandler), (this.isPaused = !1));
  }
  requestScroll(direction: Direction): void {
    this.isPaused || this.mapScrollHandler.requestForceScroll(direction);
  }
  cancel(): void {
    this.mapScrollHandler.cancelForceScroll();
  }
  pause(): void {
    this.isPaused = !0;
  }
  unpause(): void {
    this.isPaused = !1;
  }
}
__export_CustomScrollHandler = i;
export { __export_CustomScrollHandler as CustomScrollHandler };
