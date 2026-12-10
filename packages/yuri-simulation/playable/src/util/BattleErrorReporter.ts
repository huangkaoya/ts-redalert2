import { OperationCanceledError } from '@puzzl/core/lib/async/cancellation';
import { getResourceLoadCaptureContext, type Sentry } from './Sentry';
import { primaryErrorChain } from './StorageErrorDiagnostics';
import { resolveDiagnosticBuildVersion } from './diagnosticBuildVersion';
import { getUltraLowResourcesSearchOverride, type UltraLowResourceOptions } from './UltraLowResourceMode';

export interface BattleErrorContext {
  screen: 'game' | 'replay';
  stage: 'load' | 'entity' | 'animation' | 'tile' | 'runtime';
  generalOptions: UltraLowResourceOptions & {
    memoryCompression: { value: boolean };
    compactPathfinding: { value: boolean };
  };
  clientVersion?: string;
}

type Reporter = Pick<Sentry, 'captureException'>;
const reported = new WeakMap<Reporter, { errors: WeakSet<object>; primitives: Map<string, number> }>();

/** Reuse the same load/mode context when an existing capture also owns replay attachments. */
export function getBattleErrorCaptureContext(error: unknown, context: BattleErrorContext) {
  const memoryCompression = context.generalOptions.memoryCompression.value;
  const compactPathfinding = context.generalOptions.compactPathfinding.value;
  const ultraLowResources = getUltraLowResourcesSearchOverride() ?? context.generalOptions.graphics?.ultraLowResources?.value;
  const resourceMode = typeof ultraLowResources !== 'boolean' ? 'unknown'
    : ultraLowResources ? 'minimal' : memoryCompression ? 'streaming' : 'standard';
  const buildVersion = resolveDiagnosticBuildVersion(context.clientVersion);
  const resource = getResourceLoadCaptureContext(error);
  return {
    tags: {
      ...resource?.tags,
      handledBattleError: true,
      battleScreen: context.screen,
      battleStage: context.stage,
      memoryCompression,
      compactPathfinding,
      ...(typeof ultraLowResources === 'boolean' ? { ultraLowResources } : {}),
      resourceMode,
      buildVersion,
    },
    extra: {
      ...resource?.extra,
      battleError: { schemaVersion: 1, screen: context.screen, stage: context.stage,
        memoryCompression, compactPathfinding, ultraLowResources, resourceMode, buildVersion },
    },
  };
}

/** Capture handled failures without depending on the optional diagnostics panel. */
export function reportBattleError(reporter: Reporter | undefined, error: unknown, context: BattleErrorContext): boolean {
  if (!reporter || error instanceof OperationCanceledError) return false;
  try {
    let state = reported.get(reporter);
    if (!state) {
      state = { errors: new WeakSet(), primitives: new Map() };
      reported.set(reporter, state);
    }
    const chain = primaryErrorChain(error);
    if (chain.some(entry => state.errors.has(entry))) return false;
    const primitiveKey = chain.length ? undefined : `${context.screen}:${context.stage}:${typeof error}:${String(error).slice(0, 512)}`;
    const now = Date.now();
    if (primitiveKey !== undefined && now - (state.primitives.get(primitiveKey) ?? -Infinity) < 5000) return false;
    reporter.captureException(error, getBattleErrorCaptureContext(error, context));
    for (const entry of chain) state.errors.add(entry);
    if (primitiveKey !== undefined) {
      state.primitives.set(primitiveKey, now);
      if (state.primitives.size > 32) state.primitives.delete(state.primitives.keys().next().value!);
    }
    return true;
  } catch { return false; /* Reporting must never prevent the existing error UI. */ }
}
