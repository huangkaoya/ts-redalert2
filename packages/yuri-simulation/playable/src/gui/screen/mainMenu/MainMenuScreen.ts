import type { MainMenuScreenController } from './MainMenuScreenTypes';

/**
 * Shared main-menu screen base. Default Controller is MainMenuScreenController so
 * screens can `extends MainMenuScreen` without a per-file ctor bridge.
 */
let __export_MainMenuScreen: typeof i;
class i<Controller = MainMenuScreenController> {
  controller: Controller | undefined;

  setController(controller: Controller | undefined): void {
    this.controller = controller;
  }
}
__export_MainMenuScreen = i;
export { __export_MainMenuScreen as MainMenuScreen };
