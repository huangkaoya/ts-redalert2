import { CommittedGeometryCacheRepairRequiredError } from '../engine/gfx/geometry/CommittedGeometryCacheRepairRequiredError';
import { LegacyGeometryCacheRepairRequiredError } from '../engine/gfx/geometry/LegacyGeometryCacheRepairRequiredError';
import { getGeometryCacheRepairDiagnostic } from '../diagnostics/GeometryCacheRepairDiagnostic';

/** Explain an existing typed failure; this offers no new repair or continuation path. */
export function getGeometryCacheRepairFailureMessage(error: unknown): string | undefined {
  try {
    if (!(error instanceof CommittedGeometryCacheRepairRequiredError) && !(error instanceof LegacyGeometryCacheRepairRequiredError))
      return;
    if (typeof error.request.fileName !== 'string') return;
    const fileName = error.request.fileName.replace(/[\r\n\0]/g, '').slice(0, 128);
    const state = getGeometryCacheRepairDiagnostic(error);
    const detail = state?.status === 'declined'
      ? '本次未批准修复。重新进入后，可在模型提示框选择修复。'
      : state?.status === 'unavailable'
        ? '当前无法启动模型修复，请复制错误信息以便排查。'
        : state?.status === 'complete'
          ? '本页记录的修复流程已完成，但本次加载仍报错，请复制错误信息以便排查。'
          : '尚未确认本次模型修复完成。请复制错误信息；重新进入后可在模型提示框选择修复。';
    return `模型缓存需要修复，本次加载已中止。\n模型：${fileName}\n${detail}`;
  } catch { return; }
}
