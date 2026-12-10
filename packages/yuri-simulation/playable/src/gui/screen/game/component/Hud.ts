import * as __dep0 from '../../../jsx/jsx';
import * as __dep1 from '../../../../data/ShpFile';
import * as __dep2 from '../../../../game/SideType';
import * as __dep3 from './hud/SidebarCard';
import * as __dep4 from './hud/SidebarTabs';
import * as __dep5 from './hud/SidebarIconButton';
import * as __dep6 from './hud/SidebarMenu';
import * as __dep7 from '../../../UiObject';
import * as __dep8 from '../../../HtmlContainer';
import * as __dep9 from '../../../../util/event';
import * as __dep10 from './hud/GameMenuContentArea';
import * as __dep11 from './hud/SidebarPower';
import * as __dep12 from './hud/SidebarCredits';
import * as __dep13 from './hud/SidebarRadar';
import * as __dep14 from './hud/viewmodel/CombatantSidebarModel';
import * as __dep15 from './hud/SidebarGameTime';
import * as __dep16 from './hud/Messages';
import * as __dep17 from './hud/SuperWeaponTimers';
import * as __dep18 from '../../../../engine/renderable/builder/ShpAggregator';
import * as __dep19 from './hud/commandBar/CommandBarButtonType';
import * as __dep20 from './hud/commandBar/commandButtonConfigs';
import * as __dep21 from '../../../../util/typeGuard';
import * as __dep22 from './hud/DebugText';
import * as __dep23 from '../../../../engine/Engine';
import * as __dep24 from '../../../../engine/EngineType';
import * as __dep25 from './hud/MobileHudLayout';
import portraitRadarAllied from '../../../../../resources/mobile-hud/portrait-radar-allied.png';
import portraitRadarSoviet from '../../../../../resources/mobile-hud/portrait-radar-soviet.png';
import { PortraitBattleHud } from './hud/PortraitBattleHud';
import { LandscapeBattleHud } from './hud/LandscapeBattleHud';
import { getLandscapeCommandButtons, type LandscapeCommandBarButton } from './hud/LandscapeShortcuts';
import { createPortraitRadarLayout } from './hud/PortraitRadarLayout';
import { ImageUtils } from '../../../../engine/gfx/ImageUtils';
import { SidebarCategory, SidebarItemTargetType } from './hud/viewmodel/SidebarModel';
import { TechnoRules } from '../../../../game/rules/TechnoRules';
import { ObjectArt } from '../../../../game/art/ObjectArt';
import type { KeyCommandTypeValue } from '../worldInteraction/keyboard/KeyCommandType';
import type { EventDispatcher, EventLike } from '../../../../util/event';
import type { Palette } from '../../../../data/Palette';
import type { ShpFile } from '../../../../data/ShpFile';
import type { JsxRenderable } from '../../../jsx/JsxTypes';
import type { MobileJoystickDisplayMode } from './hud/MobileHudLayout';
import type {
  HudAggregatedShp,
  HudCameoFilenames,
  HudCameoNameToIdMap,
  HudChatHistory,
  HudCommandBarButtonTypes,
  HudCountdownTimer,
  HudDebugText,
  HudDebugTextEnabled,
  HudDebugTextValue,
  HudGameMenuContentArea,
  HudImages,
  HudJsxRenderer,
  HudLocalPlayer,
  HudMenuContent,
  HudMenuContentContainer,
  HudMessageList,
  HudMessageSubmission,
  HudMessages,
  HudMobileLayout,
  HudMobileOngoingItems,
  HudMobilePanelImageCache,
  HudMobileToggleSprite,
  HudPalettes,
  HudPersistentHoverTags,
  HudPlayers,
  HudSidebarButtonContainer,
  HudSidebarButtons,
  HudSidebarCard,
  HudSidebarCardClickEvent,
  HudSidebarIconButton,
  HudSidebarMenu,
  HudSidebarMenuContainer,
  HudSidebarModel,
  HudSidebarPower,
  HudSidebarRadar,
  HudSidebarTop,
  HudSideType,
  HudStalemateDetectTrait,
  HudSuperWeaponTimers,
  HudUiObject,
  HudViewport,
} from './HudContracts';

interface HudPointerEvent {
  stopPropagation?(): void;
}

