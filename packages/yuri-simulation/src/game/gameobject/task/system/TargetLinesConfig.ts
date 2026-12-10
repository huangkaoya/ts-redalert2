export interface TargetLinesConfig<PathNode = unknown, Target = unknown> {
  pathNodes: PathNode[];
  target?: Target;
  isAttack?: boolean;
}

const __export_cloneConfig = <PathNode, Target>(config: TargetLinesConfig<PathNode, Target> | undefined) =>
  config
    ? {
        ...config,
      }
    : void 0;
const __export_configsAreEqual = <PathNode, Target>(
  first: TargetLinesConfig<PathNode, Target> | undefined,
  second: TargetLinesConfig<PathNode, Target> | undefined,
): boolean =>
  (!first && !second) ||
  (first?.isAttack === second?.isAttack && first?.pathNodes === second?.pathNodes && first?.target === second?.target);
const __export_configHasTarget = <PathNode, Target>(config: TargetLinesConfig<PathNode, Target> | undefined): boolean =>
  !(!config?.pathNodes.length && !config?.target);
export {
  __export_cloneConfig as cloneConfig,
  __export_configsAreEqual as configsAreEqual,
  __export_configHasTarget as configHasTarget,
};
