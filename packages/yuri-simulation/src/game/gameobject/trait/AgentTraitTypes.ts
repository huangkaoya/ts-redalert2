/** Shared capability invoked by entry tasks after a spy unit infiltrates a building. */
export interface AgentInfiltrationTrait<Agent, Target, Game> {
  infiltrate(agent: Agent, target: Target, game: Game): void;
}
