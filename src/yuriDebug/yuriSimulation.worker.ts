import { runYuriSimulation, type YuriSimulationInput, type YuriSimulationProgress, type YuriSimulationResult } from '@ra2web/yuri-simulation/browser';

export type WorkerOutput =
    | { kind: 'progress'; progress: YuriSimulationProgress }
    | { kind: 'result'; result: YuriSimulationResult }
    | { kind: 'error'; message: string };

self.onmessage = async ({ data }: MessageEvent<YuriSimulationInput>) => {
    const send = (message: WorkerOutput) => self.postMessage(message);
    try {
        const result = await runYuriSimulation(data, progress => send({ kind: 'progress', progress }));
        send({ kind: 'result', result });
    } catch (error) {
        send({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
    }
};
