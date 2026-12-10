import * as React from 'react';
import { ErrorDetails } from './ErrorDetails';
import { formatErrorReport } from '../../util/ErrorReport';
import { CompositeDisposable } from '../../util/disposable/CompositeDisposable';
import type { GuiJsxRenderer, GuiScene, GuiSceneObject } from '../GuiSceneTypes';
import { jsx } from '../jsx/jsx';
import { HtmlViewComponent } from '../jsx/HtmlView';
import { Dialog } from './Dialog';
import type { DialogButton, DialogProps } from './DialogTypes';
import type { MessageBoxPromptApi } from './MessageBoxTypes';
import { PromptDialog } from './PromptDialog';
import type { PromptDialogProps } from './PromptDialog';

interface MessageBoxComponentOptions {
  viewport: ScreenRect;
  promptText?: string;
  children?: React.ReactNode;
}

interface MessageBoxComponent {
  applyOptions(mutator: (options: MessageBoxComponentOptions) => void): void;
}

export interface MessageBoxShowOptions {
  className?: string;
  /** Owned lifetime notification only; normal close/button callbacks are unchanged. */
  onDispose?: (reason: 'action' | 'dismissed') => void;
}


let __export_MessageBoxApi: typeof s;
class s implements MessageBoxPromptApi {
  viewport: ScreenRect;
  uiScene: GuiScene;
  jsxRenderer: GuiJsxRenderer;
  disposables: CompositeDisposable;
  component: MessageBoxComponent | undefined;
  private disposalObserver?: () => void;

  constructor(e: ScreenRect, t: GuiScene, i: GuiJsxRenderer) {
    ((this.viewport = e), (this.uiScene = t), (this.jsxRenderer = i), (this.disposables = new CompositeDisposable()));
  }
  show(e: React.ReactNode, t: string | DialogButton[] | undefined, i?: (() => void) | MessageBoxShowOptions, options?: MessageBoxShowOptions): void {
    this.destroy();
    var r = options ?? ('function' != typeof i ? i : void 0);
    let actionClosed = false, notified = false;
    let s = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        innerRef: (e: MessageBoxComponent) => (this.component = e),
        component: Dialog,
        props: {
          children: 'string' != typeof e ? e : this.splitNewLines(e),
          className: r?.className,
          viewport: this.viewport,
          zIndex: 101,
          buttons:
            'string' == typeof t
              ? [
                  {
                    label: t,
                    onClick: () => {
                      actionClosed = true;
                      (this.destroy(), 'function' == typeof i && i());
                    },
                  },
                ]
              : (t ?? []).map((e) => ({
                  label: e.label,
                  disabled: e.disabled,
                  onClick: () => {
                    actionClosed = true;
                    (this.destroy(), e.onClick?.());
                  },
                })),
        } satisfies DialogProps,
      }),
    )[0]!;
    (this.uiScene.add(s),
      this.disposables.add(
        s,
        () => this.uiScene.remove(s),
        () => (this.component = void 0),
      ));
    this.disposalObserver = () => {
      if (notified) return;
      notified = true;
      // Never reenter CompositeDisposable or disturb a replacement dialog.
      const reason = actionClosed ? 'action' : 'dismissed';
      if (r?.onDispose) void Promise.resolve().then(() => {
        try { r.onDispose?.(reason); }
        catch { /* Optional lifetime observation cannot affect dismissal. */ }
      });
    };
  }
  splitNewLines(e: string): React.ReactElement[] {
    return e.split(/\n/g).map((e, t) =>
      t
        ? React.createElement(
            React.Fragment,
            {
              key: t,
            },
            React.createElement('br', null),
            React.createElement('span', null, e),
          )
        : React.createElement(
            'span',
            {
              key: t,
            },
            e,
          ),
    );
  }
  async confirm(t: React.ReactNode, i: string, r: string): Promise<boolean> {
    return await new Promise((e) => {
      this.show(t, [
        {
          label: i,
          onClick: () => e(!0),
        },
        {
          label: r,
          onClick: () => e(!1),
        },
      ]);
    });
  }
  async alert(t: string, i: string, error?: unknown): Promise<void> {
    const content = React.createElement(ErrorDetails, { message: t, report: formatErrorReport(error, t) });
    await new Promise<void>((e) => this.show(content, i, e, { className: 'error-copy-dialog' }));
  }
  async prompt(
    e: string,
    r: string,
    s: string,
    a?: React.InputHTMLAttributes<HTMLInputElement>,
  ): Promise<string | undefined> {
    return (
      this.destroy(),
      await new Promise<string | undefined>((t) => {
        let promptView: GuiSceneObject;
        promptView = this.jsxRenderer.render(
          jsx(HtmlViewComponent, {
            innerRef: (e: MessageBoxComponent) => (this.component = e),
            component: PromptDialog,
            props: {
              promptText: e,
              submitLabel: r,
              cancelLabel: s,
              inputProps: a,
              onSubmit: (e: string) => {
                (t(e), promptView.destroy());
              },
              onDismiss: () => {
                (t(void 0), promptView.destroy());
              },
              viewport: this.uiScene.viewport,
            } satisfies PromptDialogProps,
          }),
        )[0]!;
        (this.uiScene.add(promptView),
          this.disposables.add(
            promptView,
            () => this.uiScene.remove(promptView),
            () => (this.component = void 0),
          ));
      })
    );
  }
  updateViewport(t: ScreenRect): void {
    ((this.viewport = t), this.component && this.component.applyOptions((e) => (e.viewport = t)));
  }
  updateText(t: React.ReactNode): void {
    this.component &&
      this.component.applyOptions((e) => {
        e.promptText ? (e.promptText = t as string) : (e.children = 'string' != typeof t ? t : this.splitNewLines(t));
      });
  }
  destroy(): void {
    const observer = this.disposalObserver;
    this.disposalObserver = undefined;
    try { this.disposables.dispose(); }
    finally {
      try { observer?.(); }
      catch { /* Even failed cleanup must settle an owned lifetime observer. */ }
    }
  }
}
__export_MessageBoxApi = s;
export { __export_MessageBoxApi as MessageBoxApi };
