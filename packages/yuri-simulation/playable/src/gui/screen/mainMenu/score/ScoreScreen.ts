import { jsx } from "../../../jsx/jsx";
import { HtmlViewComponent } from "../../../jsx/HtmlView";
import { ScoreTable } from "./ScoreTable";
import { CampaignScore } from "./CampaignScore";
import { SideType } from "../../../../game/SideType";
import {
  getCampaignMission,
  getNextCampaignMission,
  type CampaignMission,
} from "../../../../game/campaign/CampaignMission";
import { isSoloSpecialMissionSession } from "../../../../game/scenario/SpecialMission";
import { MusicType } from "../../../../engine/sound/Music";
import { MainMenuScreen } from "../MainMenuScreen";
import { StorageKey } from "../../../../LocalPrefs";
import { Task } from "@puzzl/core/lib/async/Task";
import { OperationCanceledError } from "@puzzl/core/lib/async/cancellation/OperationCanceledError";
import { sleep } from "@puzzl/core/lib/async/sleep";
import type { HtmlReactElement } from "../../../HtmlReactElement";
import type {
  MainMenuJsxRenderer,
  MainMenuStrings,
} from "../MainMenuScreenTypes";
import type { ScoreScreenParams, ScoreTableProps } from "./ScoreTypes";
import type { WolGameReport } from "../../../../network/WolGameReport";
import { ScreenType } from "../ScreenType";
import type { CampaignScreenParams } from "../campaign/CampaignScreen";
import type { loadYuriSovietScoreArt } from "./SovietScoreArt";

interface ScoreBackground {
  img: string;
  pal: string;
}

interface ScoreConfig {
  donateUrl: string | undefined;
}

interface ScoreLocalPrefs {
  getItem(key: StorageKey): string | undefined;
  setItem(key: StorageKey, value: string): boolean;
}

interface ScoreMessageBoxApi {
  confirm(
    prompt: string,
    confirmLabel: string,
    cancelLabel: string,
  ): Promise<boolean>;
}

interface ScoreWolService {
  getLastGameReport(): WolGameReport | undefined;
}

const backgrounds = new Map<SideType, ScoreBackground>([
  [SideType.GDI, { img: "mpascrnl.shp", pal: "mpascrn.pal" }],
  [SideType.Nod, { img: "mpsscrnl.shp", pal: "mpsscrn.pal" }],
  [SideType.ThirdSide, { img: "mpyscrnl.shp", pal: "mpyscrn.pal" }],
]);

type SovietScoreArtLoader = (imageName: string, paletteName: string) => ReturnType<typeof loadYuriSovietScoreArt>;

let __export_ScoreScreen: typeof g;
class g extends MainMenuScreen {
  strings: MainMenuStrings;
  jsxRenderer: MainMenuJsxRenderer;
  messageBoxApi: ScoreMessageBoxApi;
  localPrefs: ScoreLocalPrefs;
  config: ScoreConfig;
  wolService: ScoreWolService;
  musicType: (typeof MusicType)[keyof typeof MusicType];
  title: string | undefined;
  scoreTable: HtmlReactElement<ScoreTableProps> | undefined;
  reportUpdateTask: Task<void> | undefined;
  campaignScore: boolean;

  constructor(
    strings: MainMenuStrings,
    jsxRenderer: MainMenuJsxRenderer,
    messageBoxApi: ScoreMessageBoxApi,
    localPrefs: ScoreLocalPrefs,
    config: ScoreConfig,
    wolService: ScoreWolService,
    private readonly loadSovietScoreArt?: SovietScoreArtLoader,
  ) {
    super();
    this.strings = strings;
    this.jsxRenderer = jsxRenderer;
    this.messageBoxApi = messageBoxApi;
    this.localPrefs = localPrefs;
    this.config = config;
    this.wolService = wolService;
    this.campaignScore = false;
    this.musicType = MusicType.Score;
  }

  async onEnter(params: ScoreScreenParams): Promise<void> {
    const campaignMission = getCampaignMission(params.game.gameOpts?.campaignId);
    const basic = params.game.map?.mapFile?.getSection("Basic");
    const soloSpecialMission = isSoloSpecialMissionSession({
      gameMode: params.game.gameOpts?.gameMode,
      humanPlayers: params.game.gameOpts?.humanPlayers,
      singlePlayer: params.singlePlayer,
    });
    const leaveCampaign =
      !!campaignMission &&
      params.singlePlayer &&
      (params.isQuit || params.won === false);
    const skipCampaignScore =
      !!campaignMission &&
      params.singlePlayer &&
      !params.isQuit &&
      params.won !== false &&
      !!basic?.getBool("SkipScore", false);
    const showCampaignScore =
      !!campaignMission &&
      params.singlePlayer &&
      !params.isQuit &&
      params.won !== false &&
      !skipCampaignScore;
    const leaveSpecialMission =
      soloSpecialMission && (params.isQuit || params.won === false);
    const skipSpecialMissionScore =
      soloSpecialMission &&
      !params.isQuit &&
      params.won !== false &&
      !!basic?.getBool("SkipScore", false);
    const showSpecialMissionScore =
      soloSpecialMission &&
      !params.isQuit &&
      params.won !== false &&
      !skipSpecialMissionScore;
    this.campaignScore =
      showCampaignScore ||
      skipCampaignScore ||
      leaveCampaign ||
      showSpecialMissionScore ||
      skipSpecialMissionScore ||
      leaveSpecialMission;
    if (leaveCampaign) {
      this.controller?.goToScreen(ScreenType.Campaign);
      return;
    }
    if (leaveSpecialMission || skipSpecialMissionScore) {
      this.controller?.goToScreen(params.returnTo.screenType, params.returnTo.params);
      return;
    }
    if (campaignMission && skipCampaignScore) {
      this.continueCampaign(campaignMission, params.game);
      return;
    }
    const showStandaloneScore = showCampaignScore || showSpecialMissionScore;
    this.title = showStandaloneScore
      ? this.strings.get("GUI:StandaloneScore")
      : params.singlePlayer
        ? this.strings.get("GUI:SkirmishScore")
        : this.strings.get("GUI:MultiplayerScore");
    this.controller!.toggleMainVideo(false);
    if (showStandaloneScore) this.initCampaignView(params, campaignMission);
    else await this.initView(params);
    if (!params.singlePlayer && !showStandaloneScore) this.loadGameReport(params.game);
  }

