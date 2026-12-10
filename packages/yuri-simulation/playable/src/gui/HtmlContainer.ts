import { LazyHtmlElement } from './LazyHtmlElement';

let __export_HtmlContainer: typeof r;
class r extends LazyHtmlElement {
  visible: boolean;
  left: number;
  top: number;
  width: number | string;
  height: number | string;
  relativeMode: boolean;
  translateMode: boolean;

  constructor() {
    (super(...arguments),
      (this.visible = !0),
      (this.left = 0),
      (this.top = 0),
      (this.width = 0),
      (this.height = 0),
      (this.relativeMode = !1),
      (this.translateMode = !1));
  }
  render(): void {
    var e;
    (this.isRendered() ||
      ((e = this.getElement()) || ((e = document.createElement('div')), this.setElement(e)),
      this.updateMode(),
      this.updatePosition(),
      this.updateVisibility(),
      this.updateSize()),
      super.render());
  }
  setRelativeMode(e: boolean): void {
    ((this.relativeMode = e), this.updateMode());
  }
  setTranslateMode(e: boolean): void {
    ((this.translateMode = e), this.updatePosition());
  }
  setPosition(e: number, t: number): void {
    ((this.left = e), (this.top = t), this.updatePosition());
  }
  setSize(e: number | string, t: number | string): void {
    ((this.width = e), (this.height = t), this.updateSize());
  }
  getSize(): { width: number | string; height: number | string } {
    return {
      width: this.width,
      height: this.height,
    };
  }
  setVisible(e: boolean): void {
    e !== this.visible && ((this.visible = e), this.updateVisibility());
  }
  updateMode(): void {
    let e = this.getElement();
    e &&
      (this.relativeMode
        ? (e.style.position = 'relative')
        : ((e.style.overflow = 'visible'), (e.style.position = 'absolute')));
  }
  updatePosition(): void {
    let e = this.getElement();
    e &&
      (this.translateMode
        ? ((e.style.top = e.style.left = '0'), (e.style.transform = `translate(${this.left}px, ${this.top}px)`))
        : ((e.style.left = this.left + 'px'), (e.style.top = this.top + 'px'), (e.style.transform = '')));
  }
  updateSize(): void {
    let e = this.getElement();
    e &&
      ((e.style.width = 'number' == typeof this.width ? this.width + 'px' : this.width),
      (e.style.height = 'number' == typeof this.height ? this.height + 'px' : this.height));
  }
  hide(): void {
    this.setVisible(!1);
  }
  show(): void {
    this.setVisible(!0);
  }
  updateVisibility(): void {
    let e = this.getElement();
    e && (e.style.display = this.visible ? 'block' : 'none');
  }
}
__export_HtmlContainer = r;
export type HtmlContainer = r;
export { __export_HtmlContainer as HtmlContainer };
