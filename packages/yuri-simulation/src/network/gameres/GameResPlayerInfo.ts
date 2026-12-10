import type { GameResType } from './GameResType';

export class GameResPlayerInfo {
  buildingsBuilt = 0;
  buildingsCaptured = 0;
  buildingsKilled = 0;
  buildingsLeft = 0;
  color = 0;
  cratesFound = 0;
  endCredits = 0;
  creditsGained = 0;
  infantryBuilt = 0;
  infantryKilled = 0;
  infantryLeft = 0;
  lostConnection = false;
  name = '';
  planesBuilt = 0;
  planesKilled = 0;
  planesLeft = 0;
  unitsBuilt = 0;
  unitsKilled = 0;
  unitsLeft = 0;
  completionStatus: GameResType = 0 as GameResType;
  country = 0;
  side = 0;
  team = 0;
  startPos = -1;
}
