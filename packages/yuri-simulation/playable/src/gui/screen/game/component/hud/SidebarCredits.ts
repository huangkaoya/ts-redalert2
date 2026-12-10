import { HtmlContainer } from '../../../../HtmlContainer';
import { UiObject } from '../../../../UiObject';
import { UiText } from '../../../../component/UiText';
import { UiComponent } from '../../../../jsx/UiComponent';
import { jsx } from '../../../../jsx/jsx';
import type { JsxRenderable } from '../../../../jsx/JsxTypes';
import type { HudSidebarText } from './HudTextTypes';

interface SidebarCreditsProps {
  textColor: string;
  width: number;
  height: number;
  zIndex?: number;
  onTick(direction: 'up' | 'down'): void;
  sidebarModel: {
    credits: number;
    topTextLeftAlign: boolean;
  };
}

let __export_SidebarCredits: typeof o;
class o extends UiComponent<SidebarCreditsProps, UiObject> {
  text!: HudSidebarText;
  targetCredits: number | undefined;
  renderedCredits: number | undefined;
  tickSpeed: number | undefined;
  lastUpdate: number | undefined;
  lastLeftAligned: boolean | undefined;

  createUiObject(): UiObject {
    return new UiObject(new THREE.Object3D(), new HtmlContainer());
  }
  defineChildren(): JsxRenderable {
    var { textColor: e, width: t, height: i, zIndex: r } = this.props;
    return jsx(UiText, {
      ref: (e: HudSidebarText) => (this.text = e),
      value: '',
      textColor: e,
      width: t,
      height: i,
      zIndex: r,
    });
  }
  onFrame(e: number): void {
    var {
      sidebarModel: { credits: t, topTextLeftAlign: i },
    } = this.props;
    this.targetCredits !== t &&
      ((this.targetCredits = t),
      (s = Math.abs(t - (this.renderedCredits ?? 0))),
      (r = THREE.Math.lerp(300, 2e3, Math.min(1, s / 5e3))),
      (this.tickSpeed = s / r));
    var r,
      s = this.tickSpeed!;
    (!this.lastUpdate || 50 <= e - this.lastUpdate) &&
      ((r = this.lastUpdate ? e - this.lastUpdate : 0),
      (this.lastUpdate = e),
      this.renderedCredits !== t &&
        (void 0 === this.renderedCredits
          ? (this.renderedCredits = 0)
          : ((t = t - this.renderedCredits),
            (r = s * r),
            (this.renderedCredits += Math.abs(t) >= r ? Math.sign(t) * r : t),
            this.props.onTick(1 === Math.sign(t) ? 'up' : 'down')),
        this.text.setValue('' + Math.floor(this.renderedCredits))),
      i !== this.lastLeftAligned &&
        (i
          ? (this.text.setTextAlign('left'), this.text.getUiObject().setPosition(15, 0))
          : (this.text.setTextAlign('center'), this.text.getUiObject().setPosition(0, 0)),
        (this.lastLeftAligned = i)));
  }
}
__export_SidebarCredits = o;
export { __export_SidebarCredits as SidebarCredits };
