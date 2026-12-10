let __export_RootScreen: typeof i;
class i<Controller> {
  preventUnload: boolean;
  controller: Controller | undefined;

  constructor() {
    this.preventUnload = false;
  }

  setController(controller: Controller | undefined): void {
    this.controller = controller;
  }
}
__export_RootScreen = i;
export { __export_RootScreen as RootScreen };
