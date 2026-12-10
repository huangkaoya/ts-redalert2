import { jsx } from "../../../jsx/jsx";
import { UiComponent } from "../../../jsx/UiComponent";
import { UiObject } from "../../../UiObject";
import { HtmlContainer } from "../../../HtmlContainer";
import { MenuSdTopAnimRunner } from "./MenuSdTopAnimRunner";
import { IniSection } from "../../../../data/IniSection";
import type { ShpFile } from "../../../../data/ShpFile";
import { AnimProps } from "../../../../engine/AnimProps";
import { Animation } from "../../../../engine/Animation";
import { SimpleRunner } from "../../../../engine/animation/SimpleRunner";
import { HtmlViewComponent } from "../../../jsx/HtmlView";
import { SidebarTitle, type SidebarTitleProps } from "./SidebarTitle";
import { Engine } from "../../../../engine/Engine";
import { BoxedVar } from "../../../../util/BoxedVar";
import type { HtmlReactElement } from "../../../HtmlReactElement";

export interface SidebarPreviewProps {
  closed: boolean;
  preview?: UiObject;
  sdtpAnimImg: ShpFile;
  sdtpImg: ShpFile;
  title?: string;
}

interface SidebarPreviewAnimationRunner {
  isStopped(): boolean;
  slideIn(): void;
  slideOut(): void;
}

interface SidebarPreviewSprite extends UiObject {
  getAnimationRunner(): SidebarPreviewAnimationRunner;
  setFrame(frame: number): void;
}


let __export_SidebarPreview: typeof a;
class a extends UiComponent<SidebarPreviewProps, UiObject> {
  sidebarPreviewNeedsRefresh = false;
  closed: boolean;
  preview: UiObject | undefined;
  title: string | undefined;
  sidebarTop!: SidebarPreviewSprite;
  sidebarTopPreviewAnim!: SidebarPreviewSprite;
  sidebarTopClosedAnim!: UiObject;
  previewContainer!: UiObject;
  titleView!: HtmlReactElement<SidebarTitleProps>;

  constructor(props: SidebarPreviewProps) {
    super(props);
    ((this.closed = this.props.closed),
      (this.preview = this.props.preview),
      (this.title = this.props.title));
  }

  createUiObject(): UiObject {
    const object = new UiObject(new THREE.Object3D(), new HtmlContainer());
    return (object.onFrame.subscribe((time) => this.handleFrame(time)), object);
  }

  defineChildren(): unknown {
    const { sdtpImg, sdtpAnimImg } = this.props;
    const closed = this.closed;
    const preview = this.preview;
    const title = this.title || "";
    const art = new IniSection("");
    const animationProps = new AnimProps(art, sdtpAnimImg);
    animationProps.loopCount = -1;
    const animation = new Animation(
      animationProps,
      new BoxedVar(Engine.UI_ANIM_SPEED),
    );
    const animationRunner = new SimpleRunner();
    animationRunner.animation = animation;
    const previewSize = this.getPreviewSize();
    return jsx(
      "fragment",
      null,
      jsx("sprite", {
        image: sdtpImg,
        palette: "shell.pal",
        frame: closed ? 0 : 1,
        ref: (sprite: SidebarPreviewSprite) => (this.sidebarTop = sprite),
      }),
      jsx(HtmlViewComponent, {
        component: SidebarTitle,
        props: { title },
        innerRef: (view: HtmlReactElement<SidebarTitleProps>) =>
          (this.titleView = view),
        x: 25,
        y: 3,
        width: 118,
        height: this.closed ? 32 : 18,
      }),
      jsx("sprite", {
        image: "sdwrntmp.shp",
        palette: "shell.pal",
        hidden: true,
        ref: (sprite: SidebarPreviewSprite) =>
          (this.sidebarTopPreviewAnim = sprite),
        animationRunner: new MenuSdTopAnimRunner(),
      }),
      jsx("sprite", {
        image: sdtpAnimImg,
        palette: "shell2.pal",
        x: 38,
        y: 48,
        hidden: !closed,
        ref: (sprite: UiObject) => (this.sidebarTopClosedAnim = sprite),
        animationRunner,
      }),
      jsx("container", {
        hidden: !preview || closed,
        ref: (container: UiObject) => {
          ((this.previewContainer = container),
            preview && this.previewContainer.add(preview));
        },
        x: 12,
        y: 40,
        width: previewSize.width,
        height: previewSize.height,
      }),
    );
  }

  getPreviewSize(): { height: number; width: number } {
    return {
      width: 146,
      height: 112,
    };
  }

  toggleSidebarPreview(visible: boolean): void {
    if (this.closed !== !visible) {
      const animationRunner = this.sidebarTopPreviewAnim.getAnimationRunner();
      (visible ? animationRunner.slideIn() : animationRunner.slideOut(),
        (this.closed = !visible),
        (this.sidebarPreviewNeedsRefresh = true),
        this.sidebarTopPreviewAnim.setVisible(true),
        (visible
          ? this.sidebarTopClosedAnim
          : this.previewContainer
        ).setVisible(false),
        this.titleView.setVisible(false),
        this.updateTitleSize());
    }
  }

  setPreview(preview: UiObject | undefined): void {
    (this.preview && this.previewContainer.remove(this.preview),
      preview && this.previewContainer.add(preview),
      (this.preview = preview));
  }

  setTitle(title: string): void {
    ((this.title = title),
      this.titleView.applyOptions((options) => (options.title = title)),
      this.updateTitleSize());
  }

  updateTitleSize(): void {
    this.titleView.setSize(
      this.titleView.getSize().width,
      this.closed ? 32 : 18,
    );
  }

  handleFrame(_time: number): void {
    if (this.sidebarPreviewNeedsRefresh) {
      const animationRunner = this.sidebarTopPreviewAnim.getAnimationRunner();
      animationRunner.isStopped() &&
        ((this.closed
          ? this.sidebarTopClosedAnim
          : this.previewContainer
        ).setVisible(true),
        this.sidebarTopPreviewAnim.setVisible(false),
        this.sidebarTop.setFrame(this.closed ? 0 : 1),
        this.titleView.setVisible(true),
        (this.sidebarPreviewNeedsRefresh = false));
    }
  }
}
__export_SidebarPreview = a;
export { __export_SidebarPreview as SidebarPreview };
