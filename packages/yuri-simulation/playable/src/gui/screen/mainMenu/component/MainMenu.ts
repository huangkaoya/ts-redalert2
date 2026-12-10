import { jsx as createJsx } from '../../../jsx/jsx';
import { UiObject } from '../../../UiObject';
import { HtmlContainer } from '../../../HtmlContainer';
import { MenuVideo } from './MenuVideo';
import { MenuButton, type MenuButtonProps } from '../../../component/MenuButton';
import { EventDispatcher } from '../../../../util/event';
import { MenuButtonState, MenuSlotAnimationRunner } from './MenuSlotAnimationRunner';
import { HtmlView } from '../../../jsx/HtmlView';
import { MenuMpSlotAnimRunner } from './MenuMpSlotAnimRunner';
import { MenuMpSlotText, type MenuMpSlotTextProps } from './MenuMpSlotText';
import { SidebarPreview } from './SidebarPreview';
import { MenuTooltip } from './MenuTooltip';
import { VersionString, type VersionStringProps } from './VersionString';
import type { ShpFile } from '../../../../data/ShpFile';
import type { HtmlReactElement } from '../../../HtmlReactElement';
import type { MainMenuSidebarButton } from '../MainMenuScreenTypes';

type MainMenuUiObject = UiObject;
type MainMenuSprite = UiObject & { getAnimationRunner(): InstanceType<typeof MenuSlotAnimationRunner> };
type MainMenuVideo = InstanceType<typeof HtmlView>;
type MainMenuVersionView = InstanceType<typeof HtmlView> & {
  getElement(): HtmlReactElement<VersionStringProps>;
};
interface MainMenuJsxRenderer {
  render(element: unknown): MainMenuUiObject[];
}
interface MainMenuSidebarMpContent {
  icon?: string;
  text: string;
  tooltip?: string;
}
interface MainMenuButton extends MainMenuSidebarButton {
  flashing?: boolean;
}

const n = { jsx: createJsx as (type: unknown, props: unknown, ...children: unknown[]) => unknown };
const i = { UiObject };
const s = { HtmlContainer };
const a = { MenuVideo };
const o = { MenuButton };
const l = { EventDispatcher };
const c = { MenuButtonState, MenuSlotAnimationRunner };
const h = { HtmlView };
const u = { MenuMpSlotAnimRunner };
const d = { MenuMpSlotText };
const g = { SidebarPreview };
const p = { MenuTooltip };
const m = { VersionString };

let __export_MainMenu: typeof r;
class r extends i.UiObject {
  viewport: ScreenRect;
  images: ReadonlyMap<string, ShpFile>;
  jsxRenderer: MainMenuJsxRenderer;
  videoSrc: string | Blob | undefined;
  rootObjects: MainMenuUiObject[];
  sidebarObjects: MainMenuUiObject[];
  sidebarSlots: MainMenuSprite[];
  sidebarMpSlotEnabled: boolean;
  sidebarButtons: HtmlReactElement<MenuButtonProps>[];
  sidebarButtonConfigs: Array<MainMenuButton | undefined>;
  sidebarCollapsed: boolean;
  sidebarButtonsRawConfigs: MainMenuButton[] | undefined;
  sidebarNeedsRefresh: boolean | undefined;
  contentComponent: MainMenuUiObject | undefined;
  mainContainer!: MainMenuUiObject;
  statusBar!: MainMenuUiObject;
  sidebarContainer!: MainMenuUiObject;
  sidebarMpSlotContainer!: MainMenuUiObject;
  sidebarMpSlot!: MainMenuSprite;
  sidebarMpSlotContentEl!: HtmlReactElement<MenuMpSlotTextProps>;
  sidebarMpSlotContent: MainMenuSidebarMpContent | undefined;
  sidebarPreview!: InstanceType<typeof SidebarPreview>;
  sidebarPreviewInner: MainMenuUiObject | undefined;
  menuVideo!: MainMenuVideo;
  version!: MainMenuVersionView;
  private readonly _onSidebarToggle: EventDispatcher<boolean, r>;

