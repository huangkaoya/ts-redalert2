import type { JsxRenderable } from '../../../jsx/JsxTypes';
import { jsx } from '../../../jsx/jsx';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { LoadInfoParser, type LoadInfo } from '../../../../network/gameopt/LoadInfoParser';
import * as ConInfoFormModule from './ConInfoForm';
import { ScreenType } from './ScreenType';
import { GameMenuScreen } from '../GameMenuScreen';

export interface ConnectionInfoEvent<TPayload> {
  subscribe(listener: (payload: TPayload) => void): void;
  unsubscribe(listener: (payload: TPayload) => void): void;
}

export interface ConnectionInfoForm {
  applyOptions(callback: (options: { conInfos: LoadInfo[] }) => void): void;
  refresh(): void;
}

export interface ConnectionInfoController {
  hideSidebarButtons(): void;
  popScreen(): Promise<void>;
  pushScreen(screen: ScreenType, params: { onCancel: () => void; onQuit: () => void | Promise<void> }): Promise<void>;
  setMainComponent(component: unknown): void;
  setSidebarButtons(buttons: Array<{ label: string; onClick: () => void }>): void;
  showSidebarButtons(): void;
  toggleContentAreaVisibility(visible: boolean): void;
}

export interface ConnectionInfoParams {
  chatHistory: { onNewMessage: ConnectionInfoEvent<unknown> };
  chatNetHandler: { submitMessage(message: unknown, recipient: unknown): void };
  gservCon: {
    isOpen(): boolean;
    onLoadInfo: ConnectionInfoEvent<string>;
    requestLoadInfo(): void;
  };
  localPlayer: unknown;
  onQuit: () => void | Promise<void>;
  players: unknown[];
}

export interface ConnectionInfoJsxRenderer {
  render(element: JsxRenderable): unknown[];
}

const ConInfoForm: unknown = ConInfoFormModule.ConInfoForm;

let __export_ConnectionInfoScreen: typeof c;
class c extends GameMenuScreen<ConnectionInfoController> {
  strings: StringLookup;
  jsxRenderer: ConnectionInfoJsxRenderer;
  messages: unknown[];
  disposables: CompositeDisposable;
  form: ConnectionInfoForm | undefined;
  params: ConnectionInfoParams | undefined;
  handleChatMessage: (message: unknown) => void;
  handleConInfoUpdate: (data: string) => void;

  constructor(strings: StringLookup, jsxRenderer: ConnectionInfoJsxRenderer) {
    (super(),
      (this.strings = strings),
      (this.jsxRenderer = jsxRenderer),
      (this.messages = []),
      (this.disposables = new CompositeDisposable()),
      (this.handleChatMessage = (message) => {
        (this.messages.push(message), this.form!.refresh());
      }),
      (this.handleConInfoUpdate = (data) => {
        this.form!.applyOptions((options) => {
          options.conInfos = new LoadInfoParser().parse(data);
        });
      }));
  }

  onEnter(params: ConnectionInfoParams): void {
    if (((this.params = params), this.controller!.toggleContentAreaVisibility(true), this.initView(params), params.gservCon.isOpen())) {
      (params.gservCon.onLoadInfo.subscribe(this.handleConInfoUpdate),
        this.disposables.add(() => params.gservCon.onLoadInfo.unsubscribe(this.handleConInfoUpdate)),
        params.gservCon.requestLoadInfo());
      const interval = setInterval(() => {
        params.gservCon.isOpen() ? params.gservCon.requestLoadInfo() : this.disposables.dispose();
      }, 1000);
      (this.disposables.add(() => clearInterval(interval)),
        params.chatHistory.onNewMessage.subscribe(this.handleChatMessage),
        this.disposables.add(() => {
          ((this.messages.length = 0), params.chatHistory.onNewMessage.unsubscribe(this.handleChatMessage));
        }));
    }
    this.messages.push({
      text:
        this.strings.get('GUI:ConnectingToPlayers') +
        '...\n' +
        this.strings.get('TXT_RECONNECT_HELP2') +
        ' ' +
        this.strings.get('TXT_RECONNECT_HELP2B'),
    });
  }

  initView(params: ConnectionInfoParams): void {
    const strings = this.strings;
    const buttons = [
      {
        label: strings.get('GUI:AbortMission'),
        onClick: () => {
          this.controller?.pushScreen(ScreenType.QuitConfirm, {
            onQuit: params.onQuit,
            onCancel: () => {
              this.controller?.popScreen();
            },
          });
        },
      },
    ];
    (this.controller!.setSidebarButtons(buttons), this.controller!.showSidebarButtons());
    const [component] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        width: '100%',
        height: '100%',
        component: ConInfoForm,
        innerRef: (form: ConnectionInfoForm) => (this.form = form),
        props: {
          players: params.players,
          localPlayer: params.localPlayer,
          strings: this.strings,
          messages: this.messages,
          chatHistory: params.chatHistory,
          onSendMessage: (event: { value: unknown; recipient: unknown }) => {
            params.chatNetHandler.submitMessage(event.value, event.recipient);
          },
        },
      }),
    );
    (this.controller!.setMainComponent(component), this.disposables.add(() => (this.form = undefined)));
  }

  async onLeave(): Promise<void> {
    ((this.params = undefined),
      this.controller!.hideSidebarButtons(),
      this.controller!.toggleContentAreaVisibility(false),
      this.disposables.dispose());
  }

  async onStack(): Promise<void> {
    this.controller!.hideSidebarButtons();
  }

  onUnstack(): void {
    this.initView(this.params!);
  }
}
__export_ConnectionInfoScreen = c;
export { __export_ConnectionInfoScreen as ConnectionInfoScreen };
