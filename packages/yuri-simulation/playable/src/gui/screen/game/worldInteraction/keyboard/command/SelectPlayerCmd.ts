import { CenterBaseCmd } from './CenterBaseCmd';
import type {
  CameraPanController,
  MapPanningHelper,
  SelectPlayerGame,
  SelectPlayerRef,
} from './CenterCameraTypes';

let __export_SelectPlayerCmd: typeof i;
class i {
  playerNum: number;
  player: SelectPlayerRef;
  mapPanningHelper: MapPanningHelper;
  cameraPan: CameraPanController;
  game: SelectPlayerGame;
  lastSelectTime: number | undefined;

  constructor(e: number, t: SelectPlayerRef, i: MapPanningHelper, r: CameraPanController, s: SelectPlayerGame) {
    ((this.playerNum = e), (this.player = t), (this.mapPanningHelper = i), (this.cameraPan = r), (this.game = s));
  }
  execute(): void {
    const e = performance.now();
    let t = !0;
    (!this.lastSelectTime || 400 < e - this.lastSelectTime) && ((t = !1), (this.lastSelectTime = e));
    let i: SelectPlayerRef['value'] = void 0;
    const combatants = this.game.getCombatants();
    if (
      (this.playerNum < combatants.length && (i = combatants[this.playerNum]),
      i && (this.player.value === i || (t && !this.player.value)))
    )
      if (t) {
        let e = new CenterBaseCmd(i!, this.game.rules, this.mapPanningHelper, this.cameraPan);
        e.execute();
      } else i = void 0;
    this.player.value = i;
  }
}
__export_SelectPlayerCmd = i;
export { __export_SelectPlayerCmd as SelectPlayerCmd };
