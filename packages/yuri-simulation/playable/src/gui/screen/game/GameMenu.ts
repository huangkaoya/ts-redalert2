import type { AlliancePlayer } from '../../../game/Alliances';
import type { GservConnection } from '../../../network/GservConnection';
import type { ChatInputSubmission } from '../../component/ChatInput';
import type { ChatHistory } from '../../chat/ChatHistory';
import { CompositeDisposable } from '../../../util/disposable/CompositeDisposable';
import { EventDispatcher, type EventLike } from '../../../util/event';
import type { ControllerScreen } from '../Controller';
import { GameMenuController } from './gameMenu/GameMenuController';
import { ScreenType } from './gameMenu/ScreenType';
import type { ConnectionInfoParams } from './gameMenu/ConnectionInfoScreen';
import type { DiploScreenParams } from './gameMenu/DiploScreen';
import type { DiplomacyPlayer } from './gameMenu/DiploFormTypes';

interface GameMenuHud {
  onDiploButtonClick: EventLike<void>;
  onOptButtonClick: EventLike<void>;
  showSidebarMenu(buttons: unknown[]): void;
  hideSidebarMenu(): void;
  setMenuContentComponent(component: unknown): void;
  toggleMenuContentVisibility(visible: boolean): void;
}

interface GameMenuSentry {
  setActiveScreen(screen: string, layer: string): void;
}

type GameMenuControllerInstance = InstanceType<typeof GameMenuController>;
type GameMenuPlayer = DiplomacyPlayer | undefined;

let __export_GameMenu: typeof i;
class i {
  subScreens: Map<ScreenType, ControllerScreen>;
  game: DiploScreenParams['game'];
  localPlayer: GameMenuPlayer;
  chatHistory: InstanceType<typeof ChatHistory> | undefined;
  gservCon: DiploScreenParams['gservCon'];
  isSinglePlayer: boolean;
  isTournament: boolean;
  sentry: GameMenuSentry | undefined;
  disposables: CompositeDisposable;
  controller: GameMenuControllerInstance | undefined;
  private menuSession = 0;
  private unbindHudEvents: (() => void) | undefined;
  _onOpen: EventDispatcher<void, i>;
  _onQuit: EventDispatcher<void, i>;
  _onObserve: EventDispatcher<void, i>;
  _onCancel: EventDispatcher<void, i>;
  _onToggleAlliance: EventDispatcher<boolean, AlliancePlayer>;
  _onSendMessage: EventDispatcher<ChatInputSubmission, i>;

  get onOpen(): EventLike<void, i> {
    return this._onOpen.asEvent();
  }

  get onQuit(): EventLike<void, i> {
    return this._onQuit.asEvent();
  }

  get onObserve(): EventLike<void, i> {
    return this._onObserve.asEvent();
  }

  get onCancel(): EventLike<void, i> {
    return this._onCancel.asEvent();
  }

  get onToggleAlliance(): EventLike<boolean, AlliancePlayer> {
    return this._onToggleAlliance.asEvent();
  }

  get onSendMessage(): EventLike<ChatInputSubmission, i> {
    return this._onSendMessage.asEvent();
  }

  constructor(
    subScreens: Map<ScreenType, ControllerScreen>,
    game: DiploScreenParams['game'],
    localPlayer: GameMenuPlayer,
    chatHistory: InstanceType<typeof ChatHistory> | undefined,
    gservCon: Pick<GservConnection, 'isOpen' | 'onLoadInfo' | 'requestLoadInfo'> | undefined,
    isSinglePlayer: boolean,
    isTournament = !1,
    sentry?: GameMenuSentry,
  ) {
    ((this.subScreens = subScreens),
      (this.game = game),
      (this.localPlayer = localPlayer),
      (this.chatHistory = chatHistory),
      (this.gservCon = gservCon),
      (this.isSinglePlayer = isSinglePlayer),
      (this.isTournament = isTournament),
      (this.sentry = sentry),
      (this.disposables = new CompositeDisposable()),
      (this._onOpen = new EventDispatcher()),
      (this._onQuit = new EventDispatcher()),
      (this._onObserve = new EventDispatcher()),
      (this._onCancel = new EventDispatcher()),
      (this._onToggleAlliance = new EventDispatcher()),
      (this._onSendMessage = new EventDispatcher()));
  }

  init(hud: GameMenuHud): void {
    const controller = new GameMenuController(hud);
    const handleScreenChange = (screenType: unknown) => {
      const screen = screenType as ScreenType | undefined;
      this.sentry?.setActiveScreen(void 0 !== screen ? 'GameMenu:' + ScreenType[screen] : 'GameMenu:<none>', 'game-menu');
    };
    for (const [screenType, screen] of this.subScreens) controller.addScreen(screenType, screen);
    ((this.controller = controller),
      controller.onScreenChange.subscribe(handleScreenChange),
      this.disposables.add(
        controller,
        () => controller.onScreenChange.unsubscribe(handleScreenChange),
        () => (this.controller = void 0),
      ),
      this.bindHudEvents(hud));
  }

