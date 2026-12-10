import type React from 'react';
import { HtmlContainer } from '../HtmlContainer';
import { HtmlReactElement } from '../HtmlReactElement';
import { UiObject } from '../UiObject';
import { UiComponent } from './UiComponent';
import type { JsxComponent, JsxComponentConstructor, JsxUiObject } from './JsxTypes';

export interface HtmlViewUiObject extends JsxUiObject {
  getHtmlContainer(): HtmlContainer | undefined;
  setPosition(x: number, y: number): void;
  setVisible(visible: boolean): void;
}

export interface HtmlViewProps<Props extends object = object> {
  component: React.ComponentType<Props>;
  props: Props;
  width?: number | string;
  height?: number | string;
  x?: number;
  y?: number;
  hidden?: boolean;
  innerRef?: (element: HtmlReactElement<Props>) => void;
}

let __export_HtmlView: typeof a;
class a<Props extends object = object>
  extends UiComponent<HtmlViewProps<Props>, HtmlViewUiObject>
  implements JsxComponent
{
  createUiObject(e: HtmlViewProps<Props>): HtmlViewUiObject {
    let t = HtmlReactElement.factory<Props>(e.component, e.props);
    t.setSize(e.width || 0, e.height || 0);
    let i = new UiObject(new THREE.Object3D(), t) as HtmlViewUiObject;
    return (i.setPosition(e.x || 0, e.y || 0), e.hidden && i.setVisible(!1), this.props.innerRef?.(t), i);
  }
  getElement(): HtmlContainer | undefined {
    return this.getUiObject().getHtmlContainer();
  }
}
__export_HtmlView = a;

/** Unique HtmlView → JSX ctor bridge (single boundary for all HtmlView call sites). */
export const HtmlViewComponent: JsxComponentConstructor = a as never as JsxComponentConstructor;

export { __export_HtmlView as HtmlView };
