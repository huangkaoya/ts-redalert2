export type AmdFactory = (...deps: unknown[]) => Record<string, unknown>;

export type AmdDefine = {
  (name: string, deps: string[], factory: AmdFactory): void;
  amd?: boolean;
};
