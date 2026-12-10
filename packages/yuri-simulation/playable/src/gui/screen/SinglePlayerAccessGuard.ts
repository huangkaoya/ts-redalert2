export type AuthorizeSinglePlayer = (signal: AbortSignal) => Promise<boolean>;

/** Own a navigation's prompt and discard answers after navigation or teardown. */
export class SinglePlayerAccessGuard {
  private pending?: AbortController;

  constructor(private readonly authorize?: AuthorizeSinglePlayer) {}

  get enabled(): boolean {
    return this.authorize !== undefined;
  }

  cancel(): void {
    this.pending?.abort();
    this.pending = undefined;
  }

  async check(): Promise<boolean | undefined> {
    this.cancel();
    if (!this.authorize) return true;
    const request = new AbortController();
    this.pending = request;
    try {
      const allowed = await this.authorize(request.signal);
      return request.signal.aborted ? undefined : allowed === true;
    } catch (error) {
      console.warn('Single-player authorization failed', error);
      // An unavailable verification must not stop play. Cancellation still
      // revokes this navigation, independently of the verification result.
      return request.signal.aborted ? undefined : true;
    } finally {
      if (this.pending === request) this.pending = undefined;
    }
  }
}
