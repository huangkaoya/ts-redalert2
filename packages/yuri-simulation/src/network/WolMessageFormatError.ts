/**
 * A line from the WOL server that does not match the expected command grammar.
 *
 * Exists so the message dispatch loop can drop an unparseable line from an untrusted
 * peer without also swallowing client-side defects thrown by command handlers or their
 * subscribers, which must stay visible as uncaught errors.
 */
export class WolMessageFormatError extends Error {
  readonly command: string;
  readonly raw: string;

  constructor(command: string, raw: string) {
    super(`Unexpected ${command} message format "${raw}"`);
    this.command = command;
    this.raw = raw;
  }
}
