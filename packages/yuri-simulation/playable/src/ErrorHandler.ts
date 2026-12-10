import * as React from 'react';
import { ErrorDetails } from './gui/component/ErrorDetails';
import { formatErrorReport } from './util/ErrorReport';
import { getGeometryCacheRepairFailureMessage } from './gui/GeometryCacheRepairFailureMessage';

export interface ErrorMessageBoxApi {
  readonly component?: unknown;
  show(message: React.ReactNode, buttonLabel?: string, onClose?: () => void, options?: { className?: string }): void;
}
export type ErrorStringTable = StringLookup;

let __export_ErrorHandler: typeof i;
class i {
  messageBoxApi: ErrorMessageBoxApi;
  strings: ErrorStringTable;
  isErrorState: boolean | undefined;
  diagnosticContext?: () => unknown;
  private ownedComponent?: unknown;

  constructor(messageBoxApi: ErrorMessageBoxApi, strings: ErrorStringTable, diagnosticContext?: () => unknown,
    private readonly reportRuntimeException?: (error: unknown, options: unknown) => void) {
    ((this.messageBoxApi = messageBoxApi), (this.strings = strings));
    this.diagnosticContext = diagnosticContext;
  }
  handle(error: unknown, message: string, onClose?: () => void, buttonLabel?: string): void {
    try {
      const details = error as { message?: unknown; name?: unknown; stack?: unknown } | undefined;
      (globalThis as typeof globalThis & { __ra2webLastHandledError?: Record<string, unknown> })
        .__ra2webLastHandledError = { message: details?.message ?? String(error), name: details?.name, stack: details?.stack };
    } catch { /* Optional console diagnostics cannot prevent the error dialog. */ }
    // A shared repair/progress dialog can replace our old error without invoking
    // its close callback. Only a still-visible owned error may suppress another.
    const previousErrorVisible = !('component' in this.messageBoxApi) ||
      (this.ownedComponent !== undefined && this.messageBoxApi.component === this.ownedComponent);
    if (!this.isErrorState || !previousErrorVisible) {
      let context: unknown;
      try { context = this.diagnosticContext?.(); } catch { /* Error UI remains available. */ }
      try { this.reportRuntimeException?.(error, context); } catch { /* Error UI remains available. */ }
      const displayedMessage = getGeometryCacheRepairFailureMessage(error) ?? message;
      const content = React.createElement(ErrorDetails, { message: displayedMessage, report: formatErrorReport(error, displayedMessage, context) });
      if (onClose) {
        this.messageBoxApi.show(content, buttonLabel ?? this.strings.get('GUI:Ok'), () => {
            ((this.isErrorState = !1), (this.ownedComponent = undefined), onClose());
          }, { className: 'error-copy-dialog' });
      } else this.messageBoxApi.show(content, undefined, undefined, { className: 'error-copy-dialog' });
      this.ownedComponent = this.messageBoxApi.component;
    }
    console.error('Handled error:', error);
    this.isErrorState = true;
  }
}
__export_ErrorHandler = i;
export { __export_ErrorHandler as ErrorHandler };