  initCampaignView(
    { game, localPlayer, returnTo }: ScoreScreenParams,
    mission?: CampaignMission,
  ): void {
    this.controller!.setSidebarButtons([
      {
        label: this.strings.get("GUI:Continue"),
        tooltip: this.strings.get("STT:StandScoreButtonReturn"),
        isBottom: true,
        onClick: () => {
          if (mission) this.continueCampaign(mission, game);
          else this.controller?.goToScreen(returnTo.screenType, returnTo.params);
        },
      },
    ]);
    this.controller!.showSidebarButtons();
    const [view] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        width: "100%",
        height: "100%",
        component: CampaignScore,
        props: { game, localPlayer, mission, strings: this.strings },
      }),
    );
    this.controller!.setMainComponent(view);
  }

  continueCampaign(mission: CampaignMission, game: ScoreScreenParams["game"]): void {
    const nextMission = getNextCampaignMission(mission);
    const params = nextMission
      ? ({
          startMissionId: nextMission.id,
          campaignDifficulty: game.gameOpts.campaignDifficulty ?? "easy",
          ...(game.gameOpts.campaignCinemaMode ? { campaignCinemaMode: game.gameOpts.campaignCinemaMode } : {}),
        } satisfies CampaignScreenParams)
      : undefined;
    this.controller?.goToScreen(ScreenType.Campaign, params);
  }

  async initView({
    game,
    localPlayer,
    isQuit,
    singlePlayer,
    tournament,
    returnTo,
  }: ScoreScreenParams): Promise<void> {
    const sideType = localPlayer.country?.side ?? SideType.GDI;
    const background = backgrounds.get(sideType);
    if (!background) throw new Error("Unsupported sideType " + sideType);
    const art = sideType === SideType.Nod && this.loadSovietScoreArt
      ? await this.loadSovietScoreArt(background.img, background.pal)
      : { image: background.img, palette: background.pal };
    (this.controller!.setSidebarButtons([
      {
        label: this.strings.get("GUI:Continue"),
        tooltip: this.strings.get("STT:MPScoreButtonContinue"),
        isBottom: true,
        onClick: () => {
          this.controller?.goToScreen(returnTo.screenType, returnTo.params);
        },
      },
    ]),
      this.controller!.showSidebarButtons());
    const [view] = this.jsxRenderer.render(
      jsx(
        "container",
        { width: "100%", height: "100%" },
        jsx("sprite", art),
        jsx(HtmlViewComponent, {
          width: "100%",
          height: "100%",
          component: ScoreTable,
          innerRef: (table: HtmlReactElement<ScoreTableProps>) =>
            (this.scoreTable = table),
          props: {
            game,
            singlePlayer,
            isQuit,
            localPlayer,
            tournament,
            strings: this.strings,
          },
        }),
      ),
    );
    this.controller!.setMainComponent(view);
  }

  loadGameReport(game: ScoreScreenParams["game"]): void {
    this.reportUpdateTask?.cancel();
    const task = (this.reportUpdateTask = new Task<void>(
      async (cancellationToken) => {
        for (;;) {
          if (cancellationToken.isCancelled()) return;
          const gameReport = this.wolService.getLastGameReport();
          if (gameReport?.gameId === game.id) {
            this.scoreTable?.applyOptions((options) => {
              options.gameReport = gameReport;
            });
            return;
          }
          await sleep(1000, cancellationToken);
        }
      },
    ));
    task.start().catch((error: unknown) => {
      if (!(error instanceof OperationCanceledError)) console.error(error);
    });
  }

  async onLeave(): Promise<void> {
    (this.reportUpdateTask &&
      (this.reportUpdateTask.cancel(), (this.reportUpdateTask = undefined)),
      (this.scoreTable = undefined),
      await this.controller!.hideSidebarButtons());
    const donateUrl = this.campaignScore ? undefined : this.config.donateUrl;
    if (donateUrl) {
      let dismissState = Number(
        this.localPrefs.getItem(StorageKey.DonateBoxState) ?? "0",
      );
      if (dismissState >= 2) {
        const donate = await this.messageBoxApi.confirm(
          this.strings.get("TS:DonatePrompt"),
          this.strings.get("TS:DonateNow"),
          this.strings.get("TS:DonateLater"),
        );
        if (donate) window.open(donateUrl, "_blank");
        this.localPrefs.setItem(StorageKey.DonateBoxState, "-" + Date.now());
        window.gtag?.("event", "donate_dismiss", { donate });
      } else if (dismissState >= 0) {
        this.localPrefs.setItem(
          StorageKey.DonateBoxState,
          String(dismissState + 1),
        );
      } else {
        dismissState = -dismissState;
        if (2592e6 < Date.now() - dismissState)
          this.localPrefs.setItem(StorageKey.DonateBoxState, "0");
      }
    }
  }
}
__export_ScoreScreen = g;
export { __export_ScoreScreen as ScoreScreen };
