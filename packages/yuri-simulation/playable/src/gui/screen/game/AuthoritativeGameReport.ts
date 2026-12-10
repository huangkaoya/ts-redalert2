import {
  WolGameReportResult,
  type WolGameReport,
} from "../../../network/WolGameReport";

/**
 * Returns the server-settled result for the current player, but only when the
 * report belongs to the game that is still open on this client.
 */
export function getAuthoritativeGameResult(
  report: WolGameReport,
  gameId: string,
  playerName: string,
): WolGameReportResult | undefined {
  if (report.gameId !== gameId) return undefined;
  const result = report.players.find(
    (player) => player.name === playerName,
  )?.resultType;
  switch (result) {
    case WolGameReportResult.Win:
    case WolGameReportResult.Loss:
    case WolGameReportResult.Draw:
      return result;
    default:
      return undefined;
  }
}
