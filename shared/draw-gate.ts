// Decides what a display/draw answer means for the app. Pure: no fetch, no timers, no device.
//
// 409 means something with higher priority holds the screen (a BUSY session, a firmware screen): normal, so it
// is logged once, not per frame. Any other refusal or error is logged once per distinct cause. In every
// failure case the frame is stale: the app keeps its state, retries, and the next draw that succeeds sends the
// whole frame again.

export type DrawResult =
  | { ok: true }
  | { ok: false; status: number; body: string }
  | { ok: false; error: string };

export interface GateLog {
  info(message: string): void;
  error(message: string): void;
}

export class DrawGate {
  private readonly log: GateLog;
  private readonly app: string;
  private busy = false;
  private stale = false;
  private readonly seen = new Set<string>();

  constructor(app: string, log: GateLog) {
    this.app = app;
    this.log = log;
  }

  /** True while the last draw failed and the frame has not been drawn since. */
  get isStale(): boolean {
    return this.stale;
  }

  /** Feeds one answer. Returns true when the caller should retry (send the frame again later). */
  settle(result: DrawResult): boolean {
    if (result.ok) {
      this.stale = false;
      if (this.busy) {
        this.busy = false;
        this.log.info(`${this.app}: drawing again`);
      }
      return false;
    }
    this.stale = true;
    if ("status" in result) {
      if (result.status === 409) {
        if (!this.busy) {
          this.busy = true;
          this.log.info(`${this.app}: screen busy (409), waiting`);
        }
        return true;
      }
      const key = `status ${result.status}`;
      if (!this.seen.has(key)) {
        this.seen.add(key);
        this.log.error(`${this.app}: display/draw refused: HTTP ${result.status} ${result.body}`);
      }
      return true;
    }
    if (!this.seen.has(result.error)) {
      this.seen.add(result.error);
      this.log.error(`${this.app}: display/draw failed: ${result.error}`);
    }
    return true;
  }
}
