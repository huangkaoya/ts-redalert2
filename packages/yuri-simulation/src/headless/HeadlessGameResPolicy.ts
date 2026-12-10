import { GameResType } from "../network/gameres/GameResType";

export interface HeadlessLocalPlayerOutcome {
  defeated?: boolean;
  resigned?: boolean;
}

export function isValidQueuedResignCompletion(
  localPlayer: HeadlessLocalPlayerOutcome | undefined,
  completionStatus: GameResType | undefined,
): boolean {
  if (completionStatus === GameResType.Resign) return true;
  return (
    completionStatus === GameResType.Loss &&
    localPlayer?.defeated === true &&
    localPlayer.resigned !== true
  );
}
