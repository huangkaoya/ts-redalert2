import { BattleControlApi } from './BattleControlApi';

export type BattleControlApiInstance = InstanceType<typeof BattleControlApi>;

let __export_ClientApi: typeof r;
class r {
  battleControl: BattleControlApiInstance;

  constructor() {
    this.battleControl = new BattleControlApi();
  }
}
__export_ClientApi = r;
export { __export_ClientApi as ClientApi };
