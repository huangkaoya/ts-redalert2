import { GservConnection, type GservTaunt } from '../../../network/GservConnection';
import { CompositeDisposable } from '../../../util/disposable/CompositeDisposable';
import type { ValueRef } from '../../../util/ValueRef';

interface TauntPlayer {
  name: string;
  country?: {
    name: string;
  };
}

interface TauntGame {
  currentTick: number;
  getPlayerByName(name: string): TauntPlayer;
}

interface TauntReplayRecorder {
  recordTaunt(tickNo: number, playerName: string, tauntNo: number): void;
}

interface TauntPlayback {
  playTaunt(player: TauntPlayer & { country: { name: string } }, tauntNo: number): Promise<void>;
}

let __export_TauntHandler: typeof i;
class i {
  gservCon: GservConnection;
  localPlayer: TauntPlayer & { country: { name: string } };
  game: TauntGame;
  replayRecorder: TauntReplayRecorder;
  tauntsEnabled: ValueRef<boolean>;
  tauntPlayback: TauntPlayback;
  mutedPlayers: Set<string>;
  lastTauntTimeByPlayer: Map<string, number>;
  disposables: CompositeDisposable;
  handleMessage: (message: GservTaunt) => void;

  constructor(
    gservCon: GservConnection,
    localPlayer: TauntPlayer & { country: { name: string } },
    game: TauntGame,
    replayRecorder: TauntReplayRecorder,
    tauntsEnabled: ValueRef<boolean>,
    tauntPlayback: TauntPlayback,
    mutedPlayers: Set<string>,
  ) {
    ((this.gservCon = gservCon),
      (this.localPlayer = localPlayer),
      (this.game = game),
      (this.replayRecorder = replayRecorder),
      (this.tauntsEnabled = tauntsEnabled),
      (this.tauntPlayback = tauntPlayback),
      (this.mutedPlayers = mutedPlayers),
      (this.lastTauntTimeByPlayer = new Map()),
      (this.disposables = new CompositeDisposable()),
      (this.handleMessage = (message) => {
        let player: TauntPlayer | undefined;
        !this.tauntsEnabled.value ||
          ((player = this.game.getPlayerByName(message.from)).country &&
            (this.mutedPlayers.has(player!.name) ||
              (this.checkAndUpdateLastTauntTime(player!.name) &&
                (this.recordReplayEvent(player!, message.tauntNo),
                this.tauntPlayback
                  .playTaunt(player! as TauntPlayer & { country: { name: string } }, message.tauntNo)
                  .catch((error) => console.error(error))))));
      }));
  }

  init(): void {
    (this.gservCon.onTaunt.subscribe(this.handleMessage),
      this.disposables.add(() => this.gservCon.onTaunt.unsubscribe(this.handleMessage)));
  }

  sendTaunt(tauntNo: number): void {
    this.checkAndUpdateLastTauntTime(this.localPlayer.name) &&
      this.gservCon.isOpen() &&
      (this.gservCon.sendTaunt(tauntNo),
      this.recordReplayEvent(this.localPlayer, tauntNo),
      this.tauntPlayback.playTaunt(this.localPlayer, tauntNo).catch((error) => console.error(error)));
  }

  checkAndUpdateLastTauntTime(playerName: string): boolean {
    const now = Date.now();
    const lastTauntTime = this.lastTauntTimeByPlayer.get(playerName);
    return !(lastTauntTime && now - lastTauntTime <= 5e3) && (this.lastTauntTimeByPlayer.set(playerName, now), !0);
  }

  recordReplayEvent(player: TauntPlayer, tauntNo: number): void {
    this.replayRecorder.recordTaunt(this.game.currentTick, player.name, tauntNo);
  }

  dispose(): void {
    this.disposables.dispose();
  }
}
__export_TauntHandler = i;
export { __export_TauntHandler as TauntHandler };
