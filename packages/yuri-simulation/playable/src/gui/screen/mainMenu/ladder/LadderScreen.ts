import * as React from "react";
import { OperationCanceledError } from "@puzzl/core/lib/async/cancellation";
import { Task } from "@puzzl/core/lib/async/Task";
import type * as ErrorHandlerModule from "../../../../ErrorHandler";
import { HtmlReactElement } from "../../../HtmlReactElement";
import { HtmlViewComponent } from "../../../jsx/HtmlView";
import { jsx } from "../../../jsx/jsx";
import type * as MessageBoxApiModule from "../../../component/MessageBoxApi";
import { ServerRegions } from "../../../../network/ServerRegions";
import { DownloadError } from "../../../../network/HttpRequest";
import type { LadderHead } from "../../../../network/ladder/LadderHead";
import type { PlayerProfile } from "../../../../network/ladder/PlayerProfile";
import {
  WLadderService,
  type LadderRungSearchResult,
  type LadderSeason,
} from "../../../../network/ladder/WLadderService";
import { LadderType } from "../../../../network/ladder/wladderConfig";
import { CompositeDisposable } from "../../../../util/disposable/CompositeDisposable";
import { encodeWireNickname } from "../../../../util/nicknameCodec";
import { MainMenuScreen } from "../MainMenuScreen";
import type {
  MainMenuJsxRenderer,
  MainMenuStrings,
} from "../MainMenuScreenTypes";
import { Ladder } from "./component/Ladder";
import type { LadderScreenParams, LadderViewProps } from "./LadderTypes";

type LadderNavigationReason = "season" | "ladder" | "search" | "type";
type LadderSearchTarget = PlayerProfile | string | undefined;
type LadderPage = {
  head: LadderHead;
  players: LadderRungSearchResult;
  start: number;
};

let __export_LadderScreen: typeof d;
class d extends MainMenuScreen {
  static PLAYERS_PER_PAGE: number;

  readonly disposables: CompositeDisposable;
  ladder: HtmlReactElement<LadderViewProps> | undefined;
  isBusy: boolean | undefined;
  season: string | undefined;
  selectedLadderType: LadderType | undefined;
  selectedLadder: LadderHead | undefined;
  selectedPlayer: PlayerProfile | undefined;
  startIndex: number | undefined;
  totalCount: number | undefined;
  seasonDetails: LadderSeason | undefined;
  asyncTask: Task<void> | undefined;
  title: string;

  constructor(
    readonly wladderService: WLadderService,
    readonly jsxRenderer: MainMenuJsxRenderer,
    readonly errorHandler: InstanceType<typeof ErrorHandlerModule.ErrorHandler>,
    readonly messageBoxApi: InstanceType<
      typeof MessageBoxApiModule.MessageBoxApi
    >,
    readonly serverRegions: ServerRegions,
    readonly strings: MainMenuStrings,
    readonly clientLocale: string,
  ) {
    super();
    this.title = this.strings.get("GUI:Ladder");
    this.disposables = new CompositeDisposable();
  }

  async onEnter(params: LadderScreenParams): Promise<void> {
    this.ladder = undefined;
    this.isBusy = false;
    this.season = WLadderService.CURRENT_SEASON;
    this.selectedLadderType = params.ladderType;
    this.selectedLadder = params.highlightPlayer?.ladder;
    this.selectedPlayer = params.highlightPlayer;
    this.startIndex = this.computePageStartIndex(params.highlightPlayer?.rank);
    this.initSidebar();
    this.initView();
    try {
      await this.fetchInitial(
        this.selectedLadderType,
        this.season,
        this.selectedLadder,
        params.highlightPlayer,
        this.startIndex,
      );
    } catch (error: unknown) {
      if (!(error instanceof OperationCanceledError))
        this.handleError(error, this.strings.get("TS:DownloadFailed"), {
          fatal: true,
        });
    }
  }

  computePageStartIndex(rank: number | undefined): number {
    let start = 1;
    if (rank !== undefined)
      start += Math.floor((rank - 1) / d.PLAYERS_PER_PAGE) * d.PLAYERS_PER_PAGE;
    return start;
  }

  initSidebar(): void {
    this.controller?.setSidebarButtons([
      {
        label: this.strings.get("GUI:Back"),
        isBottom: true,
        onClick: () => {
          this.controller?.popScreen();
        },
      },
    ]);
    this.controller?.showSidebarButtons();
  }

