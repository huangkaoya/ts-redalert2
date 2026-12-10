import * as ActivateSuperWeaponActionModule from '../ActivateSuperWeaponAction';
type ActivateSuperWeaponActionInstance = { game: unknown };
type ActivateSuperWeaponActionConstructor = new (game: unknown) => ActivateSuperWeaponActionInstance;
const ActivateSuperWeaponAction = ActivateSuperWeaponActionModule.ActivateSuperWeaponAction as ActivateSuperWeaponActionConstructor;
let __export_ActivateSuperWeaponActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;
  constructor(game: Game) { this.game = game; }
  create(): ActivateSuperWeaponActionInstance { return new ActivateSuperWeaponAction(this.game); }
}
__export_ActivateSuperWeaponActionFactory = r;
export { __export_ActivateSuperWeaponActionFactory as ActivateSuperWeaponActionFactory };
