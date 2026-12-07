/** Source of the current time, injected so time-based rules can be tested deterministically. */
export interface Clock {
  now(): Date;
}

/** Injection token for the `Clock`. */
export const CLOCK = Symbol('CLOCK');

export const systemClock: Clock = { now: () => new Date() };
