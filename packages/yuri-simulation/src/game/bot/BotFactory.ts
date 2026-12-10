import { AiDifficulty } from '../gameopts/GameOpts';
import * as DummyBotModule from './DummyBot';

export type BotsLibraryInput = Record<string, never>;

export interface BotFactoryPlayer {
  isAi: boolean;
  name: string;
  country: { name: string };
  aiDifficulty: unknown;
}

export class BotFactory {
  create(player: BotFactoryPlayer): DummyBotModule.DummyBot {
    if (!player.isAi) throw new Error(`Player "${player.name}" is not an AI`);
    if (player.aiDifficulty !== AiDifficulty.GameApiTrainingDummy) {
      throw new Error(`Unsupported AI difficulty "${player.aiDifficulty}"`);
    }
    return new DummyBotModule.DummyBot(player.name, player.country.name);
  }
}