  handleHudChange(hud: GameMenuHud): void {
    this.controller && (this.controller.setHud(hud), this.bindHudEvents(hud), this.controller.rerenderCurrentScreen());
  }

  bindHudEvents(hud: GameMenuHud): void {
    this.unbindHudEvents?.();
    const open = () => this.open();
    const openDiplo = () => this.openDiplo();
    hud.onOptButtonClick.subscribe(open);
    hud.onDiploButtonClick.subscribe(openDiplo);
    this.unbindHudEvents = () => {
      hud.onOptButtonClick.unsubscribe(open);
      hud.onDiploButtonClick.unsubscribe(openDiplo);
    };
  }

  private isCurrentMenu(controller: GameMenuControllerInstance, session: number): boolean {
    return this.controller === controller && this.menuSession === session;
  }

  private async finishMenuAction(
    controller: GameMenuControllerInstance,
    session: number,
    event: EventDispatcher<void, i>,
  ): Promise<void> {
    if (!this.isCurrentMenu(controller, session)) return;
    const closingSession = ++this.menuSession;
    await controller.close();
    if (this.isCurrentMenu(controller, closingSession)) event.dispatch(this);
  }

  open(): void {
    const controller = this.controller;
    if (!controller) { console.warn('Menu not initialized'); return; }
    const session = ++this.menuSession;
    this._onOpen.dispatch(this);
    if (!this.isCurrentMenu(controller, session)) return;
    controller.goToScreen(ScreenType.Home, {
      observeAllowed: !(
        this.isTournament ||
        this.isSinglePlayer ||
        void 0 === this.localPlayer ||
        this.localPlayer.isObserver ||
        this.localPlayer.defeated
      ),
      onQuit: () => this.finishMenuAction(controller, session, this._onQuit),
      onObserve: () => this.finishMenuAction(controller, session, this._onObserve),
      onCancel: () => this.finishMenuAction(controller, session, this._onCancel),
    });
  }

  openDiplo(): void {
    const controller = this.controller;
    if (!controller) { console.warn('Menu not initialized'); return; }
    const session = ++this.menuSession;
    this._onOpen.dispatch(this);
    if (!this.isCurrentMenu(controller, session)) return;
    controller.goToScreen(ScreenType.Diplo, {
      game: this.game,
      localPlayer: this.localPlayer,
      isSinglePlayer: this.isSinglePlayer,
      chatHistory: this.chatHistory,
      gservCon: this.gservCon,
      onToggleAlliance: (player: DiplomacyPlayer, enabled: boolean) => {
        if (this.isCurrentMenu(controller, session)) this._onToggleAlliance.dispatch(player, enabled);
      },
      onSendMessage: (message: ChatInputSubmission) => {
        if (this.isCurrentMenu(controller, session)) this._onSendMessage.dispatch(this, message);
      },
      onCancel: () => this.finishMenuAction(controller, session, this._onCancel),
    } satisfies DiploScreenParams);
  }

  openConnectionInfo(
    players: ConnectionInfoParams['players'],
    gservCon: ConnectionInfoParams['gservCon'],
    chatNetHandler: ConnectionInfoParams['chatNetHandler'],
  ): void {
    const controller = this.controller;
    if (!controller) { console.warn('Menu not initialized'); return; }
    const session = ++this.menuSession;
    this._onOpen.dispatch(this);
    if (!this.isCurrentMenu(controller, session)) return;
    controller.goToScreen(ScreenType.ConnectionInfo, {
      players,
      localPlayer: this.localPlayer,
      chatHistory: this.chatHistory as ConnectionInfoParams['chatHistory'],
      chatNetHandler,
      gservCon,
      onQuit: () => this.finishMenuAction(controller, session, this._onQuit),
    } satisfies ConnectionInfoParams);
  }

  close(): void {
    const controller = this.controller;
    if (controller?.getCurrentScreen())
      void this.finishMenuAction(controller, this.menuSession, this._onCancel);
    else if (!controller) console.warn('Menu not initialized');
  }

  getCurrentScreen(): ControllerScreen | undefined {
    return this.controller?.getCurrentScreen() as ControllerScreen | undefined;
  }

  dispose(): void {
    ++this.menuSession;
    this.unbindHudEvents?.();
    this.unbindHudEvents = undefined;
    this.disposables.dispose();
  }
}
__export_GameMenu = i;
export { __export_GameMenu as GameMenu };
