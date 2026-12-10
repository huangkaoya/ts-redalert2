import type { MindControllableObject, MindControlGame, MindControlPlayer } from './MindControlTypes';

export function prepareControlTransfer(
  object: MindControllableObject,
  owner: MindControlPlayer,
  game: Pick<MindControlGame, 'scenarioTeamRuntime'>,
): void {
  game.scenarioTeamRuntime?.releaseUnitForNewOwner(object, owner);
  const finishingCompulsoryTask = object.unitOrderTrait?.resetForControlTransfer();
  object.attackTrait?.resetAttackMission(object);
  if (!finishingCompulsoryTask) object.moveTrait?.resetForLocomotorOverride();
}
