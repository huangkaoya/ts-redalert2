import type { JsxUiObject } from '../../../../jsx/JsxTypes';

export interface HudSidebarText {
  setValue(value: string): void;
  setTextAlign(align: CanvasTextAlign): void;
  getUiObject(): { setPosition(x: number, y: number): void };
}

export interface HudUiComponentBase<Props> {
  props: Props;
  getUiObject(): JsxUiObject;
}
