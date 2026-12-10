import * as React from 'react';
import { ErrorDetails } from './component/ErrorDetails';

interface RepairRequest {
  readonly fileName: string;
  readonly sectionNames: readonly string[];
  readonly reason: string;
}

interface RepairProgress {
  readonly fileName: string;
  readonly stage: 'generate' | 'persist' | 'complete' | 'failed';
  readonly cancel?: () => void;
}

interface RepairMessageBox {
  readonly component: unknown;
  show(message: React.ReactNode, buttons: Array<{ label: string; onClick: () => void }>,
    onClose?: () => void, options?: { className?: string; onDispose?: (reason: 'action' | 'dismissed') => void }): void;
  destroy(): void;
}

export type GeometryRepairFailureFeedback = 'acknowledged' | 'dismissed' | 'session-ended' | 'unavailable';

const legacyQualityKey = '_r_toy_geometry_legacy_quality_v2';

/** Retain the adoption setting across restarts; never re-label old bytes as V2. */
export function resolveLegacyGeometryModelQuality(
  prefs: { getItem(key: string): string | undefined; setItem(key: string, value: string): boolean },
  initialQuality: number,
): number | null {
  const previous = prefs.getItem(legacyQualityKey);
  if (previous === '0' || previous === '1') return Number(previous);
  if (previous !== undefined || (initialQuality !== 0 && initialQuality !== 1)) return null;
  const value = String(initialQuality);
  if (!prefs.setItem(legacyQualityKey, value)) return null;
  // LocalPrefs reports a missing storage object without throwing; require readback.
  return prefs.getItem(legacyQualityKey) === value ? initialQuality : null;
}

/** An explicit repair action; never turns a failed read into automatic generation. */
export class GeometryCacheRepairUi {
  private ownedComponent: unknown;
  private awaitingConfirmation = false;

  constructor(private readonly box: RepairMessageBox) {}

  confirm(request: RepairRequest, signal?: AbortSignal, report?: string): Promise<boolean> {
    if (signal?.aborted) return Promise.resolve(false);
    if (this.awaitingConfirmation) throw new Error('A geometry cache repair confirmation is already active');
    this.awaitingConfirmation = true;
    const explanation = request.reason === 'requires-quality-rebuild'
      ? '当前模型精度需要重新生成这项几何缓存。'
      : request.reason === 'committed-integrity'
        ? '检测到该模型已保存的几何缓存不完整或未通过校验。'
        : '检测到空的或格式无效的几何缓存。';
    const message = `${request.fileName}\n${explanation}\n将只重新生成此模型的完整几何缓存；原始游戏资源和旧缓存保留。`;
    return new Promise<boolean>((resolve, reject) => {
      let finished = false;
      let component: unknown;
      const finish = (approved: boolean): void => {
        if (finished) return;
        finished = true;
        this.awaitingConfirmation = false;
        signal?.removeEventListener('abort', abort);
        try { this.destroyComponent(component); }
        catch (error) { reject(error); return; }
        resolve(approved);
      };
      const abort = (): void => finish(false);
      try {
        const buttons = [
          { label: request.reason === 'committed-integrity' ? '修复此模型缓存' : '修复这项几何缓存', onClick: () => finish(true) },
          { label: '返回', onClick: () => finish(false) },
        ];
        const onDispose = (): void => finish(false);
        if (report === undefined) this.box.show(message, buttons, undefined, { onDispose });
        else this.box.show(
          React.createElement(ErrorDetails, { message, report }), buttons, undefined,
          { className: 'error-copy-dialog', onDispose },
        );
        component = this.ownedComponent = this.box.component;
        signal?.addEventListener('abort', abort, { once: true });
        if (signal?.aborted) abort();
      } catch (error) {
        finished = true;
        this.awaitingConfirmation = false;
        signal?.removeEventListener('abort', abort);
        try { this.destroyComponent(component); } catch { /* Keep the original show failure. */ }
        reject(error);
      }
    });
  }

  progress(event: RepairProgress): void {
    if (event.stage === 'complete' || event.stage === 'failed') {
      this.destroyOwned();
      return;
    }
    // Do not dismiss an unrelated error/dialog which replaced our own progress.
    if (this.box.component !== undefined && this.box.component !== this.ownedComponent) return;
    this.box.show(
      `${event.fileName}\n${event.stage === 'generate' ? '正在重新生成几何缓存…' : '正在写入并校验几何缓存…'}`,
      event.cancel ? [{ label: '取消', onClick: event.cancel }] : [],
    );
    this.ownedComponent = this.box.component;
  }

  /** An accepted action's real failure remains copyable; this never starts a repair. */
  showFailure(fileName: string, report: string, sessionSignal?: AbortSignal): Promise<GeometryRepairFailureFeedback> {
    if (sessionSignal?.aborted) return Promise.resolve('session-ended');
    if (this.box.component !== undefined && this.box.component !== this.ownedComponent)
      return Promise.resolve('unavailable');
    return new Promise<GeometryRepairFailureFeedback>(resolve => {
      let finished = false;
      let component: unknown;
      const finish = (reason: GeometryRepairFailureFeedback): void => {
        if (finished) return;
        finished = true;
        sessionSignal?.removeEventListener('abort', abort);
        try { this.destroyComponent(component); }
        catch { reason = 'unavailable'; }
        resolve(reason);
      };
      const abort = (): void => finish('session-ended');
      try {
        const message = `${fileName}\n本次模型缓存修复未完成。请复制错误信息以便定位。\n返回仅关闭此详情，不会重试或忽略模型错误。`;
        this.box.show(React.createElement(ErrorDetails, { message, report }),
          [{ label: '返回', onClick: () => finish('acknowledged') }], undefined,
          { className: 'error-copy-dialog', onDispose: reason => finish(reason === 'action' ? 'acknowledged' : 'dismissed') });
        component = this.ownedComponent = this.box.component;
        sessionSignal?.addEventListener('abort', abort, { once: true });
        if (sessionSignal?.aborted) abort();
      } catch { finish('unavailable'); }
    });
  }

  private destroyOwned(): void {
    this.destroyComponent(this.ownedComponent);
  }

  private destroyComponent(component: unknown): void {
    if (this.ownedComponent === component) this.ownedComponent = undefined;
    if (component !== undefined && this.box.component === component) this.box.destroy();
  }
}
