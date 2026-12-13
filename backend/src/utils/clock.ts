/**
 * Abstraction for reading the current time so time-dependent rules can be tested deterministically.
 */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date()
};
