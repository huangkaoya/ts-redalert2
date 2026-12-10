import * as __dep0 from 'react';
import * as __dep1 from './worldInteraction/PlacementMode';
import * as __dep2 from '../../../game/action/ActionType';
import * as __dep3 from '../../../util/disposable/CompositeDisposable';
import * as __dep4 from '../../../engine/sound/SoundKey';
import * as __dep5 from '../../../engine/sound/ChannelType';
import * as __dep6 from '../../../game/order/OrderType';
import * as __dep7 from '../../../game/action/OrderUnitsAction';
import * as __dep8 from './worldInteraction/keyboard/KeyCommandType';
import * as __dep9 from '../../../engine/util/MapPanningHelper';
import * as __dep10 from './worldInteraction/keyboard/command/SelectGroupCmd';
import * as __dep11 from './worldInteraction/keyboard/command/CenterGroupCmd';
import * as __dep12 from './component/hud/viewmodel/SidebarModel';
import * as __dep13 from '../../../game/event/EventType';
import * as __dep14 from './worldInteraction/SellMode';
import * as __dep15 from './worldInteraction/keyboard/command/LastRadarEventCmd';
import * as __dep16 from '../../../game/player/production/ProductionQueue';
import * as __dep17 from '../../../engine/type/ObjectType';
import * as __dep18 from '../../../game/action/UpdateQueueAction';
import * as __dep19 from './worldInteraction/RepairMode';
import * as __dep20 from './worldInteraction/keyboard/KeyCommand';
import * as __dep21 from './worldInteraction/PlanningMode';
import * as __dep22 from '../../../game/order/OrderFeedbackType';
import * as __dep23 from './worldInteraction/keyboard/command/SelectNextUnitCmd';
import * as __dep24 from './worldInteraction/keyboard/command/SetCameraLocationCmd';
import * as __dep25 from './worldInteraction/keyboard/command/GoToCameraLocationCmd';
import * as __dep26 from './worldInteraction/SpecialActionMode';
import { SuperWeaponRangePreview } from './worldInteraction/SuperWeaponRangePreview';
import * as __dep27 from '../../../game/SuperWeapon';
import * as __dep28 from './worldInteraction/keyboard/command/CenterViewCmd';
import * as __dep29 from './worldInteraction/keyboard/command/FollowUnitCmd';
import * as __dep30 from './worldInteraction/PendingPlacementHandler';
import * as __dep31 from './component/hud/commandBar/CommandBarButtonType';
import * as __dep32 from './worldInteraction/BeaconMode';
import * as __dep33 from '../mainMenu/main/ReportBug';
import * as __dep34 from './worldInteraction/keyboard/command/CenterBaseCmd';
import * as __dep35 from './worldInteraction/keyboard/command/SelectTypeByCmd';
import { TechnoRules } from '../../../game/rules/TechnoRules';
import type { SidebarSpecialRules, SidebarTechnoRules } from './component/hud/viewmodel/SidebarModel';
import type {
  CombatantUiAction,
  CombatantUiActionFactory,
  CombatantUiActionQueue,
  CombatantUiBeaconFxHandler,
  CombatantUiGame,
  CombatantUiGameMenu,
  CombatantUiHud,
  CombatantUiMessageBoxApi,
  CombatantUiMessageList,
  CombatantUiPlanningMode,
  CombatantUiOrderTarget,
  CombatantUiPlacementMode,
  CombatantUiPlayer,
  CombatantUiPointer,
  CombatantUiQueuedPath,
  CombatantUiRenderer,
  CombatantUiRepairMode,
  CombatantUiRules,
  CombatantUiRuntimeVars,
  CombatantUiSelectionHandler,
  CombatantUiSidebarSlotClick,
  CombatantUiSound,
  CombatantUiSoundHandler,
  CombatantUiSpecialMode,
  CombatantUiSpecialRules,
  CombatantUiStrings,
  CombatantUiSuperWeaponFxHandler,
  CombatantUiTauntHandler,
  CombatantUiTile,
  CombatantUiUnit,
  CombatantUiWorldInteraction,
  CombatantUiWorldInteractionFactory,
  CombatantUiWorldScene,
  CombatantUiRenderableManager,
  CombatantUiSellMode,
  CombatantUiBeaconMode,
} from './CombatantUiContracts';
import type { BoxedVar } from '../../../util/BoxedVar';
import type { PlacementBuildingRules, PlacementTile } from './worldInteraction/PlacementMode';
import type { PowerChangeEventPayload } from '../../../game/event/PowerChangeEvent';
let __export_CombatantUi: typeof s;
var l: typeof __dep0,
  c: typeof __dep1,
  p: typeof __dep2,
  C: typeof __dep3,
  m: typeof __dep4,
  f: typeof __dep5,
  y: typeof __dep6,
  h: typeof __dep7,
  T: typeof __dep8,
  v: typeof __dep9,
  b: typeof __dep10,
  S: typeof __dep11,
  w: typeof __dep12,
  r: typeof __dep13,
  u: typeof __dep14,
  E: typeof __dep15,
  x: typeof __dep16,
  O: typeof __dep17,
  d: typeof __dep18,
  g: typeof __dep19,
  A: typeof __dep20,
  M: typeof __dep21,
  R: typeof __dep22,
  P: typeof __dep23,
  I: typeof __dep24,
  k: typeof __dep25,
  i: typeof __dep26,
  B: typeof __dep27,
  N: typeof __dep28,
  j: typeof __dep29,
  L: typeof __dep30,
  D: typeof __dep31,
  F: typeof __dep32,
  _: typeof __dep33,
  U: typeof __dep34,
  H: typeof __dep35;
