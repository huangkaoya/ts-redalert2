export interface YuriSimulationInput {
  resources: readonly File[];
  overlay: readonly File[];
  map: File;
  seed: number;
  ticks: number;
}

export interface YuriSimulationProgress {
  stage: 'assets' | 'setup' | 'simulation';
  tick?: number;
}

export interface YuriSimulationResult {
  map: string;
  seed: number;
  tick: number;
  hash: number;
  players: Array<{ name: string; country: string; credits: number; objects: number }>;
}

export function runYuriSimulation(
  input: YuriSimulationInput,
  report: (progress: YuriSimulationProgress) => void,
): Promise<YuriSimulationResult>;
