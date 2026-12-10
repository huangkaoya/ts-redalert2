import * as __dep0 from '../../data/map/trigger/TriggerActionType';
import * as __dep1 from './executor/AddSuperWeaponExecutor';
import * as __dep2 from './executor/ApplyDamageExecutor';
import * as __dep3 from './executor/ChangeHouseAllExecutor';
import * as __dep4 from './executor/ChangeHouseExecutor';
import * as __dep5 from './executor/CheerExecutor';
import * as __dep6 from './executor/CreateCrateExecutor';
import * as __dep7 from './executor/CreateRadarEventExecutor';
import * as __dep8 from './executor/DestroyObjectExecutor';
import * as __dep9 from './executor/DestroyTagExecutor';
import * as __dep10 from './executor/DestroyTriggerExecutor';
import * as __dep11 from './executor/DetonateWarheadExecutor';
import * as __dep12 from './executor/EvictOccupiersExecutor';
import * as __dep13 from './executor/FireSaleExecutor';
import * as __dep14 from './executor/ForceEndExecutor';
import * as __dep15 from './executor/ForceTriggerExecutor';
import * as __dep16 from './executor/GlobalVariableExecutor';
import * as __dep17 from './executor/IronCurtainExecutor';
import * as __dep18 from './executor/LightningStrikeExecutor';
import * as __dep19 from './executor/LocalVariableExecutor';
import * as __dep20 from './executor/NoActionExecutor';
import * as __dep21 from './executor/NukeStrikeExecutor';
import * as __dep22 from './executor/PlayAnimAtExecutor';
import * as __dep23 from './executor/PlaySoundFxAtExecutor';
import * as __dep24 from './executor/PlaySoundFxExecutor';
import * as __dep25 from './executor/PlaySpeechExecutor';
import * as __dep26 from './executor/ReshroudMapExecutor';
import * as __dep27 from './executor/ResizePlayerViewExecutor';
import * as __dep28 from './executor/RevealAroundWaypointExecutor';
import * as __dep29 from './executor/RevealMapExecutor';
import * as __dep30 from './executor/SellBuildingExecutor';
import * as __dep31 from './executor/SetAmbientLightExecutor';
import * as __dep32 from './executor/SetAmbientRateExecutor';
import * as __dep33 from './executor/SetAmbientStepExecutor';
import * as __dep34 from './executor/StopSoundFxAtExecutor';
import * as __dep35 from './executor/TextTriggerExecutor';
import * as __dep36 from './executor/TimerExtendExecutor';
import * as __dep37 from './executor/TimerSetExecutor';
import * as __dep38 from './executor/TimerShortenExecutor';
import * as __dep39 from './executor/TimerStartExecutor';
import * as __dep40 from './executor/TimerStopExecutor';
import * as __dep41 from './executor/TimerTextExecutor';
import * as __dep42 from './executor/ToggleTriggerExecutor';
import * as __dep43 from './executor/TurnOnOffBuildingExecutor';
import * as __dep44 from './executor/UnrevealAroundWaypointExecutor';
import type { TriggerActionWithParams, TriggerRef } from './TriggerExecutor';
import { MakeAllyExecutor } from './executor/MakeAllyExecutor';
import { ScenarioEndExecutor } from './executor/ScenarioEndExecutor';
import { ScenarioTeamExecutor } from './executor/ScenarioTeamExecutor';
import { CampaignActionExecutor } from './executor/CampaignActionExecutor';
import { MakeEnemyExecutor } from './executor/MakeEnemyExecutor';
import { DestroyHouseObjectsExecutor } from './executor/DestroyHouseObjectsExecutor';
import { DropZoneFlareExecutor } from './executor/DropZoneFlareExecutor';
import { CreateBuildingExecutor } from './executor/CreateBuildingExecutor';
import { RetintExecutor } from './executor/RetintExecutor';
import { ClearAllSmudgesExecutor } from './executor/ClearAllSmudgesExecutor';
import { PlaySoundFxRandomExecutor } from './executor/PlaySoundFxRandomExecutor';
import { SetSuperWeaponChargeExecutor } from './executor/SetSuperWeaponChargeExecutor';
import { AnnounceLoseExecutor } from './executor/AnnounceLoseExecutor';
import { AnnounceWinExecutor } from './executor/AnnounceWinExecutor';
import { FlashBuildingsOfTypeExecutor } from './executor/FlashBuildingsOfTypeExecutor';
import { MeteorShowerExecutor } from './executor/MeteorShowerExecutor';
import { VeinGrowthExecutor } from './executor/VeinGrowthExecutor';
import { TiberiumGrowthExecutor } from './executor/TiberiumGrowthExecutor';
import { YuriScenarioActionExecutor } from './executor/YuriScenarioActionExecutor';
import { CombatLightFlashExecutor } from './executor/CombatLightFlashExecutor';

