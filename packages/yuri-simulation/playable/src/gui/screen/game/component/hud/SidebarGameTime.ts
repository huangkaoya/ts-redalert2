import { HtmlContainer } from '../../../../HtmlContainer';
import { UiObject } from '../../../../UiObject';
import { UiText } from '../../../../component/UiText';
import { UiComponent } from '../../../../jsx/UiComponent';
import { jsx } from '../../../../jsx/jsx';
import type { JsxRenderable } from '../../../../jsx/JsxTypes';
import { formatTimeDuration } from '../../../../../util/format';
import type { HudSidebarText } from './HudTextTypes';

interface SidebarGameTimeProps {
  textColor: string;
  width: number;
  height: number;
  zIndex?: number;
  sidebarModel: {
    currentGameTime: number;
    replayTime: number | undefined;
    topTextLeftAlign: boolean;
  };
}

let __export_SidebarGameTime: typeof l;
class l extends UiComponent<SidebarGameTimeProps, UiObject> {
  text!: HudSidebarText;
  lastUpdate: number | undefined;
  lastGameTime: number | undefined;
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
      sidebarModel: { currentGameTime: t, replayTime: i, topTextLeftAlign: r },
    } = this.props;
    (!this.lastUpdate || 50 <= e - this.lastUpdate) &&
      ((this.lastUpdate = e),
      this.lastGameTime !== t &&
        (this.text.setValue(formatTimeDuration(t) + (i ? ' / ' + formatTimeDuration(i) : '')),
        (this.lastGameTime = t)),
      r !== this.lastLeftAligned &&
        (r
          ? (this.text.setTextAlign('left'), this.text.getUiObject().setPosition(15, 0))
          : (this.text.setTextAlign('center'), this.text.getUiObject().setPosition(0, 0)),
        (this.lastLeftAligned = r)));
  }
}
__export_SidebarGameTime = l;
export { __export_SidebarGameTime as SidebarGameTime };