  async fetchInitial(
    ladderType: LadderType | undefined,
    season: string,
    selectedLadder: LadderHead | undefined,
    selectedPlayer: PlayerProfile | undefined,
    start: number,
  ): Promise<void> {
    await this.runTaskAsync(async (cancelToken) => {
      const seasons = await this.wladderService.getSeasons(cancelToken);
      const seasonDetails = await this.wladderService.getSeason(
        season,
        this.clientLocale,
        cancelToken,
      );
      this.seasonDetails = seasonDetails;
      if (
        this.selectedLadderType &&
        !seasonDetails.ladders.some(
          (ladder) => ladder.type === this.selectedLadderType,
        )
      )
        this.selectedLadderType = seasonDetails.ladders[0]?.type;
      const ladders = this.buildLadderList(
        ladderType,
        seasonDetails,
        selectedLadder,
      );
      selectedLadder = this.selectedLadder = selectedLadder
        ? ladders.find((ladder) => ladder.id === selectedLadder!.id)
        : undefined;
      if (selectedLadder) {
        try {
          const players = await this.wladderService.rungSearch(
            start,
            d.PLAYERS_PER_PAGE + 1,
            ladderType!,
            season,
            selectedLadder.id,
            cancelToken,
          );
          this.updateView(
            { head: selectedLadder, players, start },
            selectedPlayer,
            seasonDetails,
            ladders,
          );
        } catch (error: unknown) {
          if (!(error instanceof DownloadError && error.statusCode === 404))
            throw error;
          this.updateView(undefined, selectedPlayer, seasonDetails, ladders);
        }
      } else this.updateView(undefined, selectedPlayer, seasonDetails, ladders);
      if (seasons.length > 1)
        this.ladder?.applyOptions((options) => {
          options.seasons = seasons;
        });
    });
  }

  buildLadderList(
    ladderType: LadderType | undefined,
    seasonDetails: LadderSeason,
    selectedLadder: LadderHead | undefined,
    selectedPlayer?: PlayerProfile,
  ): LadderHead[] {
    const ladders = seasonDetails.ladders.filter(
      (ladder) => ladder.type === ladderType,
    );
    if (
      selectedLadder &&
      !ladders.some((ladder) => ladder.id === selectedLadder.id)
    )
      ladders.push(selectedLadder);
    const playerLadder = selectedPlayer?.ladder;
    if (
      playerLadder &&
      playerLadder !== selectedLadder &&
      !ladders.some((ladder) => ladder.id === playerLadder.id)
    )
      ladders.push(playerLadder);
    return ladders;
  }

  fetchSeasonLadder(
    season: string,
    selectedLadder: LadderHead | undefined,
    target: LadderSearchTarget,
    reason: LadderNavigationReason,
  ): void {
    this.runTaskAsync(async (cancelToken) => {
      let seasonDetails = this.seasonDetails;
      if (reason === "season") {
        seasonDetails = await this.wladderService.getSeason(
          season,
          this.clientLocale,
          cancelToken,
        );
        this.seasonDetails = seasonDetails;
        if (
          this.selectedLadderType &&
          !seasonDetails.ladders.some(
            (ladder) => ladder.type === this.selectedLadderType,
          )
        )
          this.selectedLadderType = seasonDetails.ladders[0]?.type;
      }
      let player: PlayerProfile | undefined;
      if (reason !== "ladder" && target) {
        const playerName = typeof target === "string" ? target : target.name;
        if (
          this.selectedLadderType ||
          seasonDetails?.ladders.some(
            (ladder) => ladder.type === LadderType.Solo1v1,
          )
        )
          [player] = await this.wladderService.listSearch(
            [playerName],
            cancelToken,
            this.selectedLadderType,
            season,
            this.clientLocale,
          );
        if (reason === "search") {
          if (!player || !player.rank) {
            this.messageBoxApi.show(
              this.strings.get("TXT_NOT_IN_LADDER"),
              this.strings.get("GUI:OK"),
            );
            return;
          }
          this.selectedPlayer = player;
        } else if (player) this.selectedPlayer = player;
        selectedLadder = player?.ladder;
      }
      let ladders: LadderHead[] | undefined;
      if (seasonDetails) {
        ladders = this.buildLadderList(
          this.selectedLadderType,
          seasonDetails,
          selectedLadder,
          player ?? (reason === "ladder" ? this.selectedPlayer : undefined),
        );
        selectedLadder = this.selectedLadder = selectedLadder
          ? ladders.find((ladder) => ladder.id === selectedLadder!.id)
          : ladders[0];
      }
      if (selectedLadder) {
        let start = 1;
        if (player) start = this.computePageStartIndex(player.rank);
        const players = await this.wladderService.rungSearch(
          start,
          d.PLAYERS_PER_PAGE + 1,
          this.selectedLadderType!,
          season,
          selectedLadder.id,
          cancelToken,
        );
        this.updateView(
          { head: selectedLadder, players, start },
          player ?? this.selectedPlayer,
          this.seasonDetails,
          ladders,
        );
      } else
        this.updateView(
          undefined,
          player ?? this.selectedPlayer,
          this.seasonDetails,
          ladders,
        );
    }).catch((error: unknown) => {
      if (!(error instanceof OperationCanceledError))
        this.handleError(error, this.strings.get("TS:DownloadFailed"));
    });
  }

