import { system } from "@minecraft/server";

const TPS = 20;

export interface TimelineEvent {
  /** Time in seconds from the start of the timeline. */
  time: number;
  /** Callback fired when the timeline reaches `time`. */
  event: () => void;
}

// ─────────────────────────────────────────────
// VERSION 1: Scheduled (fire-and-forget)
// Best for: simple sequences, cutscenes, one-shot effects
// Supports: play(delay?), stop()
// ─────────────────────────────────────────────
export class Timeline {
  private events: TimelineEvent[];
  private timeouts: number[] = [];
  public isPlaying = false;

  constructor(events: readonly TimelineEvent[]) {
    this.events = [...events].sort((a, b) => a.time - b.time);
  }

  play(delaySeconds: number = 0): this {
    if (this.isPlaying) return this;
    this.isPlaying = true;

    const offsetTicks = Math.round(delaySeconds * TPS);
    for (const { time, event } of this.events) {
      const ticks = Math.round(time * TPS) + offsetTicks;
      const id = system.runTimeout(() => event(), ticks);
      this.timeouts.push(id);
    }

    const last = this.events[this.events.length - 1];
    const lastTick = (last ? Math.round(last.time * TPS) : 0) + offsetTicks;
    system.runTimeout(() => {
      this.isPlaying = false;
      this.timeouts = [];
    }, lastTick + 1);

    return this;
  }

  stop(): this {
    for (const id of this.timeouts) system.clearRun(id);
    this.timeouts = [];
    this.isPlaying = false;
    return this;
  }
}

// ─────────────────────────────────────────────
// VERSION 2: Interval-based (dynamic)
// Best for: pausable sequences, runtime event injection
// Supports: play(), stop(), pause(), resume(), add(), delay()
// ─────────────────────────────────────────────
export class DynamicTimeline {
  private events: TimelineEvent[];
  private intervalId: number | null = null;
  private currentTick = 0;
  private nextIndex = 0;
  public isPlaying = false;
  public isPaused = false;

  constructor(events: readonly TimelineEvent[]) {
    this.events = [...events].sort((a, b) => a.time - b.time);
  }

  play(): this {
    if (this.isPlaying) return this;
    this.isPlaying = true;
    this.isPaused = false;
    this.currentTick = 0;
    this.nextIndex = 0;

    this.intervalId = system.runInterval(() => this._tick(), 1);
    return this;
  }

  stop(): this {
    if (this.intervalId !== null) system.clearRun(this.intervalId);
    this.intervalId = null;
    this.isPlaying = false;
    this.isPaused = false;
    this.currentTick = 0;
    this.nextIndex = 0;
    return this;
  }

  pause(): this {
    if (!this.isPlaying || this.isPaused) return this;
    this.isPaused = true;
    return this;
  }

  resume(): this {
    if (!this.isPaused) return this;
    this.isPaused = false;
    return this;
  }

  /** Inject a new event at runtime (auto-sorts it in). */
  add(time: number, event: () => void): this {
    const entry: TimelineEvent = { time, event };
    const insertAt = this.events.findIndex((e) => e.time > time);
    if (insertAt === -1) {
      this.events.push(entry);
    } else {
      this.events.splice(insertAt, 0, entry);
      const insertTick = Math.round(time * TPS);
      if (insertAt <= this.nextIndex && insertTick > this.currentTick) {
        this.nextIndex++;
      }
    }
    return this;
  }

  /** Shift remaining (unplayed) events by N seconds. */
  delay(seconds: number): this {
    for (let i = this.nextIndex; i < this.events.length; i++) {
      this.events[i] = {
        ...this.events[i],
        time: this.events[i].time + seconds,
      };
    }
    const played = this.events.slice(0, this.nextIndex);
    const remaining = this.events.slice(this.nextIndex).sort((a, b) => a.time - b.time);
    this.events = [...played, ...remaining];
    return this;
  }

  private _tick(): void {
    if (this.isPaused) return;

    while (
      this.nextIndex < this.events.length &&
      Math.round(this.events[this.nextIndex].time * TPS) <= this.currentTick
    ) {
      this.events[this.nextIndex].event();
      this.nextIndex++;
    }

    if (this.nextIndex >= this.events.length) {
      this.stop();
      return;
    }

    this.currentTick++;
  }
}