interface HudMobileSmokeWindow {
  __ra2webMobileHudSmoke?: {
    hud: Hud;
    getCommandButtonRects(): ScreenRect[];
    getExpanded(): boolean;
    getExpandFrame(): number;
    getJoystickDisplayMode(): MobileJoystickDisplayMode;
    getLayout(): HudMobileLayout;
    getModeFrame(): number | undefined;
    getOngoingCount(): number;
    getCameoNames(): string[];
    setJoystickDisplayMode(mode: MobileJoystickDisplayMode): void;
    setItems(items: HudMobileOngoingItems): void;
    toggleExpanded(): void;
  };
  __ra2webMobileHudSmokeItems?: HudMobileOngoingItems;
}
let __export_Hud: typeof Hud;
let Q: typeof __dep0;
let r: typeof __dep1;
let Y: typeof __dep2;
let Z: typeof __dep3;
let X: typeof __dep4;
let J: typeof __dep5;
let i: typeof __dep6;
let s: typeof __dep7;
let y: typeof __dep8;
let T: typeof __dep9;
let ee: typeof __dep10;
let te: typeof __dep11;
let ie: typeof __dep12;
let re: typeof __dep13;
let se: typeof __dep14;
let ae: typeof __dep15;
let ne: typeof __dep16;
let oe: typeof __dep17;
let le: typeof __dep18;
let c: typeof __dep19;
let ce: typeof __dep20;
let he: typeof __dep21;
let ue: typeof __dep22;
let de: typeof __dep23;
let ge: typeof __dep24;
let pe: typeof __dep25;
const mobileOngoingExpandedBySidebarModel = new WeakMap<object, boolean>();
(function (e) {
  Q = e;
})(__dep0);
(function (e) {
  r = e;
})(__dep1);
(function (e) {
  Y = e;
})(__dep2);
(function (e) {
  Z = e;
})(__dep3);
(function (e) {
  X = e;
})(__dep4);
(function (e) {
  J = e;
})(__dep5);
(function (e) {
  i = e;
})(__dep6);
(function (e) {
  s = e;
})(__dep7);
(function (e) {
  y = e;
})(__dep8);
(function (e) {
  T = e;
})(__dep9);
(function (e) {
  ee = e;
})(__dep10);
(function (e) {
  te = e;
})(__dep11);
(function (e) {
  ie = e;
})(__dep12);
(function (e) {
  re = e;
})(__dep13);
(function (e) {
  se = e;
})(__dep14);
(function (e) {
  ae = e;
})(__dep15);
(function (e) {
  ne = e;
})(__dep16);
(function (e) {
  oe = e;
})(__dep17);
(function (e) {
  le = e;
})(__dep18);
(function (e) {
  c = e;
})(__dep19);
(function (e) {
  ce = e;
})(__dep20);
(function (e) {
  he = e;
})(__dep21);
(function (e) {
  ue = e;
})(__dep22);
(function (e) {
  de = e;
})(__dep23);
(function (e) {
  ge = e;
})(__dep24);
(function (e) {
  pe = e;
})(__dep25);
class Hud extends s.UiObject {
  private readonly shortcutCommands = new T.EventDispatcher<KeyCommandTypeValue, Hud>();
  portraitBattleHud: PortraitBattleHud | undefined;
  landscapeBattleHud: LandscapeBattleHud | undefined;
  hudOverlayOpen = false;
  private portraitRadarCollapsed = false;
  declare _onCommandBarButtonClick: EventDispatcher<HudCommandBarButtonTypes[number], Hud>;
  declare _onCreditsTick: EventDispatcher<'up' | 'down', Hud>;
  declare _onDiploButtonClick: EventDispatcher<void, Hud>;
  declare _onMessageCancel: EventDispatcher<void, Hud>;
  declare _onMessageSubmit: EventDispatcher<HudMessageSubmission, Hud>;
  declare _onMessagesTick: EventDispatcher<void, Hud>;
  declare _onOptButtonClick: EventDispatcher<void, Hud>;
  declare _onRepairButtonClick: EventDispatcher<void, Hud>;
  declare _onScrollButtonClick: EventDispatcher<boolean, Hud>;
  declare _onSellButtonClick: EventDispatcher<void, Hud>;
  declare _onSidebarSlotClick: EventDispatcher<HudSidebarCardClickEvent, Hud>;
  declare _onSidebarTabClick: EventDispatcher<HudSidebarModel['activeTab']['id'], Hud>;
  declare actionBarHeight: number;
  declare cameoFilenames: HudCameoFilenames;
  declare chatHistory: HudChatHistory;
  declare commandBarButtonTypes: HudCommandBarButtonTypes;
  declare commandBarButtons: HudSidebarIconButton[];
  declare countdownTimer: HudCountdownTimer;
  declare debugText: HudDebugText;
  declare debugTextEnabled: HudDebugTextEnabled;
  declare debugTextValue: HudDebugTextValue;
  declare images: HudImages;
  declare jsxRenderer: HudJsxRenderer;
  declare leftGutterWidth: number;
  declare localPlayer: HudLocalPlayer;
  declare menuContent: HudMenuContent | undefined;
  declare menuContentContainer: HudMenuContentContainer;
  declare menuContentContainerInner: HudUiObject;
  declare messageList: HudMessageList;
  declare messages: HudMessages;
  declare mobileHudContainer: HudUiObject | undefined;
  declare mobileHudLayout: HudMobileLayout | undefined;
  declare mobileJoystickDisplayMode: MobileJoystickDisplayMode;
  declare mobileJoystickModeToggleSprite: HudMobileToggleSprite | undefined;
  declare mobileOngoingExpanded: boolean;
  declare mobileOngoingPanel: HudUiObject | undefined;
  declare mobilePanelImageCache: HudMobilePanelImageCache | undefined;
  declare palettes: HudPalettes;
  declare persistentHoverTags: HudPersistentHoverTags;
  declare briefingButton: boolean;
  declare pgDnButton: HudSidebarIconButton | undefined;
  declare pgUpButton: HudSidebarIconButton | undefined;
  declare players: HudPlayers;
  declare repairButton: HudSidebarIconButton | undefined;
  declare repeaterCount: number;
  declare repeaterHeight: number;
  declare sellButton: HudSidebarIconButton | undefined;
  declare sideCameoRepeaters: HudUiObject;
  declare sideType: HudSideType;
  declare sidebarButtonsContainer: HudSidebarButtonContainer;
  declare sidebarCard: HudSidebarCard;
  declare sidebarMenu: HudSidebarMenu | undefined;
  declare sidebarMenuContainer: HudSidebarMenuContainer;
  declare sidebarModel: HudSidebarModel;
  declare sidebarPower: HudSidebarPower;
  declare sidebarRadar: HudSidebarRadar;
  declare sidebarTop: HudSidebarTop | undefined;
  declare sidebarWidth: number;
  declare stalemateDetectTrait: HudStalemateDetectTrait;
  declare strings: StringLookup;
  declare superWeaponTimers: HudSuperWeaponTimers;
  declare viewport: HudViewport;

