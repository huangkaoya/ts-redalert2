import type React from 'react';
import type { AllianceCollection } from '../../../../game/Alliances';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import type { Renderer } from '../../../../engine/gfx/Renderer';
import type { GameOptions } from '../../../../network/gameopt/Parser';
import { LoadInfoParser } from '../../../../network/gameopt/LoadInfoParser';
import type { GservConnection } from '../../../../network/GservConnection';
import type { ValueRef } from '../../../../util/ValueRef';
import type { GameModes } from '../../../../game/ini/GameModes';
import type { HtmlReactElement } from '../../../HtmlReactElement';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import type { JsxRenderable } from '../../../jsx/JsxTypes';
import { jsx } from '../../../jsx/jsx';
import * as DiploFormModule from './DiploForm';
import { CampaignBriefingForm } from './CampaignBriefingForm';
import { getCampaignMission } from '../../../../game/campaign/CampaignMission';
import { LOCAL_SKIRMISH_GAME_ID } from '../../../../game/gameopts/constants';
import { canUseRepeatCapture, isRepeatCaptureEnabled } from '../../../../game/gameopts/RepeatCaptureOption';
import { canUseSkirmishTestMode, getSkirmishTestMode } from '../../../../game/gameopts/SkirmishTestMode';
import { GameMenuController } from './GameMenuController';
import { GameMenuScreen } from '../GameMenuScreen';
import type { DiplomacyPlayer, DiploFormProps, DiploPlayerInfo } from './DiploFormTypes';

interface DiploGame {
  id: string | number;
  alliances: AllianceCollection<DiplomacyPlayer>;
  gameOpts: GameOptions;
  getNonNeutralPlayers(): DiplomacyPlayer[];
  rules: {
    mpDialogSettings: {
      alliesAllowed: boolean | undefined;
      allyChangeAllowed: boolean | undefined;
    };
  };
}

export interface DiploScreenParams {
  game: DiploGame;
  localPlayer: DiplomacyPlayer | undefined;
  isSinglePlayer: boolean;
  chatHistory: DiploFormProps['chatHistory'];
  gservCon: Pick<GservConnection, 'isOpen' | 'onLoadInfo' | 'requestLoadInfo'> | undefined;
  onToggleAlliance: DiploFormProps['onToggleAlliance'];
  onSendMessage: DiploFormProps['onSendMessage'];
  onCancel(): void;
}

export interface DiploScreenJsxRenderer {
  render(element: JsxRenderable): unknown[];
}

const DiploForm: React.ComponentType<DiploFormProps> = DiploFormModule.DiploForm;

let __export_DiploScreen: typeof DiploScreen;
class DiploScreen extends GameMenuScreen<InstanceType<typeof GameMenuController>> {
  strings: StringLookup;
  jsxRenderer: DiploScreenJsxRenderer;
  renderer: Pick<InstanceType<typeof Renderer>, 'onFrame'>;
  gameModes: GameModes;
  taunts: ValueRef<boolean>;
  mutedPlayers: Set<string>;
  disposables: CompositeDisposable;
  form: HtmlReactElement<DiploFormProps> | undefined;
  lastUpdate: number | undefined;
  params: DiploScreenParams | undefined;
  onFrame: (time: number) => void;
  handleConInfoUpdate: (data: string) => void;
  updateForm: () => void;

  constructor(
    strings: StringLookup,
    jsxRenderer: DiploScreenJsxRenderer,
    renderer: Pick<InstanceType<typeof Renderer>, 'onFrame'>,
    gameModes: GameModes,
    taunts: ValueRef<boolean>,
    mutedPlayers: Set<string>,
  ) {
    (super(),
      (this.strings = strings),
      (this.jsxRenderer = jsxRenderer),
      (this.renderer = renderer),
      (this.gameModes = gameModes),
      (this.taunts = taunts),
      (this.mutedPlayers = mutedPlayers),
      (this.disposables = new CompositeDisposable()),
      (this.onFrame = (time) => {
        (!this.lastUpdate || 500 < time - this.lastUpdate) && ((this.lastUpdate = time), this.updateForm());
      }),
      (this.handleConInfoUpdate = (data) => {
        this.form?.applyOptions((options) => {
          options.conInfos = new LoadInfoParser().parse(data);
        });
      }),
      (this.updateForm = () => {
        this.form?.applyOptions((options) => {
          this.params &&
            ((options.playerInfos = this.buildPlayerInfos(this.params.game, this.params.localPlayer)),
            (options.taunts = this.taunts.value),
            (options.messages = this.params.chatHistory?.getAll()));
        });
      }));
  }