(function (e) {
  l = e;
})(__dep0);
(function (e) {
  c = e;
})(__dep1);
(function (e) {
  p = e;
})(__dep2);
(function (e) {
  C = e;
})(__dep3);
(function (e) {
  m = e;
})(__dep4);
(function (e) {
  f = e;
})(__dep5);
(function (e) {
  y = e;
})(__dep6);
(function (e) {
  h = e;
})(__dep7);
(function (e) {
  T = e;
})(__dep8);
(function (e) {
  v = e;
})(__dep9);
(function (e) {
  b = e;
})(__dep10);
(function (e) {
  S = e;
})(__dep11);
(function (e) {
  w = e;
})(__dep12);
(function (e) {
  r = e;
})(__dep13);
(function (e) {
  u = e;
})(__dep14);
(function (e) {
  E = e;
})(__dep15);
(function (e) {
  x = e;
})(__dep16);
(function (e) {
  O = e;
})(__dep17);
(function (e) {
  d = e;
})(__dep18);
(function (e) {
  g = e;
})(__dep19);
(function (e) {
  A = e;
})(__dep20);
(function (e) {
  M = e;
})(__dep21);
(function (e) {
  R = e;
})(__dep22);
(function (e) {
  P = e;
})(__dep23);
(function (e) {
  I = e;
})(__dep24);
(function (e) {
  k = e;
})(__dep25);
(function (e) {
  i = e;
})(__dep26);
(function (e) {
  B = e;
})(__dep27);
(function (e) {
  N = e;
})(__dep28);
(function (e) {
  j = e;
})(__dep29);
(function (e) {
  L = e;
})(__dep30);
(function (e) {
  D = e;
})(__dep31);
(function (e) {
  F = e;
})(__dep32);
(function (e) {
  _ = e;
})(__dep33);
(function (e) {
  U = e;
})(__dep34);
(function (e) {
  H = e;
})(__dep35);

function isCombatantUiRules(rules: SidebarTechnoRules): rules is CombatantUiRules {
  return rules instanceof TechnoRules;
}

function isCombatantUiSpecialRules(rules: SidebarSpecialRules): rules is SidebarSpecialRules & CombatantUiSpecialRules {
  return 'type' in rules && typeof rules.type === 'number';
}
class s {
  declare game: CombatantUiGame;
  declare player: CombatantUiPlayer;
  declare isSinglePlayer: boolean;
  declare actionQueue: CombatantUiActionQueue;
  declare actionFactory: CombatantUiActionFactory;
  declare sidebarModel: import('./component/hud/viewmodel/CombatantSidebarModel').CombatantSidebarModel;
  declare renderer: CombatantUiRenderer;
  declare worldScene: CombatantUiWorldScene;
  declare soundHandler: CombatantUiSoundHandler;
  declare messageList: CombatantUiMessageList;
  declare sound: CombatantUiSound;
  declare eva: { play(sound: string): void };
  declare worldInteractionFactory: CombatantUiWorldInteractionFactory;
  declare gameMenu: CombatantUiGameMenu;
  declare pointer: CombatantUiPointer;
  declare runtimeVars: CombatantUiRuntimeVars;
  declare speedCheat: BoxedVar<boolean>;
  declare strings: CombatantUiStrings;
  declare tauntHandler: CombatantUiTauntHandler | undefined;
  declare renderableManager: CombatantUiRenderableManager;
  declare superWeaponFxHandler: CombatantUiSuperWeaponFxHandler;
  declare beaconFxHandler: CombatantUiBeaconFxHandler;
  declare messageBoxApi: CombatantUiMessageBoxApi;
  declare discordUrl: string | undefined;
  declare disposables: import('../../../util/disposable/CompositeDisposable').CompositeDisposable;
  declare placementMode: CombatantUiPlacementMode;
  declare sellMode: CombatantUiSellMode;
  declare repairMode: CombatantUiRepairMode;
  declare beaconMode: CombatantUiBeaconMode;
  declare worldInteraction: CombatantUiWorldInteraction;
  declare planningMode: CombatantUiPlanningMode;
  declare specialMode: CombatantUiSpecialMode | undefined;
  private superWeaponRangePreview?: SuperWeaponRangePreview;
  declare lastSelectionHash: number;

