let __export_LazyHtmlElement: typeof i;
class i {
  children: Set<i>;
  rendered: boolean;
  element: HTMLElement | undefined;

  constructor(e?: HTMLElement) {
    ((this.children = new Set()), (this.rendered = !1), e && this.setElement(e));
  }
  setElement(e: HTMLElement): void {
    this.element = e;
  }
  clearElement(): void {
    this.element = undefined;
  }
  getElement(): HTMLElement | undefined {
    return this.element;
  }
  getChildren(): i[] {
    return [...this.children];
  }
  isRendered(): boolean {
    return this.rendered;
  }
  add(...e: i[]): void {
    for (const t of e) this.children.has(t) || (this.children.add(t), this.rendered && this.renderChild(t));
  }
  remove(...e: i[]): void {
    for (const t of e) this.children.has(t) && (this.children.delete(t), this.rendered && this.unrenderChild(t));
  }
  removeAll(): void {
    this.remove(...this.children);
  }
  render(): void {
    if (!this.element) throw new Error('An HTML element must be passed in the constructor or using the setter.');
    (this.children.forEach((e) => this.renderChild(e)), (this.rendered = !0));
  }
  renderChild(e: i): void {
    e.render();
    var t = e.getElement();
    t && this.getElement()!.appendChild(t);
  }
  unrenderChild(e: i): void {
    var t = e.getElement();
    t && (e.unrender(), t.parentElement === this.getElement() && this.getElement()!.removeChild(t));
  }
  unrender(): void {
    this.isRendered() && (this.children.forEach((e) => this.unrenderChild(e)), (this.rendered = !1));
  }
}
__export_LazyHtmlElement = i;
export type LazyHtmlElement = i;
export { __export_LazyHtmlElement as LazyHtmlElement };
