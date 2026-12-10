import type { ILogger } from 'js-logger';
import { formatTimeDuration } from '../../util/format';
import { AppLogger } from '../../util/Logger';

interface GameClock {
  getCurrentTime(): number;
}

let __export_LoggerApi: typeof i;
class i {
  private readonly logger: ILogger;
  private readonly game: GameClock;

  constructor(logger: ILogger, game: GameClock) {
    ((this.logger = logger), (this.game = game));
  }

  setDebugLevel(enabled: boolean): void {
    this.logger.setLevel(enabled ? AppLogger.DEBUG : AppLogger.WARN);
  }

  debug(...args: unknown[]): void {
    this.logger.debug(this.getPrefix(), ...args);
  }

  info(...args: unknown[]): void {
    this.logger.info(this.getPrefix(), ...args);
  }

  log(...args: unknown[]): void {
    this.logger.log(this.getPrefix(), ...args);
  }

  warn(...args: unknown[]): void {
    this.logger.warn(this.getPrefix(), ...args);
  }

  error(...args: unknown[]): void {
    this.logger.error(this.getPrefix(), ...args);
  }

  time(label: string): void {
    this.logger.time(label);
  }

  timeEnd(label: string): void {
    this.logger.timeEnd(label);
  }

  private getPrefix(): string {
    return '[' + formatTimeDuration(Math.floor(this.game.getCurrentTime())) + ']';
  }
}
__export_LoggerApi = i;
export { __export_LoggerApi as LoggerApi };