  constructor(e: ScreenRect, t: ReadonlyMap<string, ShpFile>, i: MainMenuJsxRenderer, r: string | Blob | undefined) {
    (super(new THREE.Object3D(), new s.HtmlContainer()),
      (this.viewport = e),
      (this.images = t),
      (this.jsxRenderer = i),
      (this.videoSrc = r),
      (this.rootObjects = []),
      (this.sidebarObjects = []),
      (this.sidebarSlots = []),
      (this.sidebarMpSlotEnabled = !1),
      (this.sidebarButtons = []),
      (this.sidebarButtonConfigs = []),
      (this.sidebarCollapsed = !0),
      (this._onSidebarToggle = new l.EventDispatcher()),
      this.create3DObject());
  }
  get onSidebarToggle() {
    return this._onSidebarToggle;
  }
  setViewport(e: ScreenRect): void {
    ((this.viewport = e), this.setPosition(this.viewport.x, this.viewport.y));
    var t = this.getImage('lwscrnl.shp');
    this.statusBar.setPosition(0, this.viewport.height - t.height);
    var i = this.getImage('sdtp.shp'),
      sidebarViewport = this.computeSidebarViewport(i);
    (this.sidebarContainer.setPosition(sidebarViewport.x, sidebarViewport.y),
      this.sidebarContainer.remove(...this.sidebarObjects),
      this.sidebarObjects.forEach((e: MainMenuUiObject) => e.destroy()),
      this.createSidebarButtons(this.computeSidebarButtonsViewport(i)),
      this.updateButtons(this.sidebarButtonsRawConfigs ?? []),
      this.sidebarCollapsed || this.showButtons());
  }
  setContentComponent(e: MainMenuUiObject | undefined): void {
    let t = this.mainContainer;
    (this.contentComponent &&
      (t.remove(this.contentComponent), this.contentComponent.destroy(), (this.contentComponent = void 0)),
      e && (t.add(e), (this.contentComponent = e)));
  }
  setSlots(r: number, s: boolean, a = !1): void {
    let n = this.sidebarSlots.length;
    if (!n) throw new Error('Cannot call setButtons prior to render');
    (this.sidebarMpSlotContainer.setVisible(a),
      this.sidebarSlots[0].setVisible(!a),
      this.sidebarSlots.forEach((e, t) => {
        let i = e.getAnimationRunner();
        t < r + (a ? 1 : 0)
          ? (i.buttonState = c.MenuButtonState.Unlit)
          : t === n - 1
            ? (i.buttonState = s ? c.MenuButtonState.Unlit : c.MenuButtonState.Hidden)
            : (i.buttonState = c.MenuButtonState.Hidden);
      }));
  }
  setButtons(e: MainMenuButton[], t = !1): void {
    ((this.sidebarButtonsRawConfigs = e), (this.sidebarMpSlotEnabled = t), this.updateButtons(e));
  }
  updateButtons(e: MainMenuButton[]): void {
    let r = this.sidebarMpSlotEnabled;
    var t = !!e.find((e: MainMenuButton) => !!e.isBottom);
    (this.setSlots(e.length - (t ? 1 : 0), t, r),
      this.updateSidebarMpContent(),
      this.sidebarButtons.forEach((e: HtmlReactElement<MenuButtonProps>) => e.applyOptions((e) => (e.buttonConfig = void 0))),
      e.forEach((t: MainMenuButton, e: number) => {
        var i = t.isBottom ? this.sidebarButtons.length - 1 : r ? e + 1 : e;
        ((this.sidebarButtonConfigs[i] = t),
          this.sidebarButtons[i]?.applyOptions(
            (e) =>
              (e.buttonConfig = {
                label: t.label,
                tooltip: t.tooltip,
                disabled: !!t.disabled,
              }),
          ));
      }),
      (this.sidebarNeedsRefresh = !0));
  }
  isSidebarCollapsed(): boolean {
    return this.sidebarCollapsed;
  }
  showButtons(): void {
    ((this.sidebarCollapsed = !1),
      (this.sidebarNeedsRefresh = !0),
      this.sidebarMpSlot.getAnimationRunner().slideIn(),
      this.sidebarSlots.forEach((e) => {
        let t = e.getAnimationRunner();
        t.slideIn();
      }));
  }
  hideButtons(): void {
    ((this.sidebarCollapsed = !0),
      this.updateSidebarButtons(),
      (this.sidebarNeedsRefresh = !0),
      this.sidebarMpSlot.getAnimationRunner().slideOut(),
      this.sidebarSlots.forEach((e) => {
        let t = e.getAnimationRunner();
        t.slideOut();
      }));
  }
  setSidebarTitle(e: string): void {
    this.sidebarPreview.setTitle(e);
  }
  toggleSidebarPreview(e: boolean): void {
    this.sidebarPreview.toggleSidebarPreview(e);
  }
  setSidebarPreview(e: MainMenuUiObject | undefined): void {
    (this.sidebarPreviewInner && this.sidebarPreviewInner.destroy(),
      this.sidebarPreview.setPreview(e),
      (this.sidebarPreviewInner = e));
  }
  getSidebarPreviewSize(): { height: number; width: number } {
    return this.sidebarPreview.getPreviewSize();
  }
  toggleVideo(e: boolean): void {
    if (!this.videoSrc) return;
    if (!this.menuVideo) throw new Error('Cannot call toggleVideo prior to render');
    this.menuVideo.getUiObject().setVisible(e);
  }
  showVersion(t: string): void {
    (this.version.getUiObject().setVisible(!0), (this.version.getElement()! as HtmlReactElement<VersionStringProps>).applyOptions((e) => (e.value = t)));
  }
  hideVersion(): void {
    this.version.getUiObject().setVisible(!1);
  }
  setSidebarMpContent(e: MainMenuSidebarMpContent | undefined): void {
    ((this.sidebarMpSlotContent = e), this.updateSidebarMpContent());
  }
  updateSidebarMpContent(): void {
    this.sidebarMpSlotContentEl.applyOptions((e) => {
      this.sidebarMpSlotContent &&
        ((e.text = this.sidebarMpSlotContent.text),
        (e.icon = this.sidebarMpSlotContent.icon),
        (e.tooltip = this.sidebarMpSlotContent.tooltip));
    });
  }
  getImage(e: string): ShpFile {
    var t = this.images.get(e);
    if (!t) throw new Error(`Missing image "${e}"`);
    return t;
  }
  create3DObject(): void {
    var e, t, i, r, s;
    (super.create3DObject(),
      this.rootObjects.length ||
        (this.setPosition(this.viewport.x, this.viewport.y),
        (e = this.getImage('mnscrnl.shp')),
        (t = this.getImage('lwscrnl.shp')),
        (i = this.getImage('sdtp.shp')),
        (r = this.getImage('sdwrnanm.shp')),
        (s = this.computeSidebarViewport(i)),
        (this.rootObjects = this.jsxRenderer.render(
          n.jsx(
            'fragment',
            null,
            n.jsx(
              'container',
              {
                width: e.width,
                height: e.height,
                ref: (e: unknown) => (this.mainContainer = e as MainMenuUiObject),
              },
              n.jsx('sprite', {
                image: e,
                palette: 'shell.pal',
              }),
              this.videoSrc && n.jsx(h.HtmlView, {
                component: a.MenuVideo,
                props: {
                  src: this.videoSrc,
                },
                hidden: !0,
                ref: (e: unknown) => (this.menuVideo = e as MainMenuVideo),
              }),
            ),
            n.jsx(
              'container',
              {
                x: 0,
                y: this.viewport.height - t.height,
                ref: (e: unknown) => (this.statusBar = e as MainMenuUiObject),
              },
              n.jsx('sprite', {
                image: t,
                palette: 'shell.pal',
              }),
              n.jsx(h.HtmlView, {
                component: p.MenuTooltip,
                props: {
                  monitorContainer: this.getHtmlContainer(),
                },
                width: t.width,
                height: t.height,
              }),
            ),
            n.jsx(
              'container',
              {
                x: s.x,
                y: s.y,
                ref: (e: unknown) => (this.sidebarContainer = e as MainMenuUiObject),
              },
              n.jsx(g.SidebarPreview, {
                sdtpImg: i,
                sdtpAnimImg: r,
                closed: !0,
                ref: (e: unknown) => (this.sidebarPreview = e as InstanceType<typeof SidebarPreview>),
              }),
              n.jsx(h.HtmlView, {
                component: m.VersionString,
                props: {
                  value: '',
                },
                width: s.width,
                y: s.height - 20,
                ref: (e: unknown) => (this.version = e as MainMenuVersionView),
                hidden: !0,
              }),
            ),
          ),
        )),
        this.add(...this.rootObjects),
        this.createSidebarButtons(this.computeSidebarButtonsViewport(i))));
  }
  createSidebarButtons(r: ScreenRect): void {
    let s = this.getImage('sdbtnbkgd.shp'),
      a = this.getImage('sdbtnanm.shp');
    var e = Math.floor(r.height / s.height);
    let t = this.getImage('sdbtm.shp');
    var bottomHeight = r.height - s.height * e,
      bottomImage = t.clip(t.width, bottomHeight);
    ((this.sidebarSlots = []),
      (this.sidebarButtons = []),
      (this.sidebarObjects = this.jsxRenderer.render(
        n.jsx(
          'fragment',
          null,
          new Array(e).fill(0).map((e, t) => {
            let i = new c.MenuSlotAnimationRunner(t);
            return n.jsx(
              'fragment',
              null,
              n.jsx(
                'container',
                {
                  x: r.x,
                  y: r.y + s.height * t,
                },
                n.jsx('sprite', {
                  image: s,
                  palette: 'shell2.pal',
                }),
                t
                  ? []
                  : n.jsx(
                      'container',
                      {
                        zIndex: 1,
                        hidden: !0,
                        ref: (e: unknown) => (this.sidebarMpSlotContainer = e as MainMenuUiObject),
                        x: 12,
                        y: -s.height,
                      },
                      n.jsx('sprite', {
                        image: 'sdmpbtn.shp',
                        palette: 'shell.pal',
                        ref: (e: unknown) => (this.sidebarMpSlot = e as MainMenuSprite),
                        animationRunner: new u.MenuMpSlotAnimRunner(),
                      }),
                      n.jsx(h.HtmlView, {
                        component: d.MenuMpSlotText,
                        props: {
                          text: '',
                        },
                        width: 146,
                        height: 2 * s.height,
                        innerRef: (e: unknown) => (this.sidebarMpSlotContentEl = e as HtmlReactElement<MenuMpSlotTextProps>),
                      }),
                    ),
                n.jsx('sprite', {
                  image: a,
                  palette: 'sdbtnanm.pal',
                  ref: (e: unknown) => this.sidebarSlots.push(e as MainMenuSprite),
                  x: 12,
                  animationRunner: i,
                }),
                n.jsx(h.HtmlView, {
                  x: 12,
                  hidden: !0,
                  innerRef: (e: unknown) => this.sidebarButtons.push(e as HtmlReactElement<MenuButtonProps>),
                  component: o.MenuButton,
                  props: {
                    box: {
                      x: 0,
                      y: 0,
                      width: 146,
                      height: a.height,
                    },
                    onMouseDown: () => {
                      i.buttonState = c.MenuButtonState.Active;
                      let e = () => {
                        ((i.buttonState = c.MenuButtonState.Normal), document.removeEventListener('mouseup', e));
                      };
                      document.addEventListener('mouseup', e);
                    },
                    onClick: () => {
                      this.onSidebarButtonClick(t);
                    },
                  },
                }),
              ),
            );
          }),
          n.jsx('sprite', {
            image: bottomImage,
            palette: 'shell.pal',
            x: r.x,
            y: r.y + s.height * e,
          }),
        ),
      )),
      this.sidebarContainer.add(...this.sidebarObjects));
  }
  computeSidebarViewport(e: ShpFile): ScreenRect {
    return {
      x: this.viewport.width - e.width,
      y: 0,
      width: e.width,
      height: this.viewport.height,
    };
  }
  computeSidebarButtonsViewport(e: ShpFile): ScreenRect {
    return {
      x: 0,
      y: e.height,
      width: e.width,
      height: this.viewport.height - e.height,
    };
  }
  update(e: number): void {
    if ((super.update(e), this.sidebarNeedsRefresh)) {
      let e = this.sidebarSlots[this.sidebarSlots.length - 1],
        t = e.getAnimationRunner();
      t.isStopped() && (this.updateSidebarButtons(), this._onSidebarToggle.dispatch(this, !this.sidebarCollapsed));
    }
  }
  updateSidebarButtons(): void {
    (this.sidebarCollapsed
      ? (this.sidebarButtons.forEach((e) => e.hide()),
        this.sidebarMpSlotContentEl.hide(),
        this.sidebarSlots.forEach((e) => {
          let t = e.getAnimationRunner();
          t.buttonState !== c.MenuButtonState.Hidden && (t.buttonState = c.MenuButtonState.Unlit);
        }))
      : (this.sidebarButtons.forEach((e) => e.show()),
        this.sidebarMpSlotContentEl.show(),
        this.sidebarSlots.forEach((e, t) => {
          let i = e.getAnimationRunner();
          i.buttonState !== c.MenuButtonState.Hidden &&
            i.buttonState !== c.MenuButtonState.Active &&
            (i.buttonState = this.sidebarButtonConfigs[t]?.flashing
              ? c.MenuButtonState.Flashing
              : c.MenuButtonState.Normal);
        })),
      (this.sidebarNeedsRefresh = !1));
  }
  onSidebarButtonClick(e: number): void {
    const t = this.sidebarButtonConfigs[e];
    if (!t || t.disabled) return;
    t.onClick();
  }
  destroy() {
    ((this.sidebarButtons.length = 0),
      this.remove(...this.rootObjects),
      this.rootObjects.forEach((e) => e.destroy()),
      (this.rootObjects.length = 0),
      super.destroy());
  }
}
__export_MainMenu = r;
export { __export_MainMenu as MainMenu };