  fetchLadderPage(start: number): void {
    this.runTaskAsync(async (cancelToken) => {
      if (this.selectedLadder !== undefined) {
        const players = await this.wladderService.rungSearch(
          start,
          d.PLAYERS_PER_PAGE + 1,
          this.selectedLadderType!,
          this.season!,
          this.selectedLadder.id,
          cancelToken,
        );
        this.updateView(
          { head: this.selectedLadder, players, start },
          this.selectedPlayer,
        );
      }
    }).catch((error: unknown) => {
      if (!(error instanceof OperationCanceledError))
        this.handleError(error, this.strings.get("TS:DownloadFailed"));
    });
  }

  async runTaskAsync(
    callback: ConstructorParameters<typeof Task<void>>[0],
  ): Promise<Task<void>> {
    this.asyncTask?.cancel();
    const task = (this.asyncTask = new Task<void>(callback));
    try {
      this.isBusy = true;
      this.ladder?.applyOptions((options) => {
        options.disabled = true;
      });
      await task.start();
    } finally {
      this.isBusy = false;
      this.ladder?.applyOptions((options) => {
        options.disabled = false;
      });
    }
    return task;
  }

  initView(): void {
    const [view] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        component: Ladder,
        innerRef: (ladder: HtmlReactElement<LadderViewProps>) =>
          (this.ladder = ladder),
        props: {
          players: undefined,
          highlightPlayer: this.selectedPlayer?.name,
          hasPrevPage: false,
          hasNextPage: false,
          seasons: undefined,
          selectedSeason: this.season!,
          seasonDetails: this.seasonDetails,
          ladders: undefined,
          selectedLadder: this.selectedLadder,
          strings: this.strings,
          serverRegion: this.serverRegions.getSelectedRegion(),
          disabled: this.isBusy!,
          onFirstPageClick: () => {
            if (this.ladder) this.fetchLadderPage(1);
          },
          onPrevPageClick: () => {
            if (this.ladder)
              this.fetchLadderPage(
                Math.max(1, this.startIndex! - d.PLAYERS_PER_PAGE),
              );
          },
          onNextPageClick: () => {
            if (this.ladder)
              this.fetchLadderPage(this.startIndex! + d.PLAYERS_PER_PAGE);
          },
          onLastPageClick: () => {
            if (this.ladder && this.totalCount !== undefined)
              this.fetchLadderPage(this.computePageStartIndex(this.totalCount));
          },
          onPlayerSearch: (playerName: string) => {
            if (this.ladder)
              this.fetchSeasonLadder(
                this.season!,
                this.selectedLadder,
                playerName,
                "search",
              );
          },
          onSeasonSelect: (season: string) => {
            this.season = season;
            if (this.ladder)
              this.fetchSeasonLadder(
                season,
                this.selectedLadder,
                this.selectedPlayer,
                "season",
              );
          },
          onLadderSelect: (ladder: LadderHead) => {
            this.selectedLadder = ladder;
            if (this.ladder)
              this.fetchSeasonLadder(
                this.season!,
                ladder,
                this.selectedPlayer,
                "ladder",
              );
          },
          onLadderTypeSelect: (ladderType: LadderType) => {
            this.selectedLadderType = ladderType;
            this.selectedLadder = undefined;
            if (this.ladder)
              this.fetchSeasonLadder(
                this.season!,
                this.selectedLadder,
                this.selectedPlayer,
                "type",
              );
          },
        } satisfies LadderViewProps,
      }),
    );
    this.controller?.setMainComponent(view);
  }

  updateView(
    page: LadderPage | undefined,
    highlightedPlayer: PlayerProfile | undefined,
    seasonDetails?: LadderSeason,
    ladders?: LadderHead[],
  ): void {
    this.startIndex = page?.start ?? 0;
    this.totalCount = page?.players.totalCount ?? 0;
    this.ladder?.applyOptions((options) => {
      if (seasonDetails) {
        options.seasonDetails = seasonDetails;
        options.selectedSeason = this.season!;
      }
      if (ladders) options.ladders = ladders;
      options.selectedLadder = page?.head;
      options.highlightPlayer = highlightedPlayer?.name;
      options.players =
        page?.players.records.slice(0, d.PLAYERS_PER_PAGE) ?? [];
      options.hasPrevPage = this.startIndex! > 1;
      options.hasNextPage =
        (page?.players.records.length ?? 0) > d.PLAYERS_PER_PAGE;
    });
  }

  handleError(
    error: unknown,
    message: string,
    { fatal }: { fatal?: boolean } = {},
  ): void {
    this.errorHandler.handle(error, message, () => {
      if (fatal) this.controller?.popScreen();
    });
  }

  async onLeave(): Promise<void> {
    this.disposables.dispose();
    this.ladder = undefined;
    if (this.asyncTask) {
      this.asyncTask.cancel();
      this.asyncTask = undefined;
    }
    await this.controller?.hideSidebarButtons();
  }
}
d.PLAYERS_PER_PAGE = 20;
__export_LadderScreen = d;
export { __export_LadderScreen as LadderScreen };
