import * as __dep0 from '../../data/map/trigger/TriggerEventType';
import * as __dep1 from '../../engine/type/ObjectType';
import * as __dep2 from './condition/AmbientLightCondition';
import * as __dep3 from './condition/AnyEventCondition';
import * as __dep4 from './condition/AttackedByAnyCondition';
import * as __dep5 from './condition/AttackedByHouseCondition';
import * as __dep6 from './condition/BuildingExistsCondition';
import * as __dep7 from './condition/BuildObjectTypeCondition';
import * as __dep8 from './condition/ComesNearWaypointCondition';
import * as __dep9 from './condition/CreditsBelowCondition';
import * as __dep10 from './condition/CreditsExceedCondition';
import * as __dep11 from './condition/CrossHorizLineCondition';
import * as __dep12 from './condition/CrossVertLineCondition';
import * as __dep13 from './condition/DestroyedAllBuildingsCondition';
import * as __dep14 from './condition/DestroyedAllCondition';
import * as __dep15 from './condition/DestroyedAllUnitsCondition';
import * as __dep16 from './condition/DestroyedAllUnitsLandCondition';
import * as __dep17 from './condition/DestroyedAllUnitsNavalCondition';
import * as __dep18 from './condition/DestroyedBridgeCondition';
import * as __dep19 from './condition/DestroyedBuildingsCondition';
import * as __dep20 from './condition/DestroyedByAnyCondition';
import * as __dep21 from './condition/DestroyedOrCapturedCondition';
import * as __dep23 from './condition/DestroyedUnitsCondition';
import * as __dep24 from './condition/ElapsedScenarioTimeCondition';
import * as __dep25 from './condition/ElapsedTimeCondition';
import * as __dep26 from './condition/EnteredByCondition';
import * as __dep27 from './condition/GlobalVariableCondition';
import * as __dep28 from './condition/HealthBelowAnyCondition';
import * as __dep29 from './condition/HealthBelowCombatCondition';
import * as __dep30 from './condition/LocalVariableCondition';
import * as __dep31 from './condition/LowPowerCondition';
import * as __dep32 from './condition/NoEventCondition';
import * as __dep33 from './condition/NoFactoriesLeftCondition';
import * as __dep34 from './condition/PickupCrateAnyCondition';
import * as __dep35 from './condition/PickupCrateCondition';
import * as __dep36 from './condition/RandomDelayCondition';
import * as __dep37 from './condition/SpiedByCondition';
import * as __dep38 from './condition/SpyEnteringAsHouseCondition';
import * as __dep39 from './condition/SpyEnteringAsInfantryCondition';
import * as __dep40 from './condition/TimerExpiredCondition';
import type { TriggerConditionRef, TriggerEventRef } from './TriggerCondition';
import { DiscoveredByPlayerCondition } from './condition/DiscoveredByPlayerCondition';
import { SelectedByPlayerCondition } from './condition/SelectedByPlayerCondition';
import { HouseDiscoveredCondition } from './condition/HouseDiscoveredCondition';
import { TechTypeExistsCondition } from './condition/TechTypeExistsCondition';
import { EnteredOrOverflownByCondition } from './condition/EnteredOrOverflownByCondition';

