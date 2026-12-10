import type { HeadlessLogLevel } from './types';

export interface HeadlessLoggerLike {
  debug(...args: unknown[]): void;
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
  enabledFor(level: number | { value: number }): boolean;
}

const levelRank: Record<HeadlessLogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export class HeadlessLogger implements HeadlessLoggerLike {
  constructor(
    private readonly scope: string,
    private readonly level: HeadlessLogLevel = 'info',
  ) {}

  child(scope: string): HeadlessLogger {
    return new HeadlessLogger(`${this.scope}:${scope}`, this.level);
  }

  debug(...args: unknown[]): void {
    this.write('debug', args);
  }

  info(...args: unknown[]): void {
    this.write('info', args);
  }

  warn(...args: unknown[]): void {
    this.write('warn', args);
  }

  error(...args: unknown[]): void {
    this.write('error', args);
  }

  enabledFor(level: number | { value: number }): boolean {
    const rank = typeof level === 'number' ? level : level.value;
    return this.level === 'debug' || rank >= levelRank[this.level];
  }

  private write(level: HeadlessLogLevel, args: unknown[]): void {
    if (levelRank[level] < levelRank[this.level]) return;
    const prefix = `[${new Date().toISOString()}] [${level}] [${this.scope}]`;
    const writer = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    writer(prefix, ...args);
  }
}
