import { CompositeDisposable } from '../../util/disposable/CompositeDisposable';
import type { BoxedVar } from '../../util/BoxedVar';
import type { GuiJsxRenderer, GuiScene, GuiSceneObject } from '../GuiSceneTypes';
import { jsx } from '../jsx/jsx';
import { HtmlViewComponent } from '../jsx/HtmlView';
import { Toasts } from './Toasts';
import type { ToastsProps } from './Toasts';

interface ToastMessage {
  text: string;
  timestamp: number;
}

interface ToastsComponent {
  applyOptions(mutator: (options: ToastsProps) => void): void;
}


let __export_ToastApi: typeof n;
class n {
  viewport: BoxedVar<ScreenRect>;
  uiScene: GuiScene;
  jsxRenderer: GuiJsxRenderer;
  messages: ToastMessage[];
  disposables: CompositeDisposable;
  handleViewportChange: (viewport: ScreenRect) => void;
  innerComponent: ToastsComponent | undefined;
  updateTimeoutId: ReturnType<typeof setTimeout> | undefined;
  uiToasts: GuiSceneObject | undefined;

  constructor(e: BoxedVar<ScreenRect>, t: GuiScene, i: GuiJsxRenderer) {
    ((this.viewport = e),
      (this.uiScene = t),
      (this.jsxRenderer = i),
      (this.messages = []),
      (this.disposables = new CompositeDisposable()),
      (this.handleViewportChange = (t) => {
        this.innerComponent && this.innerComponent.applyOptions((e) => (e.viewport = t));
      }));
  }
  push(e: string): void {
    var t = Date.now();
    (this.messages.push({
      text: e,
      timestamp: t,
    }),
      this.updateTimeoutId && (clearTimeout(this.updateTimeoutId), (this.updateTimeoutId = void 0)),
      this.update());
  }
  update(): void {
    if (
      ((this.messages = this.messages.filter((e) => e.timestamp > Date.now() - 5e3)),
      (this.messages = this.messages.slice(-5)),
      this.messages.length)
    ) {
      let t = this.messages.map((e) => e.text);
      if (this.uiToasts) this.innerComponent?.applyOptions((e) => (e.messages = t));
      else {
        let e = this.jsxRenderer.render(
          jsx(HtmlViewComponent, {
            innerRef: (e: ToastsComponent) => (this.innerComponent = e),
            component: Toasts,
            props: {
              messages: t,
              viewport: this.viewport.value,
              zIndex: 101,
            } satisfies ToastsProps,
          }),
        )[0]!;
        ((this.uiToasts = e),
          this.uiScene.add(e),
          this.viewport.onChange.subscribe(this.handleViewportChange),
          this.disposables.add(
            e,
            () => this.uiScene.remove(e),
            () => this.viewport.onChange.unsubscribe(this.handleViewportChange),
            () => (this.innerComponent = void 0),
            () => (this.uiToasts = void 0),
          ));
      }
      this.updateTimeoutId = setTimeout(() => this.update(), 5e3);
    } else this.destroy();
  }
  destroy(): void {
    (this.updateTimeoutId && (clearTimeout(this.updateTimeoutId), (this.updateTimeoutId = void 0)),
      this.disposables.dispose());
  }
}
__export_ToastApi = n;
export { __export_ToastApi as ToastApi };