type FactoryAction = Omit<TriggerActionWithParams, 'params'> & { params: string[]; type: number };
type TriggerExecutorFactoryInstance = { create(action: FactoryAction, trigger: TriggerRef): object };
type TriggerExecutorFactoryConstructor = new () => TriggerExecutorFactoryInstance;
let __export_TriggerExecutorFactory: TriggerExecutorFactoryConstructor;
var i: typeof __dep0, r: typeof __dep1, s: typeof __dep2, a: typeof __dep3, n: typeof __dep4, o: typeof __dep5, l: typeof __dep6, c: typeof __dep7, h: typeof __dep8, u: typeof __dep9, d: typeof __dep10, g: typeof __dep11, p: typeof __dep12, m: typeof __dep13, f: typeof __dep14, y: typeof __dep15, T: typeof __dep16, v: typeof __dep17, b: typeof __dep18, S: typeof __dep19, w: typeof __dep20, E: typeof __dep21, C: typeof __dep22, x: typeof __dep23, O: typeof __dep24, A: typeof __dep25, M: typeof __dep26, R: typeof __dep27, P: typeof __dep28, I: typeof __dep29, k: typeof __dep30, B: typeof __dep31, N: typeof __dep32, j: typeof __dep33, L: typeof __dep34, D: typeof __dep35, F: typeof __dep36, _: typeof __dep37, U: typeof __dep38, H: typeof __dep39, G: typeof __dep40, V: typeof __dep41, W: typeof __dep42, z: typeof __dep43, K: typeof __dep44, q: TriggerExecutorFactoryConstructor;
(function (e) {
  i = e;
})(__dep0);
(function (e) {
  r = e;
})(__dep1);
(function (e) {
  s = e;
})(__dep2);
(function (e) {
  a = e;
})(__dep3);
(function (e) {
  n = e;
})(__dep4);
(function (e) {
  o = e;
})(__dep5);
(function (e) {
  l = e;
})(__dep6);
(function (e) {
  c = e;
})(__dep7);
(function (e) {
  h = e;
})(__dep8);
(function (e) {
  u = e;
})(__dep9);
(function (e) {
  d = e;
})(__dep10);
(function (e) {
  g = e;
})(__dep11);
(function (e) {
  p = e;
})(__dep12);
(function (e) {
  m = e;
})(__dep13);
(function (e) {
  f = e;
})(__dep14);
(function (e) {
  y = e;
})(__dep15);
(function (e) {
  T = e;
})(__dep16);
(function (e) {
  v = e;
})(__dep17);
(function (e) {
  b = e;
})(__dep18);
(function (e) {
  S = e;
})(__dep19);
(function (e) {
  w = e;
})(__dep20);
(function (e) {
  E = e;
})(__dep21);
(function (e) {
  C = e;
})(__dep22);
(function (e) {
  x = e;
})(__dep23);
(function (e) {
  O = e;
})(__dep24);
(function (e) {
  A = e;
})(__dep25);
(function (e) {
  M = e;
})(__dep26);
(function (e) {
  R = e;
})(__dep27);
(function (e) {
  P = e;
})(__dep28);
(function (e) {
  I = e;
})(__dep29);
(function (e) {
  k = e;
})(__dep30);
(function (e) {
  B = e;
})(__dep31);
(function (e) {
  N = e;
})(__dep32);
(function (e) {
  j = e;
})(__dep33);
(function (e) {
  L = e;
})(__dep34);
(function (e) {
  D = e;
})(__dep35);
(function (e) {
  F = e;
})(__dep36);
(function (e) {
  _ = e;
})(__dep37);
(function (e) {
  U = e;
})(__dep38);
(function (e) {
  H = e;
})(__dep39);
(function (e) {
  G = e;
})(__dep40);
(function (e) {
  V = e;
})(__dep41);
(function (e) {
  W = e;
})(__dep42);
(function (e) {
  z = e;
})(__dep43);
(function (e) {
  K = e;
})(__dep44);
__export_TriggerExecutorFactory = q = class {
  create(e: FactoryAction, t: TriggerRef) {
    switch (e.type) {
      case i.TriggerActionType.NoAction:
        return new w.NoActionExecutor(e, t);
      case i.TriggerActionType.WinnerIs:
        return new ScenarioEndExecutor(e, t, true);
      case i.TriggerActionType.LoserIs:
        return new ScenarioEndExecutor(e, t, false);
      case i.TriggerActionType.CreateTeam:
        return new ScenarioTeamExecutor(e, t, 'create');
      case i.TriggerActionType.DropZoneFlare:
        return new DropZoneFlareExecutor(e, t);
      case i.TriggerActionType.ProductionBegins:
      case i.TriggerActionType.AutocreateBegins:
      case i.TriggerActionType.AutoBaseBuilding:
      case i.TriggerActionType.DestroyTeam:
      case i.TriggerActionType.AllToHunt:
      case i.TriggerActionType.PlayMovie:
      case i.TriggerActionType.PlayMusicTheme:
      case i.TriggerActionType.PreferredTarget:
      case i.TriggerActionType.IonStormStart:
      case i.TriggerActionType.IonStormStop:
      case i.TriggerActionType.LockInput:
      case i.TriggerActionType.UnlockInput:
      case i.TriggerActionType.MoveCameraToWaypoint:
      case i.TriggerActionType.AITriggersBegin:
      case i.TriggerActionType.AITriggersStop:
      case i.TriggerActionType.RatioOfAITriggerTeams:
      case i.TriggerActionType.RatioOfTeamAircraft:
      case i.TriggerActionType.RatioOfTeamInfantry:
      case i.TriggerActionType.RatioOfTeamUnits:
      case i.TriggerActionType.PlayIngameMovie:
      case i.TriggerActionType.FlashTeam:
      case i.TriggerActionType.CenterCameraAtWaypoint:
      case i.TriggerActionType.SetTabTo:
      case i.TriggerActionType.FlashCameo:
      case i.TriggerActionType.PlayIngameMovieAndPause:
      case i.TriggerActionType.CreateParticleSystem:
      case i.TriggerActionType.RemoveParticleSystem:
        return new CampaignActionExecutor(e, t);
      case i.TriggerActionType.FireSale:
        return new m.FireSaleExecutor(e, t);
      case i.TriggerActionType.TextTrigger:
        return new D.TextTriggerExecutor(e, t);
      case i.TriggerActionType.DestroyTrigger:
        return new d.DestroyTriggerExecutor(e, t);
      case i.TriggerActionType.ChangeHouse:
        return new n.ChangeHouseExecutor(e, t);
      case i.TriggerActionType.RevealMap:
        return new I.RevealMapExecutor(e, t);
      case i.TriggerActionType.RevealAroundWaypoint:
        return new P.RevealAroundWaypointExecutor(e, t);
      case i.TriggerActionType.RevealWaypointZone:
        return new P.RevealAroundWaypointExecutor(e, t);
      case i.TriggerActionType.PlaySoundFx:
        return new O.PlaySoundFxExecutor(e, t);
      case i.TriggerActionType.PlaySpeech:
        return new A.PlaySpeechExecutor(e, t);
      case i.TriggerActionType.ForceTrigger:
        return new y.ForceTriggerExecutor(e, t);
      case i.TriggerActionType.TimerStart:
        return new H.TimerStartExecutor(e, t);
      case i.TriggerActionType.TimerStop:
        return new G.TimerStopExecutor(e, t);
      case i.TriggerActionType.TimerExtend:
        return new F.TimerExtendExecutor(e, t);
      case i.TriggerActionType.TimerShorten:
        return new U.TimerShortenExecutor(e, t);
      case i.TriggerActionType.TimerSet:
        return new _.TimerSetExecutor(e, t);
      case i.TriggerActionType.GlobalSet:
        return new T.GlobalVariableExecutor(e, t, !0);
      case i.TriggerActionType.GlobalClear:
        return new T.GlobalVariableExecutor(e, t, !1);
      case i.TriggerActionType.DestroyObject:
        return new h.DestroyObjectExecutor(e, t);
      case i.TriggerActionType.AddOneTimeSuperWeapon:
        return new r.AddSuperWeaponExecutor(e, t, !0);
      case i.TriggerActionType.AddRepeatingSuperWeapon:
        return new r.AddSuperWeaponExecutor(e, t, !1);
      case i.TriggerActionType.AllChangeHouse:
        return new a.ChangeHouseAllExecutor(e, t);
      case i.TriggerActionType.MakeAlly:
        return new MakeAllyExecutor(e, t);
      case i.TriggerActionType.MakeEnemy:
        return new MakeEnemyExecutor(e, t);
      case i.TriggerActionType.ResizePlayerView:
        return new R.ResizePlayerViewExecutor(e, t);
      case i.TriggerActionType.PlayAnimAt:
        return new C.PlayAnimAtExecutor(e, t);
      case i.TriggerActionType.DetonateWarhead:
        return new g.DetonateWarheadExecutor(e, t);
      case i.TriggerActionType.ReshroudMap:
        return new M.ReshroudMapExecutor(e, t);
      case i.TriggerActionType.EnableTrigger:
        return new W.ToggleTriggerExecutor(e, t, !0);
      case i.TriggerActionType.DisableTrigger:
        return new W.ToggleTriggerExecutor(e, t, !1);
      case i.TriggerActionType.CreateRadarEvent:
        return new c.CreateRadarEventExecutor(e, t);
      case i.TriggerActionType.LocalSet:
        return new S.LocalVariableExecutor(e, t, !0);
      case i.TriggerActionType.LocalClear:
        return new S.LocalVariableExecutor(e, t, !1);
      case i.TriggerActionType.SellBuilding:
        return new k.SellBuildingExecutor(e, t);
      case i.TriggerActionType.TurnOffBuilding:
        return new z.TurnOnOffBuildingExecutor(e, t, !1);
      case i.TriggerActionType.TurnOnBuilding:
        return new z.TurnOnOffBuildingExecutor(e, t, !0);
      case i.TriggerActionType.ApplyOneHundredDamage:
        return new s.ApplyDamageExecutor(e, t, 100);
      case i.TriggerActionType.SmallLightFlash:
      case i.TriggerActionType.MediumLightFlash:
      case i.TriggerActionType.LargeLightFlash:
        return new CombatLightFlashExecutor(e, t);
      case i.TriggerActionType.ForceEnd:
        return new f.ForceEndExecutor(e, t);
      case i.TriggerActionType.DestroyTag:
        return new u.DestroyTagExecutor(e, t);
      case i.TriggerActionType.SetAmbientStep:
        return new j.SetAmbientStepExecutor(e, t);
      case i.TriggerActionType.SetAmbientRate:
        return new N.SetAmbientRateExecutor(e, t);
      case i.TriggerActionType.SetAmbientLight:
        return new B.SetAmbientLightExecutor(e, t);
      case i.TriggerActionType.Reinforcement:
        return new ScenarioTeamExecutor(e, t, 'reinforce-waypoint');
      case i.TriggerActionType.NukeStrike:
        return new E.NukeStrikeExecutor(e, t);
      case i.TriggerActionType.PlaySoundFxAt:
        return new x.PlaySoundFxAtExecutor(e, t);
      case i.TriggerActionType.UnrevealAroundWaypoint:
        return new K.UnrevealAroundWaypointExecutor(e, t);
      case i.TriggerActionType.LightningStrike:
      case i.TriggerActionType.LightningStrikeLegacy:
        return new b.LightningStrikeExecutor(e, t);
      case i.TriggerActionType.TimerText:
        return new V.TimerTextExecutor(e, t);
      case i.TriggerActionType.CreateCrate:
        return new l.CreateCrateExecutor(e, t);
      case i.TriggerActionType.IronCurtainAt:
        return new v.IronCurtainExecutor(e, t);
      case i.TriggerActionType.EvictOccupiers:
        return new p.EvictOccupiersExecutor(e, t);
      case i.TriggerActionType.Cheer:
        return new o.CheerExecutor(e, t);
      case i.TriggerActionType.StopSoundsAt:
        return new L.StopSoundFxAtExecutor(e, t);
      case i.TriggerActionType.ReinforcementTeam:
        return new ScenarioTeamExecutor(e, t, 'reinforce-team-waypoint');
      case i.TriggerActionType.ReinforcementByChrono:
        return new ScenarioTeamExecutor(e, t, 'reinforce-chrono');
      case i.TriggerActionType.DestroyAll:
        return new DestroyHouseObjectsExecutor(e, t, 'all');
      case i.TriggerActionType.DestroyAllBuildings:
        return new DestroyHouseObjectsExecutor(e, t, 'buildings');
      case i.TriggerActionType.DestroyAllLandUnits:
        return new DestroyHouseObjectsExecutor(e, t, 'land-units');
      case i.TriggerActionType.DestroyAllNavalUnits:
        return new DestroyHouseObjectsExecutor(e, t, 'naval-units');
      case i.TriggerActionType.MeteorShower:
        return new MeteorShowerExecutor(e, t);
      case i.TriggerActionType.AnnounceWin:
        return new AnnounceWinExecutor(e, t);
      case i.TriggerActionType.AnnounceLose:
        return new AnnounceLoseExecutor(e, t);
      case i.TriggerActionType.FlashBuildingsOfType:
        return new FlashBuildingsOfTypeExecutor(e, t);
      case i.TriggerActionType.VeinGrowth:
        return new VeinGrowthExecutor(e, t);
      case i.TriggerActionType.TiberiumGrowth:
        return new TiberiumGrowthExecutor(e, t);
      case i.TriggerActionType.PlaySoundFxRandom:
        return new PlaySoundFxRandomExecutor(e, t);
      case i.TriggerActionType.ClearAllSmudges:
        return new ClearAllSmudgesExecutor(e, t);
      case i.TriggerActionType.CreateBuilding:
        return new CreateBuildingExecutor(e, t);
      case i.TriggerActionType.SetSuperWeaponCharge:
      case i.TriggerActionType.SuperWeaponSetRechargeTime:
      case i.TriggerActionType.SuperWeaponResetRechargeTime:
        return new SetSuperWeaponChargeExecutor(e, t);
      case i.TriggerActionType.WakeupSelf:
      case i.TriggerActionType.SetObjectTechLevel:
      case i.TriggerActionType.StartChronoScreenEffect:
      case i.TriggerActionType.TeleportAll:
      case i.TriggerActionType.RestoreStartingBuildings:
      case i.TriggerActionType.SetPreferredTargetCell:
      case i.TriggerActionType.ClearPreferredTargetCell:
      case i.TriggerActionType.SetBaseCenterCell:
      case i.TriggerActionType.BlackoutRadar:
        return new YuriScenarioActionExecutor(e as FactoryAction & { type: __dep0.TriggerActionType }, t);
      case i.TriggerActionType.RetintRed:
        return new RetintExecutor(e, t, 'red');
      case i.TriggerActionType.RetintGreen:
        return new RetintExecutor(e, t, 'green');
      case i.TriggerActionType.RetintBlue:
        return new RetintExecutor(e, t, 'blue');
      default:
        throw new Error(`Unhandled action type "${i.TriggerActionType[e.type]}"`);
    }
  }
};
export { __export_TriggerExecutorFactory as TriggerExecutorFactory };
