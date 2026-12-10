import {
  ReadonlyPlayerApi,
  type PlayerGameApi,
  type PlayerUnitVisibility,
} from './ReadonlyPlayerApi';

export type { PlayerGameApi, PlayerUnitVisibility };

let __export_PlayerApi: typeof i;
class i<
  PlayerData = unknown,
  Rule = unknown,
  Actions = unknown,
  Production = unknown,
  ObjectData = unknown,
  UnitSnapshot = unknown,
> extends ReadonlyPlayerApi<PlayerData, Rule, Production, ObjectData, UnitSnapshot> {
  actions: Actions;

  constructor(e: string, t: PlayerGameApi<PlayerData, Rule, ObjectData, UnitSnapshot>, i: Actions, r: Production) {
    super(e, t, r);
    this.actions = i;
  }
}
__export_PlayerApi = i;
export { __export_PlayerApi as PlayerApi };