  constructor(
    e: HudSideType,
    t: HudViewport,
    i: HudImages,
    r: HudPalettes,
    s: HudCameoFilenames,
    a: HudSidebarModel,
    n: HudMessageList,
    o: HudChatHistory,
    l: HudDebugTextValue,
    c: HudDebugTextEnabled,
    h: HudLocalPlayer,
    u: HudPlayers,
    d: HudStalemateDetectTrait,
    g: HudCountdownTimer,
    p: HudJsxRenderer,
    m: StringLookup,
    f: HudCommandBarButtonTypes,
    v: HudPersistentHoverTags,
    briefingButton = false,
  ) {
    super(new THREE.Object3D(), new y.HtmlContainer());
    ((this.sideType = e),
      (this.viewport = t),
      (this.images = i),
      (this.palettes = r),
      (this.cameoFilenames = s),
      (this.sidebarModel = a),
      (this.messageList = n),
      (this.chatHistory = o),
      (this.debugTextValue = l),
      (this.debugTextEnabled = c),
      (this.localPlayer = h),
      (this.players = u),
      (this.stalemateDetectTrait = d),
      (this.countdownTimer = g),
      (this.jsxRenderer = p),
      (this.strings = m),
      (this.commandBarButtonTypes = f),
      (this.persistentHoverTags = v),
      (this.briefingButton = briefingButton),
      (this._onDiploButtonClick = new T.EventDispatcher()),
      (this._onOptButtonClick = new T.EventDispatcher()),
      (this._onRepairButtonClick = new T.EventDispatcher()),
      (this._onSellButtonClick = new T.EventDispatcher()),
      (this._onSidebarSlotClick = new T.EventDispatcher()),
      (this._onSidebarTabClick = new T.EventDispatcher()),
      (this._onCreditsTick = new T.EventDispatcher()),
      (this._onMessagesTick = new T.EventDispatcher()),
      (this._onMessageSubmit = new T.EventDispatcher()),
      (this._onMessageCancel = new T.EventDispatcher()),
      (this._onScrollButtonClick = new T.EventDispatcher()),
      (this._onCommandBarButtonClick = new T.EventDispatcher()),
      (this.commandBarButtons = []),
      (this.leftGutterWidth = 0),
      (this.mobileHudLayout = void 0),
      (this.mobileOngoingExpanded = mobileOngoingExpandedBySidebarModel.get(a as object) ?? !1),
      (this.mobileJoystickDisplayMode = pe.readMobileJoystickDisplayMode()),
      this.init());
  }
  setVisible(visible: boolean): void {
    if (!visible) this.landscapeBattleHud?.closeEditor();
    super.setVisible(visible);
  }
  get onDiploButtonClick() {
    return this._onDiploButtonClick.asEvent();
  }
  get onShortcutCommand() {
    return this.shortcutCommands.asEvent();
  }
  get onOptButtonClick() {
    return this._onOptButtonClick.asEvent();
  }
  get onRepairButtonClick() {
    return this._onRepairButtonClick.asEvent();
  }
  get onSellButtonClick() {
    return this._onSellButtonClick.asEvent();
  }
  get onSidebarSlotClick() {
    return this._onSidebarSlotClick.asEvent();
  }
  get onSidebarTabClick() {
    return this._onSidebarTabClick.asEvent();
  }
  get onCreditsTick() {
    return this._onCreditsTick.asEvent();
  }
  get onMessagesTick() {
    return this._onMessagesTick.asEvent();
  }
  get onMessageSubmit() {
    return this._onMessageSubmit.asEvent();
  }
  get onMessageCancel() {
    return this._onMessageCancel.asEvent();
  }
  get onScrollButtonClick() {
    return this._onScrollButtonClick.asEvent();
  }
  get onCommandBarButtonClick() {
    return this._onCommandBarButtonClick.asEvent();
  }
  getImage(e: string) {
    var t = this.images.get(e);
    if (!t) throw new Error(`Missing image "${e}"`);
    return t;
  }
  init(): void {
    const sidebarPalette = this.palettes.get('sidebar.pal');
    if (!sidebarPalette) throw new Error('Missing palette "sidebar.pal"');
    const isYuriThirdSide = de.Engine.getActiveEngine() === ge.EngineType.YurisRevenge && this.sideType === Y.SideType.ThirdSide;
    const creditsImage = this.getImage('credits.shp');
    const topImage = this.getImage('top.shp');
    const radarImage = isYuriThirdSide ? this.getImage('radary.shp') : this.getImage('radar.shp');
    const radarPalette = isYuriThirdSide ? this.palettes.get('radaryuri.pal') : sidebarPalette;
    if (!radarPalette) throw new Error('Missing palette "radaryuri.pal"');
    const sidebarStartImage = this.getImage('side1.shp');
    const sidebarRepeaterImage = this.getImage('side2.shp');
    const sidebarBackgroundRepeaterImage = this.getImage('side2b.shp');
    const sidebarEndImage = this.getImage('side3.shp');
    const sidebarAddonImage = this.getImage('addon.shp');
    const tab0Image = this.getImage('tab00.shp');
    const tab1Image = this.getImage('tab01.shp');
    const tab2Image = this.getImage('tab02.shp');
    const tab3Image = this.getImage('tab03.shp');
    const diplomacyButtonImage = this.getImage('diplobtn.shp');
    const optionsButtonImage = this.getImage('optbtn.shp');
    const repairButtonImage = this.getImage('repair.shp');
    const sellButtonImage = this.getImage('sell.shp');
    const pageUpImage = this.getImage('r-up.shp');
    const pageDownImage = this.getImage('r-dn.shp');
    const commandButtonImages = [...new Set(this.commandBarButtonTypes.map((type) => ce.commandButtonConfigs.find((config) => config.type === type)?.icon))]
      .map((name) => (name ? this.images.get(name) : void 0))
      .filter(he.isNotNullOrUndefined);
    const aggregate = new le.ShpAggregator().aggregate(
        [
          diplomacyButtonImage,
          optionsButtonImage,
          repairButtonImage,
          sellButtonImage,
          tab0Image,
          tab1Image,
          tab2Image,
          tab3Image,
          pageDownImage,
          pageUpImage,
          ...commandButtonImages,
        ].map((image) => le.ShpAggregator.getShpFrameInfo(image, !1)),
        'agg_hud.shp',
      );
    const commandButtonSize = Math.max(
      32,
      ...commandButtonImages.map((image) => Math.max(image.width, image.height)),
      diplomacyButtonImage.width,
      optionsButtonImage.width,
      repairButtonImage.width,
      sellButtonImage.width,
    );
    const sidebarWidth = (this.sidebarWidth = creditsImage.width);
    const sidebarRect = {
        x: this.viewport.width - sidebarWidth,
        y: 0,
        width: sidebarWidth,
        height: this.viewport.height,
      };
    const radarY = creditsImage.height + topImage.height;
    const sidebarStartY = radarY + radarImage.height;
    const firstRepeaterY = radarY + radarImage.height + sidebarStartImage.height;
    const repeaterCount = (this.repeaterCount = Math.max(
      0,
      Math.floor((sidebarRect.height - firstRepeaterY - sidebarEndImage.height) / sidebarRepeaterImage.height),
    ));
    const repeaterHeight = (this.repeaterHeight = sidebarRepeaterImage.height);
    const sidebarEndY = radarY + radarImage.height + sidebarStartImage.height + repeaterHeight * repeaterCount;
    const leftEndCapImage = this.getImage('lendcap.shp');
    let actionBarHeight = (this.actionBarHeight = leftEndCapImage.height);
    let actionBarY = this.viewport.y + this.viewport.height - actionBarHeight;
    const buttonBackgroundImage = this.getImage('bttnbkgd.shp');
    const rightEndCapImage = this.getImage('rendcap.shp');
    const buttonBackgroundWidth = Math.max(0, sidebarRect.x - leftEndCapImage.width - rightEndCapImage.width);
    const buttonBackgroundCount = Math.floor(buttonBackgroundWidth / buttonBackgroundImage.width);
    const partialButtonBackgroundWidth = buttonBackgroundWidth % buttonBackgroundImage.width;
    const partialButtonBackgroundImage = partialButtonBackgroundWidth
      ? buttonBackgroundImage.clip(partialButtonBackgroundWidth, buttonBackgroundImage.height)
      : undefined;
    let diplomacyButtonPosition = {
      x: 12,
      y: 4,
    };
    this.sideType !== Y.SideType.GDI &&
      (diplomacyButtonPosition = {
        x: 14,
        y: 5,
      });
    let repairButtonPosition = {
      x: 20,
      y: 8,
    };
    this.sideType !== Y.SideType.GDI &&
      (repairButtonPosition = {
        x: 34,
        y: 7,
      });
    let tabSpacing = 1;
    let tabPosition = {
        x: 26,
        y: -3,
      };
    this.sideType !== Y.SideType.GDI &&
      ((tabSpacing = 0),
      (tabPosition = {
        x: 20,
        y: -2,
      }));
    const cameoPalette = this.palettes.get('cameo.pal');
    if (!cameoPalette) throw new Error('Missing palette "cameo.pal"');
    const cameoImages = this.buildCameoFile();
    const cameoNameToIdMap = this.createCameoNameToIdMap();
    const mobileHud = pe.shouldUseMobileHudLayout(this.viewport);
    const portraitHud = mobileHud && pe.isPortraitHudViewport(this.viewport);
    const mobileHudLayout = portraitHud
      ? pe.createPortraitHudLayout(this.viewport)
      : mobileHud ? pe.createMobileHudLayout(this.viewport, {
          cameoWidth: cameoImages.width,
          cameoHeight: cameoImages.height,
          commandButtonSize,
          commandClusterSize: 298,
          contentRight: sidebarRect.x,
          shortcutBarMode: pe.readMobileShortcutBarMode(),
        })
      : void 0;
    if (mobileHudLayout) {
      ((this.leftGutterWidth = mobileHudLayout.leftGutterWidth),
        (this.mobileHudLayout = mobileHudLayout),
        (this.actionBarHeight = mobileHudLayout.actionBarHeight),
        (actionBarHeight = mobileHudLayout.actionBarHeight),
        (actionBarY = this.viewport.y + this.viewport.height));
      actionBarHeight && (actionBarY -= actionBarHeight);
    } else ((this.leftGutterWidth = 0), (this.mobileHudLayout = void 0));
    const portraitRadarLayout = createPortraitRadarLayout(
      this.viewport.width, radarImage, this.sideType === Y.SideType.GDI ? 'allied' : 'soviet',
    );
    const portraitRadarPosition = portraitHud
      ? {
          x: this.viewport.x + this.viewport.width - portraitRadarLayout.frameSize.width - 8,
          y: this.viewport.y + 64,
        }
      : { x: 0, y: 0 };
    const sidebarRenderX = portraitHud ? this.viewport.x + this.viewport.width + sidebarWidth : sidebarRect.x;
    const contentAreaX = this.viewport.x + this.leftGutterWidth;
    const contentAreaWidth = Math.max(
      1,
      (portraitHud ? this.viewport.x + this.viewport.width : sidebarRect.x) - this.leftGutterWidth,
    );
    const sidebarCardX = 22;
    const sidebarCardY = 1;
    const powerPosition =
      this.sideType === Y.SideType.GDI
        ? {
            x: 5,
            y: 2,
          }
        : {
            x: 0,
            y: 0,
          };
    const pageButtonX = 38;
    const pageButtonY = 7;
    const powerImage = this.getImage('powerp.shp');
    const textColor = this.getTextColor();
    this.add(
      ...this.jsxRenderer.render(
        Q.jsx(
          'fragment',
          null,
          Q.jsx(
            'container',
            {
              x: sidebarRenderX,
              y: sidebarRect.y,
            },
            Q.jsx(
              'sprite-batch',
              null,
              Q.jsx('sprite', {
                static: !0,
                image: creditsImage,
                palette: sidebarPalette,
              }),
              Q.jsx(
                'container',
                {
                  ref: (e) => (this.sidebarTop = e),
                  zIndex: 1,
                },
                this.sidebarModel instanceof se.CombatantSidebarModel
                  ? Q.jsx(ie.SidebarCredits, {
                      sidebarModel: this.sidebarModel,
                      height: creditsImage.height,
                      width: creditsImage.width,
                      textColor,
                      onTick: (e) => this._onCreditsTick.dispatch(this, e),
                    })
                  : Q.jsx(ae.SidebarGameTime, {
                      sidebarModel: this.sidebarModel,
                      height: creditsImage.height,
                      width: creditsImage.width,
                      textColor,
                    }),
              ),
              Q.jsx('sprite', {
                static: !0,
                image: topImage,
                palette: sidebarPalette,
                y: creditsImage.height,
              }),
              Q.jsx('sprite', {
                static: !0,
                image: radarImage,
                palette: radarPalette,
                y: radarY,
              }),
              portraitHud
                ? Q.jsx('fragment', null)
                : Q.jsx(re.SidebarRadar, {
                    image: radarImage,
                    palette: radarPalette,
                    y: radarY,
                    sidebarModel: this.sidebarModel instanceof se.CombatantSidebarModel ? this.sidebarModel : void 0,
                    zIndex: 1,
                    ref: (e) => (this.sidebarRadar = e),
                  }),
              Q.jsx('sprite', {
                static: !0,
                image: sidebarStartImage,
                palette: sidebarPalette,
                y: sidebarStartY,
              }),
              Array.from({ length: repeaterCount }, (_, index) =>
                Q.jsx('sprite', {
                  static: !0,
                  image: sidebarBackgroundRepeaterImage,
                  palette: sidebarPalette,
                  y: firstRepeaterY + repeaterHeight * index,
                }),
              ),
              Q.jsx(
                'sprite-batch',
                {
                  ref: (e) => (this.sideCameoRepeaters = e),
                },
                Array.from({ length: repeaterCount }, (_, index) =>
                  Q.jsx('sprite', {
                    static: !0,
                    image: sidebarRepeaterImage,
                    palette: sidebarPalette,
                    y: firstRepeaterY + repeaterHeight * index,
                    zIndex: 1,
                  }),
                ),
              ),
              Q.jsx(te.SidebarPower, {
                sidebarModel: this.sidebarModel,
                powerImg: powerImage,
                palette: sidebarPalette,
                x: powerPosition.x,
                y: firstRepeaterY,
                height: repeaterHeight * repeaterCount + powerPosition.y,
                ref: (e) => (this.sidebarPower = e),
                zIndex: 2,
                strings: this.strings,
              }),
              Q.jsx(Z.SidebarCard, {
                cameoImages,
                cameoPalette,
                cameoNameToIdMap,
                sidebarModel: this.sidebarModel,
                slots: 2 * repeaterCount,
                onSlotClick: (e) => this._onSidebarSlotClick.dispatch(this, e),
                x: sidebarCardX,
                y: firstRepeaterY + sidebarCardY,
                strings: this.strings,
                textColor,
                persistentHoverTags: this.persistentHoverTags,
                ref: (e) => (this.sidebarCard = e),
                zIndex: 2,
              }),
              Q.jsx('container', {
                ref: (e) => (this.sidebarMenuContainer = e),
                x: sidebarCardX - 1,
                y: firstRepeaterY + sidebarCardY,
                zIndex: 2,
              }),
              Q.jsx('sprite', {
                static: !0,
                image: sidebarEndImage,
                palette: sidebarPalette,
                y: sidebarEndY,
              }),
              Q.jsx('sprite', {
                static: !0,
                image: sidebarAddonImage,
                palette: sidebarPalette,
                y: sidebarEndY + sidebarEndImage.height,
              }),
            ),
          ),
          Q.jsx(
            'container',
            {
              x: sidebarRenderX,
              y: sidebarRect.y,
              ref: (e) => (this.sidebarButtonsContainer = e),
              zIndex: 2,
            },
            Q.jsx(J.SidebarIconButton, {
              image: aggregate.file,
              palette: sidebarPalette,
              imageFrameOffset: aggregate.imageIndexes.get(diplomacyButtonImage),
              x: diplomacyButtonPosition.x,
              y: creditsImage.height + diplomacyButtonPosition.y,
              onClick: () => this._onDiploButtonClick.dispatch(this, void 0),
              tooltip: this.strings.get(this.briefingButton ? 'Tip:BriefingButton' : 'Tip:DiplomacyButton'),
            }),
            Q.jsx(J.SidebarIconButton, {
              image: aggregate.file,
              palette: sidebarPalette,
              imageFrameOffset: aggregate.imageIndexes.get(optionsButtonImage),
              x: diplomacyButtonPosition.x + diplomacyButtonImage.width,
              y: creditsImage.height + diplomacyButtonPosition.y,
              onClick: () => this._onOptButtonClick.dispatch(this, void 0),
              tooltip: this.strings.get('Tip:OptionsButton'),
            }),
            Q.jsx(J.SidebarIconButton, {
              image: aggregate.file,
              palette: sidebarPalette,
              imageFrameOffset: aggregate.imageIndexes.get(repairButtonImage),
              x: repairButtonPosition.x,
              y: sidebarStartY + repairButtonPosition.y,
              toggle: this.sidebarModel.repairMode,
              ref: (e) => (this.repairButton = e),
              onClick: () => this._onRepairButtonClick.dispatch(this, void 0),
              tooltip: this.strings.get('TXT_REPAIR_MODE'),
            }),
            Q.jsx(J.SidebarIconButton, {
              image: aggregate.file,
              palette: sidebarPalette,
              imageFrameOffset: aggregate.imageIndexes.get(sellButtonImage),
              x: repairButtonPosition.x + repairButtonImage.width,
              y: sidebarStartY + repairButtonPosition.y,
              toggle: this.sidebarModel.sellMode,
              ref: (e) => (this.sellButton = e),
              onClick: () => this._onSellButtonClick.dispatch(this, void 0),
              tooltip: this.strings.get('TXT_SELL_MODE'),
            }),
            Q.jsx(X.SidebarTabs, {
              aggregatedImageData: aggregate,
              images: [tab0Image, tab1Image, tab2Image, tab3Image],
              palette: sidebarPalette,
              sidebarModel: this.sidebarModel,
              tabSpacing,
              onTabClick: (e) => {
                (this.sidebarModel.selectTab(e.id), this._onSidebarTabClick.dispatch(this, e.id));
              },
              strings: this.strings,
              x: tabPosition.x,
              y: firstRepeaterY - tab0Image.height + tabPosition.y,
            }),
            Q.jsx(J.SidebarIconButton, {
              image: aggregate.file,
              palette: sidebarPalette,
              disabled: !0,
              imageFrameOffset: aggregate.imageIndexes.get(pageDownImage),
              x: pageButtonX,
              y: sidebarEndY + pageButtonY,
              ref: (e) => (this.pgDnButton = e),
              onClick: () => this._onScrollButtonClick.dispatch(this, this.sidebarCard.pageDown()),
            }),
            Q.jsx(J.SidebarIconButton, {
              image: aggregate.file,
              palette: sidebarPalette,
              disabled: !0,
              imageFrameOffset: aggregate.imageIndexes.get(pageUpImage),
              x: pageButtonX + pageDownImage.width,
              y: sidebarEndY + pageButtonY,
              ref: (e) => (this.pgUpButton = e),
              onClick: () => this._onScrollButtonClick.dispatch(this, this.sidebarCard.pageUp()),
            }),
          ),
          portraitHud
            ? Q.jsx(re.SidebarRadar, {
                image: radarImage,
                palette: radarPalette,
                x: portraitRadarPosition.x,
                y: portraitRadarPosition.y,
                portrait: {
                  camera: this.jsxRenderer.getCamera(),
                  frameUrl: this.sideType === Y.SideType.GDI ? portraitRadarAllied : portraitRadarSoviet,
                  frameSize: portraitRadarLayout.frameSize,
                  frameBorderWidth: portraitRadarLayout.frameBorderWidth,
                  minimapSize: portraitRadarLayout.minimapSize,
                  minimapOffset: portraitRadarLayout.minimapOffset,
                  collapsedPosition: {
                    x: this.viewport.x + this.viewport.width - re.PORTRAIT_RADAR_CONTROLS_SIZE.width - 8,
                    y: this.viewport.y + 6,
                  },
                  stateKey: this.sidebarModel,
                  onCollapsedChange: (collapsed) => {
                    this.portraitRadarCollapsed = collapsed;
                    this.portraitBattleHud?.setRadarCollapsed(collapsed);
                  },
                  onRepairClick: () => {
                    this.portraitBattleHud!.closeDrawer();
                    this._onRepairButtonClick.dispatch(this, undefined);
                  },
                  onSellClick: () => {
                    this.portraitBattleHud!.closeDrawer();
                    this._onSellButtonClick.dispatch(this, undefined);
                  },
                },
                sidebarModel: this.sidebarModel instanceof se.CombatantSidebarModel ? this.sidebarModel : void 0,
                zIndex: 56,
                ref: (e) => (this.sidebarRadar = e),
              })
            : Q.jsx('fragment', null),
          portraitHud
            ? Q.jsx('container', {
                x: this.viewport.x + 12,
                y: this.viewport.y + this.viewport.height - i.PORTRAIT_MENU_BUTTONS_HEIGHT - 16,
                zIndex: 50,
                ref: (container) => { this.sidebarMenuContainer = container; },
              })
            : Q.jsx('fragment', null),
          portraitHud
            ? Q.jsx(PortraitBattleHud, {
                viewport: this.viewport,
                sidebarModel: this.sidebarModel,
                sideType: this.sideType,
                strings: this.strings,
                persistentHoverTags: this.persistentHoverTags,
                radarCollapsed: this.portraitRadarCollapsed,
                radarExpandedHeight: portraitRadarLayout.expandedHeight,
                getCancelModeActive: () => window.__ra2webVirtualJoystickLite?.getPortraitTargetMode() === 'cancel',
                getJoystickPositionEditing: () => window.__ra2webVirtualJoystickLite?.getPortraitPositionEditing(),
                onJoystickPositionEditingChange: (editing) => {
                  const joystick = window.__ra2webVirtualJoystickLite;
                  if (!joystick) throw new Error('Portrait joystick is not mounted');
                  joystick.setPortraitPositionEditing(editing);
                },
                getCameo: (item) => ImageUtils.convertShpToCanvas(
                  this.images.get(`${item.cameo}.shp`) ?? this.getImage(`${ObjectArt.MISSING_CAMEO}.shp`),
                  cameoPalette,
                ),
                productionClock: {
                  sheet: ImageUtils.convertShpToCanvas(this.getImage('gclock2.shp'), sidebarPalette),
                  frameCount: this.getImage('gclock2.shp').numImages,
                },
                textColor,
                getCost: (item) => {
                  if (item.target.type !== SidebarItemTargetType.Techno) return undefined;
                  if (!(this.sidebarModel instanceof se.CombatantSidebarModel)) return item.target.rules.cost;
                  if (!(item.target.rules instanceof TechnoRules)) {
                    throw new Error(`Invalid production rules for "${item.target.rules.name}"`);
                  }
                  return this.sidebarModel.computePurchaseCost(item.target.rules);
                },
                onSlotClick: (event) => this._onSidebarSlotClick.dispatch(this, event),
                onTabClick: (category) => {
                  this.sidebarModel.selectTab(category);
                  this._onSidebarTabClick.dispatch(this, category);
                },
                onOptionsClick: () => this._onOptButtonClick.dispatch(this, undefined),
                onDiplomacyClick: () => this._onDiploButtonClick.dispatch(this, undefined),
                onCommand: (command) => this.shortcutCommands.dispatch(this, command),
                onOverlayChange: (open) => {
                  this.hudOverlayOpen = open;
                  window.__ra2webVirtualJoystickLite?.setHudOverlayOpen?.(open);
                },
                ref: (component) => {
                  this.portraitBattleHud = component;
                  component.setRadarCollapsed(this.portraitRadarCollapsed);
                },
              })
            : mobileHudLayout
            ? Q.jsx('fragment', null,
                this.renderMobileHudPanels(
                  mobileHudLayout,
                  cameoPalette,
                  textColor,
                  cameoImages,
                  cameoNameToIdMap,
                ),
                Q.jsx(LandscapeBattleHud, {
                  viewport: this.viewport,
                  layout: mobileHudLayout,
                  contentRight: sidebarRect.x,
                  sideType: this.sideType,
                  strings: this.strings,
                  profile: this.sidebarModel.replay ? 'replay'
                    : this.sidebarModel instanceof se.CombatantSidebarModel ? 'combatant' : 'observer',
                  availableCommandBarButtons: getLandscapeCommandButtons(this.commandBarButtonTypes),
                  defaultCommandBarButtons: getLandscapeCommandButtons(this.commandBarButtonTypes),
                  productionExpanded: this.mobileOngoingExpanded,
                  onProductionToggle: () => this.toggleMobileOngoingPanel(),
                  getCommandBarImage: (button) => this.createLandscapeCommandImage(button, sidebarPalette),
                  onShortcut: (action) => {
                    if (window.__ra2webVirtualJoystickLite?.getLandscapePositionEditing()) return;
                    if (action.kind === 'command-bar') this._onCommandBarButtonClick.dispatch(this, action.button);
                    else this.shortcutCommands.dispatch(this, action.command);
                  },
                  onJoystickShortcutsChange: (keys) => {
                    const joystick = window.__ra2webVirtualJoystickLite;
                    if (!joystick) throw new Error('Landscape joystick is not mounted');
                    joystick.setLandscapeShortcuts(keys);
                  },
                  getJoystickAdjustmentSize: () => window.__ra2webVirtualJoystickLite?.getLandscapeAdjustmentSize() ?? 1,
                  getJoystickAdjustmentEditing: () => window.__ra2webVirtualJoystickLite?.getLandscapePositionEditing() ?? false,
                  onJoystickAdjustmentStart: () => window.__ra2webVirtualJoystickLite?.beginLandscapeAdjustment() ?? false,
                  onJoystickAdjustmentSizeChange: (size) => window.__ra2webVirtualJoystickLite?.setLandscapeAdjustmentSize(size),
                  onJoystickAdjustmentReset: () => window.__ra2webVirtualJoystickLite?.resetLandscapeAdjustment(),
                  onJoystickAdjustmentFinish: (save) => window.__ra2webVirtualJoystickLite?.finishLandscapeAdjustment(save),
                  onOverlayChange: (open) => {
                    this.hudOverlayOpen = open;
                    window.__ra2webVirtualJoystickLite?.setHudOverlayOpen?.(open);
                  },
                  ref: (component) => { this.landscapeBattleHud = component; },
                }),
              )
            : Q.jsx(
                'container',
                {
                  x: this.viewport.x,
                  y: actionBarY,
                },
                Q.jsx(
                  'container',
                  {
                    x: leftEndCapImage.width,
                    zIndex: 1,
                  },
                  this.renderCommandBarButtons(aggregate, this.commandBarButtonTypes, buttonBackgroundImage.width, buttonBackgroundCount),
                ),
                Q.jsx(
                  'sprite-batch',
                  null,
                  Q.jsx('sprite', {
                    static: !0,
                    image: leftEndCapImage,
                    palette: sidebarPalette,
                  }),
                  Array.from({ length: buttonBackgroundCount }, (_, index) =>
                    Q.jsx('sprite', {
                      static: !0,
                      image: buttonBackgroundImage,
                      palette: sidebarPalette,
                      x: leftEndCapImage.width + buttonBackgroundImage.width * index,
                    }),
                  ),
                  partialButtonBackgroundImage
                    ? Q.jsx('sprite', {
                        static: !0,
                        image: partialButtonBackgroundImage,
                        palette: sidebarPalette,
                        x: leftEndCapImage.width + buttonBackgroundCount * buttonBackgroundImage.width,
                      })
                    : [],
                  Q.jsx('sprite', {
                    static: !0,
                    image: rightEndCapImage,
                    palette: sidebarPalette,
                    x: sidebarRect.x - rightEndCapImage.width,
                  }),
                ),
              ),
          Q.jsx(ne.Messages, {
            messages: this.messageList,
            chatHistory: this.chatHistory,
            x: contentAreaX,
            y: portraitHud ? 60 : 0,
            width: Math.max(1, contentAreaWidth - (portraitHud ? 124 : 10)),
            height: 200,
            ref: (e) => (this.messages = e),
            strings: this.strings,
            onMessageTick: () => this._onMessagesTick.dispatch(this),
            onMessageSubmit: (e) => this._onMessageSubmit.dispatch(this, e),
            onMessageCancel: () => this._onMessageCancel.dispatch(this),
          }),
          Q.jsx(ue.DebugText, {
            text: this.debugTextValue,
            visible: this.debugTextEnabled,
            color: new THREE.Color(16777215),
            x: contentAreaX + 20,
            y: 200,
            width: Math.max(1, Math.floor(contentAreaWidth / 2)),
            height: 200,
            ref: (e) => (this.debugText = e),
          }),
          Q.jsx(oe.SuperWeaponTimers, {
            localPlayer: this.localPlayer,
            players: this.players,
            stalemateDetectTrait: this.stalemateDetectTrait,
            countdownTimer: this.countdownTimer,
            strings: this.strings,
            width: 200,
            height: 500,
            x: sidebarRect.x - 200,
            y: actionBarY - 500,
            ref: (e) => (this.superWeaponTimers = e),
          }),
          Q.jsx(ee.GameMenuContentArea, {
            hidden: !0,
            screenSize: this.viewport,
            viewport: {
              x: contentAreaX,
              y: this.viewport.y,
              width: contentAreaWidth,
              height: portraitHud ? this.viewport.height - 156 : actionBarY,
            },
            portrait: portraitHud,
            sideType: this.sideType,
            images: this.images,
            ref: (e) => (this.menuContentContainer = e.getUiObject()),
            innerRef: (e) => (this.menuContentContainerInner = e),
          }),
        ),
      ),
    );
  }
  getTextColor(): string {
    return this.sideType === Y.SideType.GDI ? 'rgb(165,211,255)' : 'yellow';
  }
  stopUiPointerEvent(e: HudPointerEvent | undefined): void {
    e?.stopPropagation?.();
  }
  createMobilePanelImage(e: number, t: number, i = 'panel'): HTMLCanvasElement {
    let r = `${i}:${e}x${t}`;
    if (!this.mobilePanelImageCache) this.mobilePanelImageCache = new Map();
    const cached = this.mobilePanelImageCache.get(r);
    if (cached && !Array.isArray(cached)) return cached;
    let s = document.createElement('canvas');
    ((s.width = Math.max(1, Math.floor(e))), (s.height = Math.max(1, Math.floor(t))));
    let a = s.getContext('2d');
    if (a) {
      let n = s.width,
        o = s.height;
      ((a.fillStyle = i === 'fixed-controls' ? '#080a0e' : 'rgba(0, 0, 0, 0.5)'), a.fillRect(0, 0, n, o));
    }
    return (this.mobilePanelImageCache.set(r, s), s);
  }
  createMobileJoystickModeImages(width: number, height: number): HTMLCanvasElement[] {
    const cacheKey = `joystick-mode:${width}x${height}`;
    if (!this.mobilePanelImageCache) this.mobilePanelImageCache = new Map();
    const cached = this.mobilePanelImageCache.get(cacheKey);
    if (cached && Array.isArray(cached)) return cached;
    const createImage = (showSurroundings: boolean): HTMLCanvasElement => {
      const canvas = document.createElement('canvas');
      ((canvas.width = Math.max(1, Math.floor(width))), (canvas.height = Math.max(1, Math.floor(height))));
      const context = canvas.getContext('2d');
      if (context) {
        const centerX = canvas.width / 2,
          centerY = canvas.height / 2,
          coreRadius = Math.max(5, Math.min(canvas.width, canvas.height) * 0.16),
          orbitRadius = Math.max(coreRadius + 4, Math.min(canvas.width, canvas.height) * 0.32);
        ((context.fillStyle = 'rgba(0, 0, 0, 0.56)'), context.fillRect(0, 0, canvas.width, canvas.height));
        if (showSurroundings) {
          context.fillStyle = 'rgba(255, 104, 104, 0.88)';
          for (let index = 0; index < 6; index++) {
            const angle = (Math.PI * 2 * index) / 6;
            (context.beginPath(),
              context.arc(
                centerX + Math.cos(angle) * orbitRadius,
                centerY + Math.sin(angle) * orbitRadius,
                Math.max(2, coreRadius * 0.36),
                0,
                Math.PI * 2,
              ),
              context.fill());
          }
        }
        ((context.fillStyle = 'rgba(255, 224, 120, 0.94)'),
          context.beginPath(),
          context.arc(centerX, centerY, coreRadius, 0, Math.PI * 2),
          context.fill(),
          (context.strokeStyle = 'rgba(255, 245, 196, 0.92)'),
          (context.lineWidth = 2),
          context.stroke());
      }
      return canvas;
    };
    const images = [createImage(!1), createImage(!0)];
    return (this.mobilePanelImageCache.set(cacheKey, images), images);
  }
  renderMobileHudPanels(
    e: HudMobileLayout,
    r: Palette,
    s: string,
    a: ShpFile,
    n: HudCameoNameToIdMap,
  ): JsxRenderable {
    let o = () => this.getMobileHudSmokeItems() ?? pe.collectOngoingSidebarItems(this.sidebarModel),
      u = this.createMobileJoystickModeImages(e.modeButton.width, e.modeButton.height),
      v = e.modeButton.x + e.modeButton.width / 2,
      b = e.modeButton.y + e.modeButton.height / 2,
      p = e.expandedPanel.x + e.panelPadding,
      m = e.expandedPanel.y + e.panelPadding;
    this.exposeMobileHudSmokeDebug(e, o, n);
    return Q.jsx(
      'container',
      {
        ref: (e) => (this.mobileHudContainer = e),
        zIndex: 4,
      },
      // Keep the complete fixed control strip opaque, including gaps and the
      // area behind its canvas mode icon. Its artwork remains above this plate.
      Q.jsx('sprite', {
        images: [this.createMobilePanelImage(e.quickPanel.width, e.quickPanel.height, 'fixed-controls')],
        x: e.quickPanel.x + e.quickPanel.width / 2,
        y: e.quickPanel.y + e.quickPanel.height / 2,
        zIndex: 0,
        transparent: !1,
      }),
      Q.jsx('sprite', {
        images: u,
        frame: this.getMobileJoystickModeFrame(),
        x: v,
        y: b,
        zIndex: 22,
        transparent: !0,
        ref: (e) => (this.mobileJoystickModeToggleSprite = e as HudMobileToggleSprite),
        onMouseDown: (e: HudPointerEvent) => this.stopUiPointerEvent(e),
        onMouseUp: (e: HudPointerEvent) => this.stopUiPointerEvent(e),
        onClick: (e: HudPointerEvent) => {
          (this.stopUiPointerEvent(e), this.toggleMobileJoystickDisplayMode());
        },
      }),
      Q.jsx(
        'container',
        {
          ref: (e) => (this.mobileOngoingPanel = e),
          hidden: !this.mobileOngoingExpanded,
          zIndex: 30,
        },
        Q.jsx('sprite', {
          images: [this.createMobilePanelImage(e.expandedPanel.width, e.expandedPanel.height, 'expanded-panel')],
          x: e.expandedPanel.x + e.expandedPanel.width / 2,
          y: e.expandedPanel.y + e.expandedPanel.height / 2,
          zIndex: 0,
          transparent: !0,
          onMouseDown: (e: HudPointerEvent) => this.stopUiPointerEvent(e),
          onMouseUp: (e: HudPointerEvent) => this.stopUiPointerEvent(e),
          onClick: (e: HudPointerEvent) => this.stopUiPointerEvent(e),
        }),
        Q.jsx(Z.SidebarCard, {
          cameoImages: a,
          cameoPalette: r,
          cameoNameToIdMap: n,
          sidebarModel: this.sidebarModel,
          slots: e.ongoingSlots,
          columns: e.ongoingColumns,
          columnGap: e.ongoingColumnGap,
          rowGap: e.ongoingRowGap,
          hitPadding: 0,
          pagingStride: e.ongoingColumns,
          itemsProvider: o,
          onSlotClick: (e) => this._onSidebarSlotClick.dispatch(this, e),
          x: p,
          y: m,
          strings: this.strings,
          textColor: s,
          persistentHoverTags: this.persistentHoverTags,
          zIndex: 1,
        }),
      ),
    );
  }
  getMobileHudSmokeItems(): HudMobileOngoingItems | undefined {
    try {
      if (!globalThis?.location?.search?.includes('mobileHudBrowserSmoke')) return;
      const e = (globalThis as typeof globalThis & HudMobileSmokeWindow).__ra2webMobileHudSmokeItems;
      return Array.isArray(e) ? e : void 0;
    } catch (_error) {}
  }
  exposeMobileHudSmokeDebug(e: HudMobileLayout, t: () => HudMobileOngoingItems, i: HudCameoNameToIdMap): void {
    try {
      if (!globalThis?.location?.search?.includes('mobileHudBrowserSmoke')) return;
      const smokeWindow = globalThis as typeof globalThis & HudMobileSmokeWindow;
      smokeWindow.__ra2webMobileHudSmoke = {
        hud: this,
        getCommandButtonRects: () => {
          if (!this.landscapeBattleHud) throw new Error('Landscape shortcut HUD is not mounted');
          return this.landscapeBattleHud.getShortcutButtonRects();
        },
        getExpanded: () => this.mobileOngoingExpanded,
        getExpandFrame: () => this.getMobileExpandFrame(),
        getJoystickDisplayMode: () => this.mobileJoystickDisplayMode,
        getLayout: () => e,
        getModeFrame: () => this.mobileJoystickModeToggleSprite?.getFrame(),
        getOngoingCount: () => t().length,
        getCameoNames: () => [...i.keys()],
        setJoystickDisplayMode: (mode) => this.setMobileJoystickDisplayMode(mode),
        setItems: (items) => {
          smokeWindow.__ra2webMobileHudSmokeItems = items;
        },
        toggleExpanded: () => this.toggleMobileOngoingPanel(),
      };
    } catch (_error) {}
  }
  createLandscapeCommandImage(button: LandscapeCommandBarButton, palette: Palette): HTMLCanvasElement {
    const config = ce.commandButtonConfigs.find((entry) => entry.type === button);
    if (!config) throw new Error(`Missing command bar config for ${c.CommandBarButtonType[button]}`);
    const image = this.getImage(config.icon);
    const sheet = ImageUtils.convertShpToCanvas(image, palette);
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not create landscape command canvas');
    context.imageSmoothingEnabled = false;
    context.drawImage(sheet, 0, 0, image.width, image.height, 0, 0, image.width, image.height);
    return canvas;
  }
  getMobileExpandFrame(): number {
    return this.mobileOngoingExpanded ? 0 : 1;
  }
  getMobileJoystickModeFrame(): number {
    return 'full' === this.mobileJoystickDisplayMode ? 1 : 0;
  }
  toggleMobileOngoingPanel(): void {
    if (window.__ra2webVirtualJoystickLite?.getLandscapePositionEditing()) return;
    ((this.mobileOngoingExpanded = !this.mobileOngoingExpanded),
      mobileOngoingExpandedBySidebarModel.set(this.sidebarModel as object, this.mobileOngoingExpanded),
      this.mobileOngoingPanel?.setVisible(this.mobileOngoingExpanded),
      this.landscapeBattleHud?.setProductionExpanded(this.mobileOngoingExpanded));
  }
  setMobileJoystickDisplayMode(mode: MobileJoystickDisplayMode): void {
    if (window.__ra2webVirtualJoystickLite?.getLandscapePositionEditing()) return;
    ((this.mobileJoystickDisplayMode = pe.normalizeMobileJoystickDisplayMode(mode)),
      pe.writeMobileJoystickDisplayMode(this.mobileJoystickDisplayMode),
      window.__ra2webVirtualJoystickLite?.setDisplayMode?.(this.mobileJoystickDisplayMode, !1),
      this.mobileJoystickModeToggleSprite?.setFrame(this.getMobileJoystickModeFrame()));
  }
  toggleMobileJoystickDisplayMode(): void {
    this.setMobileJoystickDisplayMode('full' === this.mobileJoystickDisplayMode ? 'joystick-only' : 'full');
  }
  createSidebarMenu(e: HudSidebarButtons): HudSidebarMenu {
    return this.jsxRenderer.render(
      Q.jsx(i.SidebarMenu, {
        buttonImg: this.getImage('sidebttn.shp'),
        buttonPal: 'sidebar.pal',
        menuHeight: this.repeaterHeight * this.repeaterCount - 2,
        buttons: e,
        portraitWidth: this.mobileHudLayout?.presentation === 'portrait' ? this.viewport.width - 24 : undefined,
      }),
    )[0] as HudSidebarMenu;
  }
  showSidebarMenu(e: HudSidebarButtons): void {
    this.portraitBattleHud?.setMenuOpen(true);
    this.landscapeBattleHud?.setMenuOpen(true);
    (this.destroySidebarMenu(),
      (this.sidebarMenu = this.createSidebarMenu(e)),
      this.sidebarMenuContainer.add(this.sidebarMenu),
      this.sideCameoRepeaters.setVisible(!1),
      this.remove(this.sidebarButtonsContainer),
      this.sidebarCard.hide(),
      this.sidebarPower.hide(),
      this.sidebarTop?.setVisible(!1),
      this.sidebarRadar?.hide(),
      this.commandBarButtons?.forEach((e) => e.getUiObject().setVisible(!1)),
      this.mobileHudContainer?.setVisible(!1),
      this.messages.getUiObject().setVisible(!1),
      this.debugText.getUiObject().setVisible(!1),
      this.superWeaponTimers.getUiObject().setVisible(!1));
  }
  hideSidebarMenu(): void {
    this.portraitBattleHud?.setMenuOpen(false);
    this.landscapeBattleHud?.setMenuOpen(false);
    (this.sideCameoRepeaters.setVisible(!0),
      this.destroySidebarMenu(),
      this.add(this.sidebarButtonsContainer),
      this.sidebarCard.show(),
      this.sidebarPower.show(),
      this.sidebarTop?.setVisible(!0),
      this.sidebarRadar?.show(),
      this.commandBarButtons?.forEach((e) => e.getUiObject().setVisible(!0)),
      this.mobileHudContainer?.setVisible(!0),
      this.messages.getUiObject().setVisible(!0),
      this.debugText.getUiObject().setVisible(!0),
      this.superWeaponTimers.getUiObject().setVisible(!0));
  }
  setMenuContentComponent(e: HudMenuContent | undefined): void {
    let t = this.menuContentContainerInner;
    (this.menuContent && (t.remove(this.menuContent), this.menuContent.destroy(), (this.menuContent = void 0)),
      e && (t.add(e), (this.menuContent = e)));
  }
  setMinimap(e: Parameters<HudSidebarRadar['setMinimap']>[0]): void {
    this.sidebarRadar.setMinimap(e);
  }
  mountCampaignRadarMovie(overlay: HTMLElement): (() => void) | undefined {
    return this.sidebarRadar.mountCampaignMovie(overlay);
  }
  toggleMenuContentVisibility(e: boolean): void {
    this.menuContentContainer.setVisible(e);
  }
  renderCommandBarButtons(
    t: HudAggregatedShp,
    e: HudCommandBarButtonTypes,
    i: number,
    r: number,
  ): JsxRenderable[] {
    let s = 0;
    const a: JsxRenderable[] = [];
    for (let l of e.slice(0, r))
      if (l !== c.CommandBarButtonType.Separator) {
        let e = ce.commandButtonConfigs.find((e) => e.type === l);
        var n, o;
        e
          ? (n = this.images.get(e.icon))
            ? ((o = t.imageIndexes.get(n)),
              a.push(
                Q.jsx(J.SidebarIconButton, {
                  image: void 0 !== o ? t.file : n,
                  imageFrameOffset: o,
                  palette: 'sidebar.pal',
                  tooltip: e.tooltip(this.strings),
                  x: s,
                  onClick: () => {
                    this._onCommandBarButtonClick.dispatch(this, l);
                  },
                  ref: (e) => this.commandBarButtons.push(e),
                }),
              ),
              (s += n.width))
            : console.warn(`Missing image for command bar button "${c.CommandBarButtonType[l]}"`)
          : console.warn(`Unknown command bar button type "${l}"`);
      } else s += i;
    return a;
  }
  buildCameoFile(): ShpFile {
    let i = new r.ShpFile();
    return (
      (i.filename = 'agg_cameos.shp'),
      this.cameoFilenames.forEach((e) => {
        let t = this.getImage(e);
        (i.width || (i.width = t.width), i.height || (i.height = t.height), i.addImage(t.getImage(0)));
      }),
      i
    );
  }
  createCameoNameToIdMap(): HudCameoNameToIdMap {
    const e = new Map<string, number>();
    for (let t = 0; t < this.cameoFilenames.length; ++t) e.set(this.cameoFilenames[t], t);
    return e;
  }
  destroySidebarMenu(): void {
    this.sidebarMenu && (this.sidebarMenuContainer.remove(this.sidebarMenu), this.sidebarMenu.destroy());
  }
  update(e: number): void {
    (super.update(e),
      this.repairButton?.setToggleState(this.sidebarModel.repairMode),
      this.sellButton?.setToggleState(this.sidebarModel.sellMode));
    var t = 0 < this.sidebarModel.activeTab.items.length - 2 * this.repeaterCount;
    (this.pgUpButton?.setDisabled(!t), this.pgDnButton?.setDisabled(!t));
  }
  destroy(): void {
    (this.sidebarButtonsContainer.destroy(),
      this.destroySidebarMenu(),
      this.sidebarRadar.setMinimap(void 0),
      super.destroy());
  }
}
__export_Hud = Hud;
export { __export_Hud as Hud };
