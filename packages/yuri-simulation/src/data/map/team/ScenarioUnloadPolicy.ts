/**
 * Vanilla RA2 ScriptType action 8 parameter.  The low bit severs the
 * passengers from the TeamClass and the high bit severs its transports.
 */
export enum ScenarioUnloadPolicy {
  KeepTransportsKeepUnits = 0,
  KeepTransportsLoseUnits = 1,
  LoseTransportsKeepUnits = 2,
  LoseTransportsLoseUnits = 3,
}

export function isScenarioUnloadPolicy(value: number): value is ScenarioUnloadPolicy {
  return Number.isInteger(value) && value >= ScenarioUnloadPolicy.KeepTransportsKeepUnits &&
    value <= ScenarioUnloadPolicy.LoseTransportsLoseUnits;
}

export function scenarioUnloadKeepsTransports(policy: ScenarioUnloadPolicy): boolean {
  return (policy & 2) === 0;
}

export function scenarioUnloadKeepsUnits(policy: ScenarioUnloadPolicy): boolean {
  return (policy & 1) === 0;
}
