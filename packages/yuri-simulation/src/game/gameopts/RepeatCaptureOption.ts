import { Engine } from '../../engine/Engine';
import { EngineType } from '../../engine/EngineType';
import type { GameOptions } from '../../network/gameopt/Parser';
import { isRaceGameModeId } from '../race/RaceMode';
import { isScenarioSessionFromGameOpts } from '../scenario/SpecialMission';
import { LOCAL_SKIRMISH_GAME_ID } from './constants';

type RepeatCaptureGameOptions = Pick<GameOptions, 'humanPlayers' | 'ranked' | 'mapName' | 'campaignId' | 'gameMode' | 'repeatCapture'>;

export function canUseRepeatCapture(gameOpts: RepeatCaptureGameOptions): boolean {
  return Engine.activeEngine === EngineType.YurisRevenge &&
    gameOpts.humanPlayers.length === 1 &&
    !gameOpts.ranked &&
    !gameOpts.mapName.toLowerCase().startsWith('campaign/') &&
    !isScenarioSessionFromGameOpts(gameOpts) &&
    !isRaceGameModeId(gameOpts.gameMode);
}

export function isRepeatCaptureEnabled(game: { id: string | number; gameOpts: RepeatCaptureGameOptions }): boolean {
  return String(game.id) === LOCAL_SKIRMISH_GAME_ID &&
    game.gameOpts.repeatCapture === true &&
    canUseRepeatCapture(game.gameOpts);
}
