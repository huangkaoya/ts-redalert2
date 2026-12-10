import * as THREE from 'three';
import type { YuriSimulationInput, YuriSimulationProgress, YuriSimulationResult } from './contracts';
export type { YuriSimulationInput, YuriSimulationProgress, YuriSimulationResult } from './contracts';

let running = false;

/** Install the simulation's Three runtime before loading modules that use it at initialization. */
export async function runYuriSimulation(
  input: YuriSimulationInput,
  report: (progress: YuriSimulationProgress) => void,
): Promise<YuriSimulationResult> {
  const scope = globalThis as unknown as { THREE?: typeof THREE };
  if (scope.THREE && scope.THREE !== THREE) throw new Error('尤里模拟需要独立的 Worker 运行环境');
  if (running) throw new Error('已有一场尤里模拟正在运行');
  running = true;
  try {
    scope.THREE ??= THREE;
    await import('../runtime/lzo1x');
    const { executeYuriSimulation } = await import('./createYuriSession');
    return await executeYuriSimulation(input, report);
  } finally {
    running = false;
  }
}