type FactoryEvent = TriggerEventRef & { type: number };
type TriggerConditionFactoryInstance = { create(event: FactoryEvent, trigger: TriggerConditionRef): object };
type TriggerConditionFactoryConstructor = new () => TriggerConditionFactoryInstance;
let __export_TriggerConditionFactory: TriggerConditionFactoryConstructor;
var i: typeof __dep0, r: typeof __dep1, s: typeof __dep2, a: typeof __dep3, n: typeof __dep4, o: typeof __dep5, l: typeof __dep6, c: typeof __dep7, h: typeof __dep8, u: typeof __dep9, d: typeof __dep10, g: typeof __dep11, p: typeof __dep12, m: typeof __dep13, f: typeof __dep14, y: typeof __dep15, T: typeof __dep16, v: typeof __dep17, b: typeof __dep18, S: typeof __dep19, w: typeof __dep20, E: typeof __dep21, x: typeof __dep23, O: typeof __dep24, A: typeof __dep25, M: typeof __dep26, R: typeof __dep27, P: typeof __dep28, I: typeof __dep29, k: typeof __dep30, B: typeof __dep31, N: typeof __dep32, j: typeof __dep33, L: typeof __dep34, D: typeof __dep35, F: typeof __dep36, _: typeof __dep37, U: typeof __dep38, H: typeof __dep39, G: typeof __dep40, V: TriggerConditionFactoryConstructor;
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
__export_TriggerConditionFactory = V = class {
  create(e: FactoryEvent, t: TriggerConditionRef) {
    switch (e.type) {
      case i.TriggerEventType.NoEvent:
        return new N.NoEventCondition(e, t);
      case i.TriggerEventType.EnteredBy:
        return new M.EnteredByCondition(e, t);
      case i.TriggerEventType.EnteredOrOverflownBy:
        return new EnteredOrOverflownByCondition(e, t);
      case i.TriggerEventType.SpiedBy:
        return new _.SpiedByCondition(e, t);
      case i.TriggerEventType.DiscoveredByPlayer:
        return new DiscoveredByPlayerCondition(e, t);
      case i.TriggerEventType.HouseDiscovered:
        return new HouseDiscoveredCondition(e, t);
      case i.TriggerEventType.AttackedByAny:
        return new n.AttackedByAnyCondition(e, t);
      case i.TriggerEventType.DestroyedByAny:
        return new w.DestroyedByAnyCondition(e, t);
      case i.TriggerEventType.AnyEvent:
        return new a.AnyEventCondition(e, t);
      case i.TriggerEventType.DestroyedAllUnits:
        return new y.DestroyedAllUnitsCondition(e, t);
      case i.TriggerEventType.DestroyedAllBuildings:
        return new m.DestroyedAllBuildingsCondition(e, t);
      case i.TriggerEventType.DestroyedAll:
        return new f.DestroyedAllCondition(e, t);
      case i.TriggerEventType.CreditsExceed:
        return new d.CreditsExceedCondition(e, t);
      case i.TriggerEventType.ElapsedTime:
        return new A.ElapsedTimeCondition(e, t);
      case i.TriggerEventType.MissionTimerExpired:
        return new G.TimerExpiredCondition(e, t);
      case i.TriggerEventType.DestroyedBuildings:
        return new S.DestroyedBuildingsCondition(e, t);
      case i.TriggerEventType.DestroyedUnits:
        return new x.DestroyedUnitsCondition(e, t);
      case i.TriggerEventType.NoFactoriesLeft:
        return new j.NoFactoriesLeftCondition(e, t);
      case i.TriggerEventType.BuildBuilding:
        return new c.BuildObjectTypeCondition(e, t, r.ObjectType.Building);
      case i.TriggerEventType.BuildUnit:
        return new c.BuildObjectTypeCondition(e, t, r.ObjectType.Vehicle);
      case i.TriggerEventType.BuildInfantry:
        return new c.BuildObjectTypeCondition(e, t, r.ObjectType.Infantry);
      case i.TriggerEventType.BuildAircraft:
        return new c.BuildObjectTypeCondition(e, t, r.ObjectType.Aircraft);
      case i.TriggerEventType.CrossesHorizontalLine:
        return new g.CrossHorizLineCondition(e, t);
      case i.TriggerEventType.CrossesVerticalLine:
        return new p.CrossVertLineCondition(e, t);
      case i.TriggerEventType.GlobalIsSet:
        return new R.GlobalVariableCondition(e, t, !0);
      case i.TriggerEventType.GlobalIsCleared:
        return new R.GlobalVariableCondition(e, t, !1);
      case i.TriggerEventType.DestroyedOrCaptured:
        return new E.DestroyedOrCapturedCondition(e, t);
      case i.TriggerEventType.DestroyedByAnything:
        return new E.DestroyedOrCapturedCondition(e, t, true);
      case i.TriggerEventType.LowPower:
        return new B.LowPowerCondition(e, t);
      case i.TriggerEventType.PowerFull:
        return new B.LowPowerCondition(e, t, false);
      case i.TriggerEventType.DestroyedBridge:
        return new b.DestroyedBridgeCondition(e, t);
      case i.TriggerEventType.BuildingExists:
        return new l.BuildingExistsCondition(e, t);
      case i.TriggerEventType.SelectedByPlayer:
        return new SelectedByPlayerCondition(e, t);
      case i.TriggerEventType.ComesNearWaypoint:
        return new h.ComesNearWaypointCondition(e, t);
      case i.TriggerEventType.LocalIsSet:
        return new k.LocalVariableCondition(e, t, !0);
      case i.TriggerEventType.LocalIsCleared:
        return new k.LocalVariableCondition(e, t, !1);
      case i.TriggerEventType.FirstDamagedCombat:
        return new I.HealthBelowCombatCondition(e, t, 100);
      case i.TriggerEventType.HalfHealthCombat:
        return new I.HealthBelowCombatCondition(e, t, 50);
      case i.TriggerEventType.QuarterHealthCombat:
        return new I.HealthBelowCombatCondition(e, t, 25);
      case i.TriggerEventType.FirstDamagedAny:
        return new P.HealthBelowAnyCondition(e, t, 100);
      case i.TriggerEventType.HalfHealthAny:
        return new P.HealthBelowAnyCondition(e, t, 50);
      case i.TriggerEventType.QuarterHealthAny:
        return new P.HealthBelowAnyCondition(e, t, 25);
      case i.TriggerEventType.AttackedByHouse:
        return new o.AttackedByHouseCondition(e, t);
      case i.TriggerEventType.AmbientLightBelow:
        return new s.AmbientLightCondition(e, t, 'below');
      case i.TriggerEventType.AmbientLightAbove:
        return new s.AmbientLightCondition(e, t, 'above');
      case i.TriggerEventType.ElapsedScenarioTime:
        return new O.ElapsedScenarioTimeCondition(e, t);
      case i.TriggerEventType.PickupCrate:
        return new D.PickupCrateCondition(e, t);
      case i.TriggerEventType.PickupCrateAny:
        return new L.PickupCrateAnyCondition(e, t);
      case i.TriggerEventType.RandomDelay:
        return new F.RandomDelayCondition(e, t);
      case i.TriggerEventType.CreditsBelow:
        return new u.CreditsBelowCondition(e, t);
      case i.TriggerEventType.SpyEnteringAsHouse:
        return new U.SpyEnteringAsHouseCondition(e, t);
      case i.TriggerEventType.SpyEnteringAsInfantry:
        return new H.SpyEnteringAsInfantryCondition(e, t);
      case i.TriggerEventType.DestroyedAllUnitsNaval:
        return new v.DestroyedAllUnitsNavalCondition(e, t);
      case i.TriggerEventType.DestroyedAllUnitsLand:
        return new T.DestroyedAllUnitsLandCondition(e, t);
      case i.TriggerEventType.BuildingNotExists:
        return new l.BuildingExistsCondition(e, t, !0);
      case i.TriggerEventType.TechTypeExists:
        return new TechTypeExistsCondition(e, t);
      case i.TriggerEventType.TechTypeDoesNotExist:
        return new TechTypeExistsCondition(e, t, true);
      default:
        throw new Error(`Unhandled trigger event type "${i.TriggerEventType[e.type]}"`);
    }
  }
};
export { __export_TriggerConditionFactory as TriggerConditionFactory };
