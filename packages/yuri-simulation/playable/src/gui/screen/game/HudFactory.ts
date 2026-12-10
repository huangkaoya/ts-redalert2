import * as HudModule from './component/Hud';
import * as EngineModule from '../../../engine/Engine';
import type {
  HudCameoFilenames,
  HudChatHistory,
  HudCommandBarButtonTypes,
  HudCountdownTimer,
  HudDebugTextEnabled,
  HudDebugTextValue,
  HudImages,
  HudJsxRenderer,
  HudLocalPlayer,
  HudMessageList,
  HudPalettes,
  HudPersistentHoverTags,
  HudPlayers,
  HudSidebarModel,
  HudSideType,
  HudStalemateDetectTrait,
  HudViewport,
} from './component/HudContracts';

export interface HudFactoryUiScene {
  viewport: HudViewport;
}

export interface HudFactoryEngine {
  getImages(): HudImages;
  getPalettes(): HudPalettes;
}

let __export_HudFactory: typeof s;
class s {
  sideType: HudSideType;
  uiScene: HudFactoryUiScene;
  sidebarModel: HudSidebarModel;
  messageList: HudMessageList;
  chatHistory: HudChatHistory;
  debugText: HudDebugTextValue;
  debugTextEnabled: HudDebugTextEnabled;
  localPlayer: HudLocalPlayer;
  players: HudPlayers;
  stalemateDetectTrait: HudStalemateDetectTrait;
  countdownTimer: HudCountdownTimer;
  cameoFilenames: HudCameoFilenames;
  jsxRenderer: HudJsxRenderer;
  strings: StringLookup;
  commandBarButtons: HudCommandBarButtonTypes;
  persistentHoverTags: HudPersistentHoverTags;
  briefingButton: boolean;

  constructor(
    e: HudSideType,
    t: HudFactoryUiScene,
    i: HudSidebarModel,
    r: HudMessageList,
    s: HudChatHistory,
    a: HudDebugTextValue,
    n: HudDebugTextEnabled,
    o: HudLocalPlayer,
    l: HudPlayers,
    c: HudStalemateDetectTrait,
    h: HudCountdownTimer,
    u: HudCameoFilenames,
    d: HudJsxRenderer,
    g: StringLookup,
    p: HudCommandBarButtonTypes,
    m: HudPersistentHoverTags,
    briefingButton = false,
  ) {
    ((this.sideType = e),
      (this.uiScene = t),
      (this.sidebarModel = i),
      (this.messageList = r),
      (this.chatHistory = s),
      (this.debugText = a),
      (this.debugTextEnabled = n),
      (this.localPlayer = o),
      (this.players = l),
      (this.stalemateDetectTrait = c),
      (this.countdownTimer = h),
      (this.cameoFilenames = u),
      (this.jsxRenderer = d),
      (this.strings = g),
      (this.commandBarButtons = p),
      (this.persistentHoverTags = m),
      (this.briefingButton = briefingButton));
  }
  setSidebarModel(e: HudSidebarModel): void {
    this.sidebarModel = e;
  }
  create(): InstanceType<typeof HudModule.Hud> {
    const Engine = EngineModule.Engine as HudFactoryEngine;
    const Hud = HudModule.Hud;
    return new Hud(
      this.sideType,
      this.uiScene.viewport,
      Engine.getImages(),
      Engine.getPalettes(),
      this.cameoFilenames,
      this.sidebarModel,
      this.messageList,
      this.chatHistory,
      this.debugText,
      this.debugTextEnabled,
      this.localPlayer,
      this.players,
      this.stalemateDetectTrait,
      this.countdownTimer,
      this.jsxRenderer,
      this.strings,
      this.commandBarButtons,
      this.persistentHoverTags,
      this.briefingButton,
    );
  }
}
__export_HudFactory = s;
export { __export_HudFactory as HudFactory };
