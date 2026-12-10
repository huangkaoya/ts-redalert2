import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { HtmlContainer } from './HtmlContainer';

let __export_HtmlReactElement: typeof a;
class a<Props extends object = Record<string, unknown>> extends HtmlContainer {
  options: Props;
  Component: React.ComponentType<Props>;
  reactRoot: Root | undefined;

  static factory<Props extends object>(
    this: new (options: Props, component: React.ComponentType<Props>) => a<Props>,
    e: React.ComponentType<Props>,
    t: Props,
  ): a<Props> {
    return new this(t, e);
  }
  constructor(e: Props, t: React.ComponentType<Props>) {
    (super(), (this.options = e), (this.Component = t), (this.reactRoot = void 0));
  }
  render(): void {
    var e;
    (this.isRendered() || ((e = document.createElement('div')), this.setElement(e), this.renderReactElement()),
      super.render());
  }
  renderReactElement(): void {
    this.reactRoot ??= createRoot(this.getElement()!);
    this.reactRoot.render(React.createElement(this.Component, this.options));
  }
  applyOptions(e: (options: Props) => void): void {
    (e(this.options), this.refresh());
  }
  refresh(): void {
    this.isRendered() && this.renderReactElement();
  }
  unrender(): void {
    const element = this.getElement();
    if (element && this.isRendered()) {
      const nodes = [element, ...Array.from(element.querySelectorAll('*'))];
      this.reactRoot?.unmount();
      this.reactRoot = void 0;
      for (const node of nodes) {
        for (const key of Object.keys(node)) {
          if (key.startsWith('__react')) (node as unknown as Record<string, unknown>)[key] = void 0;
        }
      }
    }
    super.unrender();
    this.clearElement();
  }
}
__export_HtmlReactElement = a;
export type HtmlReactElement<Props extends object = Record<string, unknown>> = a<Props>;
export { __export_HtmlReactElement as HtmlReactElement };
