import classNames from "classnames";
import { aiUiNames } from "../../../../game/gameopts/constants";
import { WolGameReportResult } from "../../../../network/WolGameReport";
import { formatTimeDuration } from "../../../../util/format";
import { CountryIcon } from "../../../component/CountryIcon";
import { RankIndicator } from "../lobby/component/RankIndicator";
import type { ScoreTableProps } from "./ScoreTypes";
import React from "react";
import { isRaceGameModeId } from "../../../../game/race/RaceMode";
import { formatRaceTime } from "../../../../game/race/RaceTime";
import { formatDisplayNickname } from "../../../../util/nicknameCodec";

interface ScoreChangeProps {
  className: string;
  value: number;
  win: boolean;
}

const h = React.createElement;

export const ScoreTable = ({
  game,
  singlePlayer,
  tournament,
  localPlayer,
  isQuit,
  gameReport,
  strings,
}: ScoreTableProps): React.ReactElement => {
  const raceMode = isRaceGameModeId(game.gameOpts.gameMode);
  const raceSession = raceMode ? game.raceTrait?.session : undefined;
  if (raceMode && !raceSession)
    throw new Error("Race results require the completed race session");
  const standings = raceSession?.standings();
  const combatants = game.getNonNeutralPlayers();
  const players = standings
    ? standings.map((car) => {
        const player = combatants.find(
          (candidate) => candidate.name === car.playerName,
        );
        if (!player)
          throw new Error(`Race result player is missing: ${car.playerName}`);
        return player;
      })
    : combatants
        .filter((player) => !player.isObserver || player.defeated)
        .sort((first, second) => second.score - first.score);
  const showMmr = !raceMode && tournament && gameReport;
  const reportPlayer = !raceMode
    ? gameReport?.players.find(
        (player) =>
          player.name.toLowerCase() === localPlayer.name.toLowerCase(),
      )
    : undefined;
  let result = raceSession
    ? raceSession.winnerName === localPlayer.name
      ? WolGameReportResult.Win
      : !localPlayer.isObserver && (isQuit || raceSession.finished)
        ? WolGameReportResult.Loss
        : undefined
    : reportPlayer?.resultType;

  if (!raceMode && result === undefined) {
    if (
      game.stalemateDetectTrait?.isStale() &&
      game.stalemateDetectTrait.getCountdownTicks() === 0
    ) {
      result = WolGameReportResult.Draw;
    } else if (localPlayer.defeated || isQuit) {
      game.alliances
        .getAllies(localPlayer)
        .filter((player) => !player.isAi && !player.defeated).length ||
        (result = WolGameReportResult.Loss);
    } else {
      localPlayer.isObserver || (result = WolGameReportResult.Win);
    }
  }

  return h(
    "div",
    { className: "score-wrapper" },
    (raceMode ? result !== undefined : result || !singlePlayer) &&
      h(
        "div",
        { className: "score-title" },
        h(
          "div",
          { className: "game-result" },
          result === WolGameReportResult.Win
            ? strings.get("gui:gameresultvictory")
            : result === WolGameReportResult.Draw
              ? strings.get("gui:gameresultdraw")
              : result === WolGameReportResult.Loss
                ? strings.get("gui:gameresultdefeat")
                : "",
        ),
        !raceMode &&
          !gameReport &&
          !singlePlayer &&
          (tournament || result === undefined) &&
          h(
            "div",
            { className: "pending-results" },
            strings.get("gui:gameresultwaiting"),
          ),
        reportPlayer?.points &&
          h(
            "div",
            { className: "points-gain" },
            strings.get("GUI:LadderPoints"),
            " ",
            reportPlayer.points.value,
            " (",
            h(ScoreChange, {
              className: "points-gain-value",
              value: reportPlayer.points.gain,
              win: result === WolGameReportResult.Win,
            }),
            ")",
          ),
      ),
    h(
      "div",
      { className: "score-header" },
      h(
        "div",
        { "data-r-tooltip": strings.get("STT:MPScoreLabelMapName") },
        strings.get("TXT_MAP", game.gameOpts.mapTitle),
      ),
      h(
        "div",
        { "data-r-tooltip": strings.get("STT:MPScoreLabelTime") },
        strings.get("GUI:Time"),
        ": ",
        raceSession
          ? formatRaceTime(raceSession.tick)
          : formatTimeDuration(Math.floor(game.currentTime / 1e3)),
      ),
    ),
    h(
      "table",
      null,
      h(
        "thead",
        null,
        h(
          "tr",
          null,
          h("th", null),
          raceMode
            ? h(
                "th",
                { className: "player-rank", "data-r-tooltip": "名次" },
                "#",
              )
            : h("th", { className: "player-rank" }),
          h(
            "th",
            {
              className: "player-name",
              "data-r-tooltip": strings.get("STT:MPScoreLabelPlayer"),
            },
            strings.get("GUI:Player"),
          ),
          showMmr && h("th", { className: "number" }, strings.get("GUI:MMR")),
          h(
            "th",
            {
              className: "number",
              "data-r-tooltip": raceMode
                ? undefined
                : strings.get("STT:MPScoreLabelKills"),
            },
            raceMode ? "击杀数" : strings.get("GUI:Kills"),
          ),
          h(
            "th",
            {
              className: "number",
              "data-r-tooltip": raceMode
                ? undefined
                : strings.get("STT:MPScoreLabelLosses"),
            },
            raceMode ? "圈数" : strings.get("GUI:Losses"),
          ),
          h(
            "th",
            {
              className: "number",
              "data-r-tooltip": raceMode
                ? undefined
                : strings.get("STT:MPScoreLabelBuilt"),
            },
            raceMode ? "游标" : strings.get("GUI:Built"),
          ),
          h(
            "th",
            {
              className: "number",
              "data-r-tooltip": raceMode
                ? undefined
                : strings.get("STT:MPScoreLabelScore"),
            },
            raceMode ? "用时" : strings.get("GUI:Score"),
          ),
        ),
      ),
      h(
        "tbody",
        null,
        players.map((player, index) => {
          const raceCar = standings?.[index];
          const retiredReason = raceCar?.retiredReason;
          const playerReport = !raceMode
            ? gameReport?.players.find(
                (report) =>
                  report.name.toLowerCase() === player.name.toLowerCase(),
              )
            : undefined;
          const mmr = playerReport?.mmr?.value;
          const mmrGain = playerReport?.mmr?.gain;
          return h(
            "tr",
            { key: index, style: { color: player.color.asHexString() } },
            h("td", null, h(CountryIcon, { country: player.country.name })),
            h(
              "td",
              { className: "player-rank" },
              raceCar
                ? index + 1
                : playerReport &&
                    h(RankIndicator, { playerProfile: playerReport, strings }),
            ),
            h(
              "td",
              {
                className: "player-name",
                "data-r-tooltip": strings.get("STT:MPScoreLabelPlayer"),
              },
              player.isAi &&
                !game.gameOpts.ranked &&
                aiUiNames.get(player.aiDifficulty)
                ? strings.get(aiUiNames.get(player.aiDifficulty)!)
                : formatDisplayNickname(player.name),
            ),
            showMmr &&
              h(
                "td",
                { className: "number player-mmr" },
                mmr ?? "-",
                mmrGain !== undefined &&
                  h(
                    React.Fragment,
                    null,
                    " (",
                    h(ScoreChange, {
                      className: "mmr-gain",
                      value: mmrGain,
                      win: playerReport?.resultType === WolGameReportResult.Win,
                    }),
                    ")",
                  ),
              ),
            h(
              "td",
              {
                className: "number",
                "data-r-tooltip": raceMode
                  ? undefined
                  : strings.get("STT:MPScoreLabelKills"),
              },
              raceCar ? raceCar.kills : player.getUnitsKilled(),
            ),
            h(
              "td",
              {
                className: "number",
                "data-r-tooltip": raceMode
                  ? undefined
                  : strings.get("STT:MPScoreLabelLosses"),
              },
              raceCar
                ? `${raceCar.lap}/${raceSession!.lapsToWin}`
                : player.getUnitsLost(),
            ),
            h(
              "td",
              {
                className: "number",
                "data-r-tooltip": raceMode
                  ? undefined
                  : strings.get("STT:MPScoreLabelBuilt"),
              },
              raceCar
                ? `${raceCar.nextCheckpoint}/${raceSession!.checkpoints.length}`
                : player.getUnitsBuilt(),
            ),
            h(
              "td",
              {
                className: "number",
                "data-r-tooltip": raceMode
                  ? undefined
                  : strings.get("STT:MPScoreLabelScore"),
              },
              raceCar
                ? retiredReason
                  ? retiredReason === "dropped" ? "已断线" : "已退赛"
                  : raceCar.finishedTick === undefined
                  ? raceSession!.finished && raceSession!.winnerName === player.name ? "对手退赛" : "未完赛"
                  : formatRaceTime(raceCar.finishedTick)
                : player.score,
            ),
          );
        }),
      ),
    ),
  );
};

const ScoreChange = ({
  value,
  win,
  className,
}: ScoreChangeProps): React.ReactElement => {
  const prefix = value > 0 ? "+" : value === 0 ? (win ? "+" : "-") : "";
  return h(
    "span",
    { className: classNames(className, { positive: win }) },
    prefix,
    value,
  );
};
