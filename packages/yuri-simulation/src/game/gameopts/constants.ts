import { AiDifficulty } from './GameOpts';

export const RANDOM_COUNTRY_ID = -2;
export const LOCAL_SKIRMISH_GAME_ID = '0';
export const REPEAT_CAPTURE_REPLAY_OPTION = 'RA2WEB_REPEAT_CAPTURE=1';
export const RANDOM_COLOR_ID = -2;
export const RANDOM_START_POS = -2;
export const NO_TEAM_ID = -2;
export const OBS_COUNTRY_ID = -3;
export const OBS_COLOR_ID = -2;
export const RANDOM_COUNTRY_NAME = 'Random';
export const OBS_COUNTRY_NAME = 'Observer';
export const aiUiNames = new Map<AiDifficulty, string>([
  [AiDifficulty.NativeEasy, 'GUI:AINativeEasy'],
  [AiDifficulty.NativeMedium, 'GUI:AINativeMedium'],
  [AiDifficulty.NativeBrutal, 'GUI:AINativeBrutal'],
]);
export const aiEnglishNames: ReadonlyMap<number, string> = new Map<AiDifficulty, string>([
  [AiDifficulty.NativeEasy, 'Scripted Easy'],
  [AiDifficulty.NativeMedium, 'Scripted Medium'],
  [AiDifficulty.NativeBrutal, 'Scripted Brutal'],
  [AiDifficulty.GameApiTrainingDummy, 'GameAPI Training Dummy'],
]);
export const aiUiTooltips = new Map<string, string>();
export const RANDOM_COUNTRY_UI_NAME = 'GUI:RandomEx';
export const RANDOM_COUNTRY_UI_TOOLTIP = 'STT:PlayerSideRandom';
export const OBS_COUNTRY_UI_NAME = 'GUI:Observer';
export const OBS_COUNTRY_UI_TOOLTIP = 'STT:PlayerSideObserver';
export const RANDOM_COLOR_NAME = '';
