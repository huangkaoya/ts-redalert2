import * as React from 'react';
import { ErrorDetails } from './ErrorDetails';
import { formatErrorReport } from '../../util/ErrorReport';
import { ReactFormat } from '../ReactFormat';
import { HtmlReactElement } from '../HtmlReactElement';
import { CompositeDisposable } from '../../util/disposable/CompositeDisposable';
import { Dialog } from './Dialog';
import type { DialogProps } from './DialogTypes';
import type { BoxedVar } from '../../util/BoxedVar';

type BasicErrorElement = HtmlReactElement<DialogProps>;

let __export_BasicErrorBoxApi: typeof i;
class i {
  viewport: BoxedVar<ScreenRect>;
  strings: StringLookup;
  rootEl: HTMLElement;
  disposables: CompositeDisposable;
  component: BasicErrorElement | undefined;

  constructor(viewport: BoxedVar<ScreenRect>, strings: StringLookup, rootEl: HTMLElement) {
    ((this.viewport = viewport), (this.strings = strings), (this.rootEl = rootEl), (this.disposables = new CompositeDisposable()));
  }

  async showError(error: unknown, message: string, hideCloseButton = false, actions: DialogProps['buttons'] = []): Promise<void> {
    return this.show(message, hideCloseButton, actions, formatErrorReport(error, message));
  }

  async show(message: string, hideCloseButton = false, actions: DialogProps['buttons'] = [], report?: string): Promise<void> {
    const errorReport = report ?? formatErrorReport(undefined, message);
    return new Promise((resolve) => {
      const component = (this.component = HtmlReactElement.factory<DialogProps>(Dialog, {
        children: React.createElement(ErrorDetails, { message, report: errorReport,
          messageContent: ReactFormat.formatMultiline(message, line => ReactFormat.formatUrls(line)) }),
        className: 'basic-error-box error-copy-dialog',
        viewport: this.viewport.value,
        buttons: hideCloseButton
          ? actions
          : [
              ...actions,
              {
                label: this.strings.get('GUI:Ok'),
                onClick: () => {
                  (this.destroy(), resolve());
                },
              },
            ],
      }));
      const handleViewportChange = (viewport: ScreenRect): void => {
        (this.component!.setSize(viewport.width, viewport.height),
          this.component!.applyOptions((options) => (options.viewport = viewport)));
      };
      (this.viewport.onChange.subscribe(handleViewportChange),
        component.setSize(this.viewport.value.width, this.viewport.value.height),
        component.render(),
        this.rootEl.appendChild(component.getElement()!),
        this.disposables.add(
          () => this.viewport.onChange.unsubscribe(handleViewportChange),
          () => this.component!.getElement() && this.rootEl.removeChild(this.component!.getElement()!),
          () => this.component!.unrender(),
          () => (this.component = void 0),
        ));
    });
  }

  destroy(): void {
    this.disposables.dispose();
  }
}
__export_BasicErrorBoxApi = i;
export { __export_BasicErrorBoxApi as BasicErrorBoxApi };
