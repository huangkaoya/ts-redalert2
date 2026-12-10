import * as __dep0 from './ScreenType';
(function (e) {
  0;
})(__dep0);

export interface GameMenuQuitConfirmParams {
  observeAllowed?: boolean;
  onQuit: () => void | Promise<void>;
  onObserve?: () => void | Promise<void>;
  onCancel: () => void | Promise<void>;
}