  constructor(
    e: CombatantUiGame,
    t: CombatantUiPlayer,
    i: boolean,
    r: CombatantUiActionQueue,
    s: CombatantUiActionFactory,
    a: import('./component/hud/viewmodel/CombatantSidebarModel').CombatantSidebarModel,
    n: CombatantUiRenderer,
    o: CombatantUiWorldScene,
    l: CombatantUiSoundHandler,
    c: CombatantUiMessageList,
    h: CombatantUiSound,
    u: { play(sound: string): void },
    d: CombatantUiWorldInteractionFactory,
    g: CombatantUiGameMenu,
    p: CombatantUiPointer,
    m: CombatantUiRuntimeVars,
    f: BoxedVar<boolean>,
    y: CombatantUiStrings,
    T: CombatantUiTauntHandler | undefined,
    v: CombatantUiRenderableManager,
    b: CombatantUiSuperWeaponFxHandler,
    S: CombatantUiBeaconFxHandler,
    w: CombatantUiMessageBoxApi,
    E: string | undefined,
  ) {
    ((this.game = e),
      (this.player = t),
      (this.isSinglePlayer = i),
      (this.actionQueue = r),
      (this.actionFactory = s),
      (this.sidebarModel = a),
      (this.renderer = n),
      (this.worldScene = o),
      (this.soundHandler = l),
      (this.messageList = c),
      (this.sound = h),
      (this.eva = u),
      (this.worldInteractionFactory = d),
      (this.gameMenu = g),
      (this.pointer = p),
      (this.runtimeVars = m),
      (this.speedCheat = f),
      (this.strings = y),
      (this.tauntHandler = T),
      (this.renderableManager = v),
      (this.superWeaponFxHandler = b),
      (this.beaconFxHandler = S),
      (this.messageBoxApi = w),
      (this.discordUrl = E),
      (this.disposables = new C.CompositeDisposable()));
  }
  init(e: CombatantUiHud) {
    let r = this.game.getUnitSelection(),
      t = c.PlacementMode.factory(this.game, this.player, this.renderer, this.worldScene, this.eva);
    ((this.placementMode = t), this.disposables.add(t));
    let s = L.PendingPlacementHandler.factory<{ rules: PlacementBuildingRules; tile: PlacementTile }>(
      this.game,
      this.player,
      this.renderer,
      this.worldScene,
    );
    (s.init(),
      this.disposables.add(s),
      t.onBuildingPlaceRequest.subscribe(({ rules: t, tile: i }) => {
        (s.pushPlacementInfo({
          rules: t,
          tile: i,
        }),
          this.pushAction(p.ActionType.PlaceBuilding, (e) => {
            ((e.buildingRules = t),
              (e.tile = {
                x: i.rx,
                y: i.ry,
              }));
          }));
      }));
    let i = u.SellMode.factory(this.game, this.player, this.sidebarModel, this.pointer, this.renderer);
    ((this.sellMode = i),
      this.disposables.add(i),
      i.onExecute.subscribe((t) => {
        this.pushAction(p.ActionType.SellObject, (e) => {
          e.objectId = t.id;
        });
      }));
    let a = g.RepairMode.factory(this.game, this.player, this.sidebarModel, this.pointer, this.renderer);
    ((this.repairMode = a), this.disposables.add(a));
    let n = F.BeaconMode.factory(this.pointer, this.renderer);
    ((this.beaconMode = n),
      this.disposables.add(n),
      a.onExecute.subscribe((t) => {
        (this.pushAction(p.ActionType.ToggleRepair, (e) => {
          e.buildingId = t.id;
        }),
          this.sound.play(m.SoundKey.GenericClick, f.ChannelType.Ui));
      }),
      n.onExecute.subscribe((e) => this.handleBeacon(e)));
    let o = this.worldInteractionFactory.create();
    ((this.worldInteraction = o), o.init(), this.disposables.add(o));
    const rangePreview = new SuperWeaponRangePreview(() => this.player.color.asHex());
    this.superWeaponRangePreview = rangePreview;
    this.worldScene.add(rangePreview);
    this.disposables.add(() => {
      this.worldScene.remove(rangePreview);
      rangePreview.dispose();
    });
    let l = new M.PlanningMode(
      this.player,
      this.messageList,
      this.sound,
      this.strings,
      this.worldScene,
      r,
      o.unitSelectionHandler,
      this.renderer,
      o.targetLines,
      this.game.rules.general.maxWaypointPathLength,
    );
    ((this.planningMode = l),
      this.disposables.add(l),
      this.disposables.add(() => this.specialMode?.dispose()),
      t.init(),
      this.initKeyboardCommands(o),
      this.initGameEventListeners(),
      this.initGameMenuListeners(),
      this.initHudEventListeners(e, i, a, n, o),
      (this.lastSelectionHash = r.getHash()),
      o.unitSelectionHandler.onUserSelectionChange.subscribe((e) => {
        if (l.isActive()) {
          var t = l.updateSelection(e.selection as CombatantUiUnit[]);
          if (t) for (var i of t as CombatantUiUnit[]) r.addToSelection(i);
        }
        ((this.lastSelectionHash = r.getHash()),
          this.pushAction(p.ActionType.SelectUnits, (e) => {
            e.unitIds = r.getSelectedUnits().map((e) => e.id);
          }));
      }),
      o.unitSelectionHandler.onUserSelectionUpdate.subscribe((e) => this.soundHandler.handleSelectionChangeEvent(e)),
      o.defaultActionHandler.onOrder.subscribe(
        ({ orderType: e, terminal: t, feedbackType: i, feedbackUnit: r, target: s }) => {
          const orderTarget = s as Exclude<CombatantUiOrderTarget, undefined>;
          l.isActive() ? l.pushOrder(e, orderTarget, t) : this.pushOrder(e, orderTarget, i, r);
        },
      ));
  }
  handleHudChange(e: CombatantUiHud) {
    this.worldInteraction &&
      this.initHudEventListeners(e, this.sellMode, this.repairMode, this.beaconMode, this.worldInteraction);
  }
  dispose() {
    this.disposables.dispose();
  }
  initGameEventListeners() {
    let e = (e: CombatantUiUnit) => {
        const procAlternate = this.game.rules.general.prerequisiteProcAlternate ?? [];
        e.isTechno() &&
          e.owner === this.player &&
          (e.isBuilding() ||
            Number.isFinite(e.rules.buildLimit) ||
            (e.isVehicle() && e.transportTrait) ||
            (e.isVehicle() && procAlternate.includes(e.name)) ||
            this.game.rules.general.padAircraft.includes(e.name)) &&
          (this.sidebarModel.updateAvailableObjects(this.game.art),
          this.soundHandler.handleAvailableObjectsUpdate(this.player.production.getAvailableObjects()));
      },
      t = this.game.getWorld();
    (this.sidebarModel.updateAvailableObjects(this.game.art),
      t.onObjectSpawned.subscribe(e),
      t.onObjectRemoved.subscribe(e),
      this.disposables.add(
        () => t.onObjectSpawned.unsubscribe(e),
        () => t.onObjectRemoved.unsubscribe(e),
      ),
      // YAREFN↔SMIN morph: remove fires before spawn; refresh again after morph
      // so PrerequisiteProcAlternate (SMIN) restores PROC-gated cameos.
      this.disposables.add(
        this.game.events.subscribe(r.EventType.ObjectMorph, (ev) => {
          const { from, to } = ev;
          if (from?.owner === this.player || to?.owner === this.player) {
            this.sidebarModel.updateAvailableObjects(this.game.art);
            this.soundHandler.handleAvailableObjectsUpdate(this.player.production.getAvailableObjects());
          }
        }),
      ),
      this.disposables.add(
        this.game.events.subscribe(r.EventType.TechLevelChange, () => {
          this.sidebarModel.updateAvailableObjects(this.game.art);
          this.soundHandler.handleAvailableObjectsUpdate(this.player.production.getAvailableObjects());
        }),
      ),
      this.disposables.add(
        this.game.events.subscribe(r.EventType.BuildingInfiltration, (e) => {
          e.source.owner === this.player && this.sidebarModel.updateAvailableObjects(this.game.art);
        }),
      ),
      this.disposables.add(
        this.game.events.subscribe(r.EventType.ObjectOwnerChange, (e) => {
          !e.target.isBuilding() ||
            (e.prevOwner !== this.player && e.target.owner !== this.player) ||
            (this.sidebarModel.updateAvailableObjects(this.game.art),
            this.soundHandler.handleAvailableObjectsUpdate(this.player.production.getAvailableObjects()));
        }),
      ));
    const queueUpdates = this.player.production.onQueueUpdate;
    const handleQueueUpdate: Parameters<typeof queueUpdates.subscribe>[0] = (queue) => {
      this.sidebarModel.updateFromQueue(queue);
      const building = this.placementMode.getBuilding();
      if (building) {
        const productionRules = building as import('./CombatantUiContracts').CombatantUiRules;
        if (!this.player.production.getQueueForObject(productionRules).find(productionRules).length)
          this.worldInteraction.setMode(void 0);
      }
      this.soundHandler.handleProductionQueueUpdate(queue);
    };
    queueUpdates.subscribe(handleQueueUpdate);
    this.disposables.add(() => queueUpdates.unsubscribe(handleQueueUpdate));
    let i = () => {
      const specialMode = this.specialMode;
      (this.sidebarModel.updateSuperWeapons(),
        specialMode &&
          this.worldInteraction.getMode() === specialMode &&
          !this.player.superWeaponsTrait.getAll().find((e) => e.rules.type === specialMode.superWeaponType) &&
          (this.worldInteraction.setMode(void 0), specialMode.dispose(), (this.specialMode = void 0)));
    };
    (this.renderer.onFrame.subscribe(i),
      this.disposables.add(() => this.renderer.onFrame.unsubscribe(i)),
      this.disposables.add(
        this.game.events.subscribe((e) => {
          if (e.type === r.EventType.PowerChange) {
            const powerChange = e as PowerChangeEventPayload<CombatantUiPlayer>;
            powerChange.target === this.player &&
              ((this.sidebarModel.powerGenerated = powerChange.power), (this.sidebarModel.powerDrained = powerChange.drain));
          }
        }),
      ));
  }
  initGameMenuListeners() {
    const e = (t: boolean, i: import('../../../game/Alliances').AlliancePlayer) => {
      this.pushAction(p.ActionType.ToggleAlliance, (e) => {
        ((e.toPlayer = i), (e.toggle = t));
      });
    };
    (this.gameMenu.onToggleAlliance.subscribe(e),
      this.disposables.add(() => this.gameMenu.onToggleAlliance.unsubscribe(e)));
  }
  initHudEventListeners(
    e: CombatantUiHud,
    t: ReturnType<typeof u.SellMode.factory>,
    i: ReturnType<typeof g.RepairMode.factory>,
    r: ReturnType<typeof F.BeaconMode.factory>,
    s: CombatantUiWorldInteraction,
  ) {
    (e.onSidebarSlotClick.subscribe((e) => this.handleSidebarSlotClick(e)),
      e.onSidebarTabClick.subscribe(() => {
        this.sound.play(m.SoundKey.GUITabSound, f.ChannelType.Ui);
      }),
      e.onRepairButtonClick.subscribe(() => {
        s.isEnabled() &&
          (this.sidebarModel.repairMode ? s.setMode(void 0) : s.setMode(i),
          this.sound.play(m.SoundKey.GenericClick, f.ChannelType.Ui));
      }),
      e.onSellButtonClick.subscribe(() => {
        s.isEnabled() &&
          (this.sidebarModel.sellMode ? s.setMode(void 0) : s.setMode(t),
          this.sound.play(m.SoundKey.GenericClick, f.ChannelType.Ui));
      }));
    let a = this.game.rules.audioVisual.creditTicks;
    (e.onCreditsTick.subscribe((e) => {
      this.sound.play('up' === e ? a[0] : a[1], f.ChannelType.CreditTicks);
    }),
      e.onMessagesTick.subscribe(() => {
        this.sound.play(m.SoundKey.MessageCharTyped, f.ChannelType.Ui);
      }),
      e.onScrollButtonClick.subscribe((e) => {
        this.sound.play(e ? m.SoundKey.GenericClick : m.SoundKey.ScoldSound, f.ChannelType.Ui);
      }));
    let n = !1,
      o = s.unitSelectionHandler;
    e.onCommandBarButtonClick.subscribe((e) => {
      if (e !== D.CommandBarButtonType.BugReport && !s.isEnabled()) return;
      switch (e) {
        case D.CommandBarButtonType.BugReport:
          if (!this.discordUrl) break;
          (this.gameMenu.open(),
            this.messageBoxApi.show(
              l.createElement(_.ReportBug, {
                discordUrl: this.discordUrl,
                strings: this.strings,
              }),
              this.strings.get('GUI:OK'),
            ));
          break;
        case D.CommandBarButtonType.Beacon:
          s.getMode() !== r && s.setMode(r);
          break;
        case D.CommandBarButtonType.Cheer:
          this.pushOrder(y.OrderType.Cheer, void 0);
          break;
        case D.CommandBarButtonType.Deploy:
          this.handleDeploy();
          break;
        case D.CommandBarButtonType.Guard:
          this.handleGuard();
          break;
        case D.CommandBarButtonType.PlanningMode:
          var t;
          this.planningMode.isActive()
            ? ((t = this.planningMode.exit()),
              this.sound.play(m.SoundKey.EndPlanningModeSound, f.ChannelType.Ui),
              this.queueOrders(t),
              n || (this.messageList.addUiFeedbackMessage(this.strings.get('MSG:PlanningModeIntro3')), (n = !0)))
            : (this.planningMode.enter(),
              this.planningMode.updateSelection(s.unitSelectionHandler.getSelectedUnits() as CombatantUiUnit[]),
              this.sound.play(m.SoundKey.StartPlanningModeSound, f.ChannelType.Ui),
              n || this.messageList.addUiFeedbackMessage(this.strings.get('MSG:PlanningModeIntro1Button')));
          break;
        case D.CommandBarButtonType.Stop:
          this.handleStop();
          break;
        case D.CommandBarButtonType.Team01:
          this.handleCommandBarTeam(1, o);
          break;
        case D.CommandBarButtonType.Team02:
          this.handleCommandBarTeam(2, o);
          break;
        case D.CommandBarButtonType.Team03:
          this.handleCommandBarTeam(3, o);
          break;
        case D.CommandBarButtonType.TypeSelect:
          o.selectByType();
          break;
        default:
          console.warn('Unhandled command type ' + e);
      }
    });
  }
  handleSidebarSlotClick(s: CombatantUiSidebarSlotClick) {
    if (this.worldInteraction.isEnabled()) {
      const click =
        s.isTouch && 0 === s.button && s.touchDuration && 300 < s.touchDuration
          ? {
              ...s,
              shiftKey: !0,
              button: 2,
            }
          : s;
      if (click.target.type !== w.SidebarItemTargetType.Special) {
        const objectRules = click.target.rules;
        if (!isCombatantUiRules(objectRules)) return;
        let r = this.player.production.getQueueForObject(objectRules),
          e = r.find(objectRules);
        var a = e.reduce((e, t) => e + t.quantity, 0);
        let t = !1;
        if (0 === click.button) {
          if (r.status === x.QueueStatus.Ready && objectRules.type === O.ObjectType.Building)
            e[0] === r.getFirst()
              ? (this.placementMode.setBuilding(objectRules), this.worldInteraction.setMode(this.placementMode))
              : this.eva.play('EVA_UnableToComply');
          else if (r.status === x.QueueStatus.OnHold && e[0] === r.getFirst())
            this.pushAction(p.ActionType.UpdateQueue, (e) => {
              ((e.queueType = r.type), (e.updateType = d.UpdateType.Resume));
            });
          else {
            var n = Math.min(r.maxSize - r.currentSize, r.maxItemQuantity - a);
            let i = Math.min(click.shiftKey ? 5 : 1, n);
            if (i <= 0)
              objectRules.type === O.ObjectType.Building
                ? this.eva.play('EVA_UnableToComply')
                : ((t = !0), this.sound.play(m.SoundKey.ScoldSound, f.ChannelType.Ui));
            else {
              let t = this.worldInteraction.getLastKeyModifiers()?.ctrlKey ?? !1;
              this.pushAction(p.ActionType.UpdateQueue, (e) => {
                  ((e.queueType = r.type),
                  (e.updateType = t ? d.UpdateType.AddNext : d.UpdateType.Add),
                  (e.item = objectRules),
                  (e.quantity = i));
              });
            }
          }
        } else {
          if (2 !== click.button) return;
          if (r.status === x.QueueStatus.Active && e[0] === r.getFirst())
            this.pushAction(p.ActionType.UpdateQueue, (e) => {
              ((e.queueType = r.type), (e.updateType = d.UpdateType.Pause));
            });
          else if (e.length && [x.QueueStatus.Ready, x.QueueStatus.OnHold, x.QueueStatus.Active].includes(r.status)) {
            let t = Math.min(a, click.shiftKey ? Number.POSITIVE_INFINITY : 1);
            0 < t &&
              (this.pushAction(p.ActionType.UpdateQueue, (e) => {
                ((e.queueType = r.type), (e.updateType = d.UpdateType.Cancel), (e.item = objectRules), (e.quantity = t));
              }),
              this.eva.play('EVA_Canceled'));
          } else t = !0;
        }
        t || this.sound.play(m.SoundKey.GenericClick, f.ChannelType.Ui);
      } else if (0 === click.button) {
        const specialRules = click.target.rules;
        if (!isCombatantUiSpecialRules(specialRules)) return;
        if (
          (this.sound.play(m.SoundKey.GenericClick, f.ChannelType.Ui),
          this.player.superWeaponsTrait?.getAll().find((e) => e.rules === specialRules)?.status !==
            B.SuperWeaponStatus.Ready)
        )
          return;
        this.activateSpecialMode(specialRules);
      }
    }
  }
  pushOrder(
    t: number,
    i: CombatantUiOrderTarget,
    e: number = R.OrderFeedbackType.None,
    r: import('./SoundHandlerTypes').SoundHandlerOrderObject | undefined = void 0,
  ) {
    let s = this.game.getUnitSelection();
    var a = s.getHash();
    let n = s.getSelectedUnits(),
      o = this.actionQueue.getLast();
    if (o && o instanceof h.OrderUnitsAction && o.orderType === t && !o.queue && a === this.lastSelectionHash) {
      if (!o.target || !i || o.target.equals(i)) return;
      this.actionQueue.dequeueLast();
    }
    (a !== this.lastSelectionHash &&
      ((this.lastSelectionHash = a),
      this.pushAction(p.ActionType.SelectUnits, (e) => {
        e.unitIds = n.map((e) => e.id);
      })),
      this.pushAction(p.ActionType.OrderUnits, (e) => {
        ((e.orderType = t), (e.target = i));
      }),
      this.soundHandler.handleOrderPushed(r || n[0], t, e));
  }
  queueOrders(e: CombatantUiQueuedPath[]) {
    if (e.length) {
      for (let i of e) {
        this.pushAction(p.ActionType.SelectUnits, (e) => {
          e.unitIds = [...(i.units as Iterable<CombatantUiUnit>)].map((e) => e.id);
        });
        for (let t of i.waypoints)
          this.pushAction(p.ActionType.OrderUnits, (e) => {
            ((e.orderType = t.orderType), (e.target = t.target as CombatantUiOrderTarget), (e.queue = !0));
          });
      }
      this.pushAction(p.ActionType.SelectUnits, (e) => {
        e.unitIds = this.worldInteraction.unitSelectionHandler.getSelectedUnits().map((e) => e.id);
      });
    }
  }
  pushAction(e: number, t?: (action: CombatantUiAction) => void) {
    var i = this.actionFactory.create(e);
    (t?.(i), this.actionQueue.push(i));
  }
  invalidateOrderSelectionSync() {
    this.lastSelectionHash = -1;
  }
  activateSpecialMode(r: import('./CombatantUiContracts').CombatantUiSpecialRules) {
    this.specialMode?.dispose();
    let e = (this.specialMode = i.SpecialActionMode.factory(
      this.game.rules.superWeaponRules,
      r,
      this.superWeaponFxHandler,
      this.pointer,
      this.eva,
      (gameObject) => {
        const target = gameObject as CombatantUiUnit | undefined;
        return (
          !!target?.isBuilding() &&
          target.isSpawned &&
          !target.isDestroyed &&
          (target.owner === this.player || this.game.alliances.areAllied(target.owner, this.player))
        );
      },
      this.superWeaponRangePreview,
    ));
    (e.onExecute.subscribe(({ tile: t, tile2: i }) => {
      this.pushAction(p.ActionType.ActivateSuperWeapon, (e) => {
        ((e.superWeaponType = r.type),
          (e.tile = {
            x: t.rx,
            y: t.ry,
          }),
          i &&
            (e.tile2 = {
              x: i.rx,
              y: i.ry,
            }));
      });
    }),
      this.worldInteraction.setMode(e));
  }
  initKeyboardCommands(r: CombatantUiWorldInteraction) {
    let i = r.unitSelectionHandler,
      e = new H.SelectByTypeCmd(i);
    (e.init(),
      this.disposables.add(e),
      r
        .registerKeyCommand(T.KeyCommandType.Options, () => this.gameMenu.open())
        .registerKeyCommand(T.KeyCommandType.Scoreboard, () => this.gameMenu.openDiplo())
        .registerKeyCommand(T.KeyCommandType.DeployObject, () => this.handleDeploy())
        .registerKeyCommand(T.KeyCommandType.StopObject, () => this.handleStop())
        .registerKeyCommand(T.KeyCommandType.GuardObject, () => this.handleGuard())
        .registerKeyCommand(T.KeyCommandType.AllToCheer, () => this.pushOrder(y.OrderType.Cheer, void 0))
        .registerKeyCommand(T.KeyCommandType.TypeSelect, e)
        .registerKeyCommand(T.KeyCommandType.CombatantSelect, () => i.selectCombatants())
        .registerKeyCommand(T.KeyCommandType.VeterancyNav, () => i.selectByVeterancy())
        .registerKeyCommand(T.KeyCommandType.HealthNav, () => i.selectByHealth()),
      [
        T.KeyCommandType.TeamCreate_1,
        T.KeyCommandType.TeamCreate_2,
        T.KeyCommandType.TeamCreate_3,
        T.KeyCommandType.TeamCreate_4,
        T.KeyCommandType.TeamCreate_5,
        T.KeyCommandType.TeamCreate_6,
        T.KeyCommandType.TeamCreate_7,
        T.KeyCommandType.TeamCreate_8,
        T.KeyCommandType.TeamCreate_9,
        T.KeyCommandType.TeamCreate_10,
      ].forEach((e, t) => r.registerKeyCommand(e, () => i.createGroup((t + 1) % 10))),
      [
        T.KeyCommandType.TeamAddSelect_1,
        T.KeyCommandType.TeamAddSelect_2,
        T.KeyCommandType.TeamAddSelect_3,
        T.KeyCommandType.TeamAddSelect_4,
        T.KeyCommandType.TeamAddSelect_5,
        T.KeyCommandType.TeamAddSelect_6,
        T.KeyCommandType.TeamAddSelect_7,
        T.KeyCommandType.TeamAddSelect_8,
        T.KeyCommandType.TeamAddSelect_9,
        T.KeyCommandType.TeamAddSelect_10,
      ].forEach((e, t) => r.registerKeyCommand(e, () => i.addGroupToSelection((t + 1) % 10))));
    let s = new v.MapPanningHelper(this.game.map);
    ([
      T.KeyCommandType.TeamSelect_1,
      T.KeyCommandType.TeamSelect_2,
      T.KeyCommandType.TeamSelect_3,
      T.KeyCommandType.TeamSelect_4,
      T.KeyCommandType.TeamSelect_5,
      T.KeyCommandType.TeamSelect_6,
      T.KeyCommandType.TeamSelect_7,
      T.KeyCommandType.TeamSelect_8,
      T.KeyCommandType.TeamSelect_9,
      T.KeyCommandType.TeamSelect_10,
    ].forEach((e, t) =>
      r.registerKeyCommand(e, new b.SelectGroupCmd((t + 1) % 10, i, r.targetLines, s, this.worldScene.cameraPan)),
    ),
      [
        T.KeyCommandType.TeamCenter_1,
        T.KeyCommandType.TeamCenter_2,
        T.KeyCommandType.TeamCenter_3,
        T.KeyCommandType.TeamCenter_4,
        T.KeyCommandType.TeamCenter_5,
        T.KeyCommandType.TeamCenter_6,
        T.KeyCommandType.TeamCenter_7,
        T.KeyCommandType.TeamCenter_8,
        T.KeyCommandType.TeamCenter_9,
        T.KeyCommandType.TeamCenter_10,
      ].forEach((e, t) => r.registerKeyCommand(e, new S.CenterGroupCmd((t + 1) % 10, i, s, this.worldScene.cameraPan))),
      new Map([
        [T.KeyCommandType.StructureTab, w.SidebarCategory.Structures],
        [T.KeyCommandType.DefenseTab, w.SidebarCategory.Armory],
        [T.KeyCommandType.InfantryTab, w.SidebarCategory.Infantry],
        [T.KeyCommandType.UnitTab, w.SidebarCategory.Vehicles],
      ]).forEach((i, e) => {
        r.registerKeyCommand(e, () => {
          var e;
          this.sidebarModel.selectTab(i);
          for (e of this.player.production.getAllQueues().filter((e) => e.status === x.QueueStatus.Ready)) {
            var t = this.sidebarModel.getTabForQueueType(e.type);
            if (i === t.id && e.getFirst().rules.type === O.ObjectType.Building) {
              (this.placementMode.setBuilding(e.getFirst().rules), r.setMode(this.placementMode));
              break;
            }
          }
        });
      }),
      r.registerKeyCommand(
        T.KeyCommandType.CenterBase,
        new U.CenterBaseCmd(this.player, this.game.rules, s, this.worldScene.cameraPan),
      ),
      r.registerKeyCommand(T.KeyCommandType.ToggleSell, () => {
        this.sidebarModel.sellMode ? r.setMode(void 0) : r.setMode(this.sellMode);
      }),
      r.registerKeyCommand(T.KeyCommandType.ToggleRepair, () => {
        this.sidebarModel.repairMode ? r.setMode(void 0) : r.setMode(this.repairMode);
      }));
    let t = new E.LastRadarEventCmd(this.player, s, this.worldScene.cameraPan);
    (r.registerKeyCommand(T.KeyCommandType.CenterOnRadarEvent, t),
      this.disposables.add(this.game.events.subscribe((e) => t.handleGameEvent(e))));
    let a = () => {
      this.runtimeVars.cheatsEnabled.value
        ? r
            .registerKeyCommand(T.KeyCommandType.BuildCheat, () => (this.speedCheat.value = !this.speedCheat.value))
            .registerKeyCommand(T.KeyCommandType.FreeMoney, () => (this.player.credits += 1e4))
            .registerKeyCommand(T.KeyCommandType.ToggleShroud, () =>
              this.game.mapShroudTrait.revealMap(this.player, this.game),
            )
        : (r
            .unregisterKeyCommand(T.KeyCommandType.BuildCheat)
            .unregisterKeyCommand(T.KeyCommandType.FreeMoney)
            .unregisterKeyCommand(T.KeyCommandType.ToggleShroud),
          (this.speedCheat.value = !1));
    };
    (a(),
      this.runtimeVars.cheatsEnabled.onChange.subscribe(a),
      this.disposables.add(() => this.runtimeVars.cheatsEnabled.onChange.unsubscribe(a)),
      r.registerKeyCommand(
        T.KeyCommandType.ToggleFps,
        () => (this.runtimeVars.fps.value = !this.runtimeVars.fps.value),
      ),
      r.registerKeyCommand(
        T.KeyCommandType.TogglePersistentTags,
        () => (this.runtimeVars.persistentHoverTags.value = !this.runtimeVars.persistentHoverTags.value),
      ),
      r.registerKeyCommand(T.KeyCommandType.ToggleAlliance, () => {
        var e = this.game.rules.mpDialogSettings;
        if (e.alliesAllowed && e.allyChangeAllowed) {
          let t = i.getSelectedUnits()[0]?.owner as unknown as CombatantUiPlayer | undefined;
          t &&
            t !== this.player &&
            this.game.alliances.canRequestAlliance(t) &&
            this.pushAction(p.ActionType.ToggleAlliance, (e) => {
              ((e.toPlayer = t), (e.toggle = !this.game.alliances.areAllied(this.player, t)));
            });
        }
      }));
    let n = !1;
    (r.registerKeyCommand(T.KeyCommandType.PlanningMode, {
      triggerMode: A.TriggerMode.KeyDownUp,
      execute: (e: boolean) => {
        var t;
        e
          ? ((t = this.planningMode.exit()),
            this.sound.play(m.SoundKey.EndPlanningModeSound, f.ChannelType.Ui),
            this.queueOrders(t),
            n || (this.messageList.addUiFeedbackMessage(this.strings.get('MSG:PlanningModeIntro3')), (n = !0)))
          : (this.planningMode.enter(),
            this.planningMode.updateSelection(r.unitSelectionHandler.getSelectedUnits() as CombatantUiUnit[]),
            this.sound.play(m.SoundKey.StartPlanningModeSound, f.ChannelType.Ui),
            n || this.messageList.addUiFeedbackMessage(this.strings.get('MSG:PlanningModeIntro1Key')));
      },
    }),
      r.registerKeyCommand(T.KeyCommandType.ScatterObject, () => {
        this.planningMode.isActive()
          ? this.handleInvalidCommand(this.strings.get('MSG:PlanningModeNoScatter'))
          : this.pushOrder(y.OrderType.Scatter, void 0);
      }));
    let o = new P.SelectNextUnitCmd(i, s, this.worldScene.cameraPan, this.player, this.game.getWorld());
    (r.registerKeyCommand(T.KeyCommandType.NextObject, () => {
      (o.setReverse(!1), o.execute());
    }),
      r.registerKeyCommand(T.KeyCommandType.PreviousObject, () => {
        (o.setReverse(!0), o.execute());
      }),
      this.disposables.add(o));
    const startingLocation = this.game.map.startingLocations[this.player.startLocation];
    const startingTile = startingLocation && this.game.map.tiles.getByMapCoords(startingLocation.x, startingLocation.y);
    let c = startingTile ? s.computeCameraPanFromTile(startingTile.rx, startingTile.ry) : this.worldScene.cameraPan.getPan(),
      h = new Map();
    ([
      T.KeyCommandType.SetView1,
      T.KeyCommandType.SetView2,
      T.KeyCommandType.SetView3,
      T.KeyCommandType.SetView4,
    ].forEach((e, t) => {
      r.registerKeyCommand(e, new I.SetCameraLocationCmd(this.worldScene.cameraPan, h, t - 1));
    }),
      [T.KeyCommandType.View1, T.KeyCommandType.View2, T.KeyCommandType.View3, T.KeyCommandType.View4].forEach(
        (e, t) => {
          r.registerKeyCommand(e, new k.GoToCameraLocationCmd(this.worldScene.cameraPan, h, t - 1, c));
        },
      ),
      [
        T.KeyCommandType.Taunt_1,
        T.KeyCommandType.Taunt_2,
        T.KeyCommandType.Taunt_3,
        T.KeyCommandType.Taunt_4,
        T.KeyCommandType.Taunt_5,
        T.KeyCommandType.Taunt_6,
        T.KeyCommandType.Taunt_7,
        T.KeyCommandType.Taunt_8,
      ].forEach((e, t) => {
        r.registerKeyCommand(e, () => this.tauntHandler?.sendTaunt(t + 1));
      }),
      r.registerKeyCommand(T.KeyCommandType.PlaceBeacon, () => {
        r.getMode() !== this.beaconMode && r.setMode(this.beaconMode);
      }));
    const L = new N.CenterViewCmd(i, s, this.worldScene.cameraPan);
    r.registerKeyCommand(T.KeyCommandType.CenterView, L);
    let u = new j.FollowUnitCmd(i, this.renderableManager, r, s, this.worldScene.cameraPan, this.worldScene);
    (u.init(), this.disposables.add(u), r.registerKeyCommand(T.KeyCommandType.Follow, u));
    let d = () => this.sound.play(m.SoundKey.SystemError, f.ChannelType.Ui),
      g = [T.KeyCommandType.PageUser, T.KeyCommandType.ScreenCapture];
    g.forEach((e) => r.registerKeyCommand(e, d));
  }
  handleDeploy() {
    this.planningMode.isActive()
      ? this.handleInvalidCommand(this.strings.get('MSG:PlanningModeNoDeploy'))
      : this.pushOrder(y.OrderType.DeploySelected, void 0);
  }
  handleStop() {
    this.planningMode.isActive()
      ? this.handleInvalidCommand(this.strings.get('MSG:PlanningModeNoStop'))
      : this.pushOrder(y.OrderType.Stop, void 0);
  }
  handleGuard() {
    this.planningMode.isActive()
      ? this.handleInvalidCommand(this.strings.get('MSG:PlanningModeNoGuardArea'))
      : this.pushOrder(y.OrderType.Guard, void 0);
  }
  handleBeacon(t: PlacementTile) {
    this.isSinglePlayer ||
      (this.beaconFxHandler.canPingLocation(this.player, t) &&
        this.pushAction(p.ActionType.PingLocation, (e) => {
          e.tile = {
            x: t.rx,
            y: t.ry,
          };
        }));
  }
  handleCommandBarTeam(t: number, i: CombatantUiSelectionHandler) {
    let r = i.getGroupUnits(t);
    if (r.length) {
      if (i.getSelectedUnits().some((e) => r.includes(e))) {
        let e = new S.CenterGroupCmd(t, i, new v.MapPanningHelper(this.game.map), this.worldScene.cameraPan);
        e.execute();
      } else i.selectGroup(t);
    } else i.createGroup(t);
  }
  handleInvalidCommand(e: string) {
    (this.sound.play(m.SoundKey.ScoldSound, f.ChannelType.Ui), this.messageList.addUiFeedbackMessage(e));
  }
}
__export_CombatantUi = s;
export { __export_CombatantUi as CombatantUi };
