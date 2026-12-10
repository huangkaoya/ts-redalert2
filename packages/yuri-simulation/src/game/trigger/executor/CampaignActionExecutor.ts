import { parseOptionalScenarioTeamId } from '../../../data/map/team/parseOptionalScenarioTeamId';
import { TriggerActionType } from '../../../data/map/trigger/TriggerActionType';
import type { ScenarioMovieMode } from '../../campaign/CampaignMission';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';

type CampaignActionRuntime = {
  scenarioTeamRuntime?: {
    allToHunt(houseId: number): void;
    centerCameraAtWaypoint(waypoint: number): void;
    createParticleSystem(systemIndex: number, waypoint: number): void;
    destroyTeam(teamId: string): void;
    flashCameo(objectIndex: number, duration: number): void;
    flashTeam(teamId: string, duration: number): void;
    lockInput(locked: boolean): void;
    moveCameraToWaypoint(waypoint: number, speed: number): void;
    playMovie(movieIndex: number, mode: ScenarioMovieMode): void;
    playMusic(theme: string): void;
    removeParticleSystem(systemIndex: number, waypoint: number): void;
    productionBegins(houseId: number): void;
    setAutocreate(houseId: number, enabled: boolean): void;
    setAutoBaseBuilding(houseName: string, enabled: boolean): void;
    setAiTriggers(house: number | string, enabled: boolean): void;
    setAiTriggerRatio(houseName: string | undefined, ratio: number): void;
    setIonStorm(active: boolean, duration?: number): void;
    setPreferredTarget(house: number | string, targetType: number): void;
    setSidebarTab(tab: number): void;
    setTeamRatio(house: number | string, category: 'aircraft' | 'infantry' | 'units', ratio: number): void;
  };
};
type CampaignTriggerAction = TriggerActionWithParams & { type: TriggerActionType };

/** Delegates campaign-control actions to the deterministic scenario runtime. */
export class CampaignActionExecutor extends TriggerExecutor<CampaignTriggerAction, TriggerRefWithHouseName> {
  execute(game: CampaignActionRuntime): void {
    const runtime = game.scenarioTeamRuntime;
    // The runtime owns map-authored campaign actions and native skirmish AI.
    if (!runtime) return;
    const value = Number(this.action.params[1]);
    const location = Number(this.action.params[6]);
    switch (this.action.type) {
      case TriggerActionType.ProductionBegins: runtime.productionBegins(value); break;
      case TriggerActionType.AutocreateBegins: runtime.setAutocreate(value, true); break;
      case TriggerActionType.AutoBaseBuilding:
        runtime.setAutoBaseBuilding(this.trigger.houseName ?? '', value !== 0);
        break;
      case TriggerActionType.DestroyTeam: {
        const teamId = parseOptionalScenarioTeamId(this.action.params[1]);
        if (!teamId) {
          console.warn('Campaign DestroyTeam has no team id');
          return;
        }
        runtime.destroyTeam(teamId);
        break;
      }
      case TriggerActionType.AllToHunt: runtime.allToHunt(value); break;
      case TriggerActionType.PlayMovie: runtime.playMovie(value, 'fullscreen'); break;
      case TriggerActionType.PlayIngameMovie: runtime.playMovie(value, 'radar'); break;
      case TriggerActionType.PlayIngameMovieAndPause: runtime.playMovie(value, 'radar-pause'); break;
      case TriggerActionType.PlayMusicTheme: runtime.playMusic(String(this.action.params[1])); break;
      case TriggerActionType.PreferredTarget: runtime.setPreferredTarget(this.trigger.houseName ?? value, value); break;
      case TriggerActionType.IonStormStart: runtime.setIonStorm(true, value); break;
      case TriggerActionType.IonStormStop: runtime.setIonStorm(false); break;
      case TriggerActionType.LockInput: runtime.lockInput(true); break;
      case TriggerActionType.UnlockInput: runtime.lockInput(false); break;
      case TriggerActionType.MoveCameraToWaypoint: runtime.moveCameraToWaypoint(location, value); break;
      case TriggerActionType.AITriggersBegin:
      case TriggerActionType.AITriggersStop: {
        const house = value === 8997 ? this.trigger.houseName : value;
        if (house !== undefined && house !== -1) runtime.setAiTriggers(house, this.action.type === TriggerActionType.AITriggersBegin);
        break;
      }
      case TriggerActionType.RatioOfAITriggerTeams: runtime.setAiTriggerRatio(this.trigger.houseName, value); break;
      case TriggerActionType.RatioOfTeamAircraft: runtime.setTeamRatio(this.trigger.houseName ?? value, 'aircraft', value); break;
      case TriggerActionType.RatioOfTeamInfantry: runtime.setTeamRatio(this.trigger.houseName ?? value, 'infantry', value); break;
      case TriggerActionType.RatioOfTeamUnits: runtime.setTeamRatio(this.trigger.houseName ?? value, 'units', value); break;
      case TriggerActionType.FlashTeam: {
        const teamId = parseOptionalScenarioTeamId(this.action.params[1]);
        if (!teamId) {
          console.warn('Campaign FlashTeam has no team id');
          return;
        }
        runtime.flashTeam(teamId, location);
        break;
      }
      case TriggerActionType.CenterCameraAtWaypoint: runtime.centerCameraAtWaypoint(location); break;
      case TriggerActionType.SetTabTo: runtime.setSidebarTab(value); break;
      case TriggerActionType.FlashCameo: runtime.flashCameo(value, location); break;
      case TriggerActionType.CreateParticleSystem: runtime.createParticleSystem(value, location); break;
      case TriggerActionType.RemoveParticleSystem: runtime.removeParticleSystem(value, location); break;
      default: throw new Error(`Unsupported delegated campaign action ${TriggerActionType[this.action.type]}`);
    }
  }
}
