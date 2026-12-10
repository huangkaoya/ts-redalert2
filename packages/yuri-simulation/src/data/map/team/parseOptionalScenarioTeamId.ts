/** Trigger params use 0 / none / <none> for "no team". Real TeamType ids are catalog strings. */
export function parseOptionalScenarioTeamId(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const teamId = String(value).trim();
  if (!teamId || teamId === '0' || /^(?:none|<none>)$/i.test(teamId)) return undefined;
  return teamId;
}