  onEnter(params: DiploScreenParams): void {
    (this.controller!.toggleContentAreaVisibility(!0),
      this.initView(params),
      (this.params = params));
    if (getCampaignMission(params.game.gameOpts.campaignId)) return;
    (
      this.renderer.onFrame.subscribe(this.onFrame),
      this.disposables.add(() => this.renderer.onFrame.unsubscribe(this.onFrame)));
    const chatHistory = params.chatHistory;
    chatHistory &&
      (chatHistory.onNewMessage.subscribe(this.updateForm),
      this.disposables.add(() => chatHistory.onNewMessage.unsubscribe(this.updateForm)));
    const gservCon = params.gservCon;
    if (gservCon?.isOpen()) {
      (gservCon.onLoadInfo.subscribe(this.handleConInfoUpdate),
        this.disposables.add(() => gservCon.onLoadInfo.unsubscribe(this.handleConInfoUpdate)),
        gservCon.requestLoadInfo());
      const interval = setInterval(() => {
        gservCon.isOpen() ? gservCon.requestLoadInfo() : this.disposables.dispose();
      }, 1e4);
      this.disposables.add(() => clearInterval(interval));
    }
  }

  initView(params: DiploScreenParams): void {
    const strings = this.strings;
    const campaignMission = getCampaignMission(params.game.gameOpts.campaignId);
    const buttons = [
      {
        label: strings.get('GUI:ResumeMission'),
        tooltip: campaignMission ? strings.get('STT:BriefingButtonReturn') : undefined,
        isBottom: !0,
        onClick: params.onCancel,
      },
    ];
    (this.controller!.setSidebarButtons(buttons), this.controller!.showSidebarButtons());
    if (campaignMission) {
      const [component] = this.jsxRenderer.render(
        jsx(HtmlViewComponent, {
          width: '100%',
          height: '100%',
          component: CampaignBriefingForm,
          props: { mission: campaignMission, strings: this.strings },
        }),
      );
      this.controller!.setMainComponent(component);
      return;
    }
    const { localPlayer, isSinglePlayer, game } = params;
    const testMode = getSkirmishTestMode(game.id, game.gameOpts);
    const skirmishOptions = String(game.id) === LOCAL_SKIRMISH_GAME_ID ? {
      testMode: canUseSkirmishTestMode(game.gameOpts) ? !!testMode : undefined,
      testModeNormalSettlement: testMode?.normalSettlement,
      repeatCapture: canUseRepeatCapture(game.gameOpts) ? isRepeatCaptureEnabled(game) : undefined,
    } : undefined;
    const [component] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        width: '100%',
        height: '100%',
        component: DiploForm,
        innerRef: (form: HtmlReactElement<DiploFormProps>) => (this.form = form),
        props: {
          playerInfos: this.buildPlayerInfos(game, localPlayer),
          localPlayer,
          gameOpts: game.gameOpts,
          skirmishOptions,
          gameModes: this.gameModes,
          taunts: isSinglePlayer ? void 0 : this.taunts.value,
          singlePlayer: isSinglePlayer,
          alliancesAllowed:
            !isSinglePlayer && game.rules.mpDialogSettings.alliesAllowed && game.rules.mpDialogSettings.allyChangeAllowed,
          mapName: game.gameOpts.mapTitle,
          messages: params.chatHistory?.getAll(),
          chatHistory: params.chatHistory,
          onToggleTaunts: (enabled: boolean) => (this.taunts.value = enabled),
          onToggleAlliance: params.onToggleAlliance,
          onToggleChat: (player: DiplomacyPlayer, enabled: boolean) => {
            enabled ? this.mutedPlayers.delete(player.name) : this.mutedPlayers.add(player.name);
          },
          onSendMessage: params.onSendMessage,
          onCancelMessage: (isEmpty: boolean) => isEmpty && params.onCancel(),
          strings: this.strings,
        },
      }),
    );
    (this.controller!.setMainComponent(component), this.disposables.add(() => (this.form = void 0)));
  }

  buildPlayerInfos(game: DiploGame, localPlayer: DiplomacyPlayer | undefined): DiploPlayerInfo[] {
    const alliances = localPlayer ? game.alliances.filterByPlayer(localPlayer) : void 0;
    return game
      .getNonNeutralPlayers()
      .filter((player) => player !== localPlayer)
      .map((player) => ({
        player,
        muted: this.mutedPlayers.has(player.name),
        allianceToggleable:
          !!localPlayer && game.alliances.canRequestAlliance(player) && game.alliances.canFormAlliance(localPlayer, player),
        alliance: alliances?.find((alliance) => alliance.players.first === player || alliance.players.second === player),
      }));
  }

  async onLeave(): Promise<void> {
    ((this.params = void 0),
      this.controller!.hideSidebarButtons(),
      this.controller!.toggleContentAreaVisibility(!1),
      this.disposables.dispose());
  }
}
__export_DiploScreen = DiploScreen;
export { __export_DiploScreen as DiploScreen };
