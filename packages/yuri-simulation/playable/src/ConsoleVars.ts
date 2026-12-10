import { BoxedVar } from './util/BoxedVar';

let __export_ConsoleVars: typeof r;
class r {
  debugWireframes: BoxedVar<boolean>;
  debugPaths: BoxedVar<boolean>;
  debugText: BoxedVar<boolean>;
  debugBotIndex: BoxedVar<number>;
  debugLogging: BoxedVar<boolean | string>;
  debugGameState: BoxedVar<boolean>;
  forceResolution: BoxedVar<string | undefined>;
  freeCamera: BoxedVar<boolean>;
  fps: BoxedVar<boolean>;
  persistentHoverTags: BoxedVar<boolean>;
  cheatsEnabled: BoxedVar<boolean>;
  fullScreenZoomOut: BoxedVar<number>;
  contentSafety: BoxedVar<boolean>;
  constructor() {
    ((this.debugWireframes = new BoxedVar(!1)), (this.debugPaths = new BoxedVar(!1)), (this.debugText = new BoxedVar(!1)), (this.debugBotIndex = new BoxedVar(0)), (this.debugLogging = new BoxedVar<boolean | string>(!1)), (this.debugGameState = new BoxedVar(!1)), (this.forceResolution = new BoxedVar<string | undefined>(void 0)), (this.freeCamera = new BoxedVar(!1)), (this.fps = new BoxedVar(!1)), (this.persistentHoverTags = new BoxedVar(!1)), (this.cheatsEnabled = new BoxedVar(!1)), (this.fullScreenZoomOut = new BoxedVar(1.3)), (this.contentSafety = new BoxedVar(!1)));
  }
}
__export_ConsoleVars = r;
export { __export_ConsoleVars as ConsoleVars };
